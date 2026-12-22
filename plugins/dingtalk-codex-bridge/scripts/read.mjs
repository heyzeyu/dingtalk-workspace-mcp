import { createRunner, execCli, managedCliPath, parseCliResult, redact } from "../mcp/cli.mjs";
import { filePolicy, requiredDestinations } from "../mcp/io-policy.mjs";
import { WORKSPACE_CATALOG, validateProfile } from "../mcp/workspace.mjs";
import { isolatedRead, options, print, route, splitCommand } from "./read-args.mjs";

const controlled = /^(?:yes|verbose|debug|mock|jq|dry-run|stdin|.*-stdin|password|token|webhook-token|client-id|.*client-secret|.*base-url|mcp-url|pre-url|stream-ticket-url|disable-ssl-verify|proxy|no-proxy|ca-bundle|download-resources|overwrite|filename|file-name|url-only|transcript-output)$/u;
const specialized = new Set(["sheet", "dev", "devapp", "event", "dingtalk-tag", "mcp", "audit", "aicard", "pat", "config", "outbound-call"]);
export function canRead(item) {
  return item?.mode === "mcp" && item.effect === "read" && item.risk === "low" &&
    item.availability === "available" && item.idempotency === "idempotent" && item.confirmation === "not_required" &&
    !specialized.has(item.product) && !requiredDestinations(item).length &&
    !/download|export|api-key|psql|friend-request-list|media-preview|resources?-url|invite-url|share-url|share-links|import-template|^markdown diff$/u.test(item.command);
}

export function plan(argv) {
  const { command, words, rest, help } = splitCommand(argv);
  if (help) return { argv, reference: true };
  if (command === "shortcut list") {
    const { flags, values } = options(rest, key => ["service", "format"].includes(key) ? "string" : undefined);
    if (!values.service || !/^[a-z][a-z0-9-]*$/u.test(values.service)) route();
    return { argv: [...words, ...flags], reference: true };
  }
  if (words[0] === "schema") {
    const { flags, values } = options(rest, key => {
      if (key === "compact") return "bool";
      if (["cli-path", "format"].includes(key)) return "string";
    });
    if (values["cli-path"] && !/^[a-zA-Z0-9+][a-zA-Z0-9 ._+-]*$/u.test(values["cli-path"])) route();
    if (values.compact === undefined) flags.push("--compact");
    return { argv: [...words, ...flags], reference: true };
  }
  const item = WORKSPACE_CATALOG.commands.find(row => row.command === command);
  if (!canRead(item)) route();
  const { flags, values } = options(rest, key => {
    if (key === "profile" || key === "format") return "string";
    if (controlled.test(key) || !Object.hasOwn(item.parameters, key) ||
        filePolicy(item, key)) return;
    return item.native_flags[key]?.kind;
  });
  validateProfile(values.profile);
  if (!values.format) flags.push("--format=json");
  if (values["page-all"] === "true" || values.all === "true") {
    const cap = item.parameters["page-limit"] ? "page-limit" : "max-pages";
    if (!item.parameters[cap]) route();
    if (!values[cap]) flags.push("--" + cap + "=10");
  }
  return { argv: [...words, ...flags], reference: false };
}

export async function read(argv) {
  const spec = plan(argv);
  const env = { ...process.env, DWS_NO_UPDATE_CHECK: "1" };
  for (const key of Object.keys(env))
    if (/^(?:DINGTALK_BRIDGE_SECRET_|DWS_CLIENT_(?:ID|SECRET)$)/u.test(key)) delete env[key];
  env.DWS_CLI_PATH ||= managedCliPath(env);
  const { executable } = await createRunner({ env }).runtime();
  const result = await isolatedRead(cwd => execCli(executable, spec.argv, { env, cwd }));
  if (spec.reference && result.code === 0) return print(redact(result.stdout));
  const value = parseCliResult({ ...result, allowPrimitive: "read", allowText: true });
  print(redact(value));
}
