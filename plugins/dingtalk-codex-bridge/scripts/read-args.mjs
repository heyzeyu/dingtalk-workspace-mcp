// The pinned CLI owns the business syntax. Only separate switches from values
// here, so a value cannot change the selected operation, profile, or output.
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function route(message = "Use the plugin MCP for writes, files, privileged or unsupported operations. Keep the same profile. Use describe_dingtalk_command to choose the supported route. Do not repeat this CLI request.") {
  throw Object.assign(new Error(message), { code: "MCP_REQUIRED" });
}

export function splitCommand(argv) {
  const first = argv.findIndex(x => x.startsWith("-"));
  const words = first === -1 ? argv : argv.slice(0, first);
  if (words.some(x => !/^[a-zA-Z0-9+][a-zA-Z0-9._+-]*$/u.test(x))) route();
  const rest = argv.slice(words.length);
  const help = rest.length === 1 && (["-h", "--help"].includes(rest[0]) ||
    (rest[0] === "--version" && words.length === 0));
  return { command: words.join(" "), words, rest, help };
}

// No shell, implicit stdin, file substitution, unrecognised switches or
// ambiguous repeated scalar flags. Do not reinterpret official JSON / CSV.
export function options(rest, kind) {
  const values = Object.create(null);
  const flags = [];
  for (let i = 0; i < rest.length; ++i) {
    const match = /^--([a-zA-Z0-9][a-zA-Z0-9-]*)(?:=([\s\S]*))?$/u.exec(rest[i] === "-f" ? "--format" : rest[i]);
    if (!match) route("Use the exact command path followed by named flags. Use MCP for positional arguments.");
    const [, key, inline] = match;
    const type = kind(key);
    if (!type || (Object.hasOwn(values, key) && !/^(?:strings|ints|stringArray|stringSlice|intSlice)$/u.test(type))) route();
    let value = inline;
    if (type === "bool") {
      value ??= "true";
      if (!["true", "false"].includes(value)) route("Use --flag, --flag=true or --flag=false.");
    } else if (value === undefined) {
      value = rest[++i];
      if (value === undefined || value.startsWith("-")) route("Missing flag value. Use --name=value for values beginning with a dash.");
    }
    if (/^\s*(?:@|-$)|\0/u.test(value) || Buffer.byteLength(value) > 125000) route();
    if (key === "format" && value !== "json") route("Use JSON for structured reads.");
    if ((key === "page-limit" || key === "max-pages") && !/^(?:[1-9]|10)$/u.test(value)) route("Use 1–10 pages.");
    if (key === "page-delay" && (!/^\d{1,4}$/u.test(value) || Number(value) > 5000)) route();
    values[key] = value;
    flags.push("--" + key + "=" + value);
  }
  return { values, flags };
}

// Do not put automatic CLI side files in the project or plugin cache.
export async function isolatedRead(run) {
  const cwd = await mkdtemp(join(tmpdir(), "workspace-read-"));
  try {
    const result = await run(cwd);
    if ((await readdir(cwd)).length)
      route("The CLI produced local resources. Repeat only this read via the file-aware MCP tool, keeping the same identity.");
    return result;
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}

export function print(value) {
  const output = typeof value === "string" ? value : JSON.stringify(value);
  // Local filters such as head may close a pipe before the final byte.
  process.stdout.once("error", error => {
    if (error.code !== "EPIPE") throw error;
  });
  process.stdout.write(output.endsWith("\n") ? output : output + "\n");
}
