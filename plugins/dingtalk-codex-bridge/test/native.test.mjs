import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { canRead, plan } from "../scripts/read.mjs";
const setup = fileURLToPath(new URL("../scripts/setup.mjs", import.meta.url));

import { WORKSPACE_CATALOG } from "../mcp/workspace.mjs";
import { createBridge } from "../mcp/bridge.mjs";
const account = "testCorp:testUser";

test("only low-risk catalogued reads may run directly, always in one explicit account", () => {
  assert.ok(WORKSPACE_CATALOG.commands.filter(canRead).length > 500);
  for (const row of WORKSPACE_CATALOG.commands) {
    const args = [...row.command.split(" "), "--profile", account];
    if (canRead(row)) {
      assert.equal(row.effect, "read");
      assert.equal(row.risk, "low");
      assert.equal(row.mode, "mcp");
      assert.equal(plan(args).reference, false);
    } else assert.throws(() => plan(args), undefined, row.command);
  }
  const query = ["doc", "+search", "--query", "周报", "--profile", account, "--page-all"];
  assert.ok(plan(query).argv.includes("--max-pages=10"));
  assert.equal(plan(["doc", "create", "--help"]).reference, true);
  assert.equal(plan(["schema", "--cli-path", "doc read"]).argv.at(-1), "--compact");
  assert.equal(plan(["shortcut", "list", "--service", "doc", "-f", "json"]).reference, true);
});

test("send, files, approval, account changes, local and privileged reads stay off the native path", () => {
  for (const cmd of [
    "doc create --name name", "chat message send --yes", "oa approval approve", "api GET",
    "auth login", "sheet info", "event consume", "mcp published tools", "dev mcp url get",
    "doc read --node @file", "doc read --password example", "doc read --node p --output x",
    "doc read --node demo --profile org:other", "doc read --node x --proxy direct",
    "doc read --node sample --client-secret secret", "doc read --node example --debug",
    "doc read --node example -- --yes", "minutes +detail --transcript-output=file",
    "contact +friend-request-list", "chat +search-msg --download-resources", "drive status",
    "doc +search --query word --page-all --max-pages 20", "chat +search-msg --query text --page-limit=0",
  ]) assert.throws(() => plan([...cmd.split(" "), "--profile", account]), undefined, cmd);
  for (const profile of [[], ["--profile", "a:b,c:d"], ["--profile", "abc"]]) {
    assert.throws(() => plan(["calendar", "+today", ...profile]));
  }
});

test("discovery stays small for individual matches and detailed metadata remains available", async () => {
  const bridge = createBridge({ run() { throw Error("unexpected CLI"); } });
  try {
    const q = { product: "doc", query: "doc read", limit: 1 };
    const result = await bridge.call("discover_dingtalk_commands", q);
    assert.equal(result.summary.product_count, 40);
    assert.ok(JSON.stringify(result).length < 550);
    assert.equal((await bridge.call("discover_dingtalk_commands", { ...q, detail: "full" })).summary.products.length, 40);
    const detail = await bridge.call("describe_dingtalk_command", { command: "doc read", detail: "compact" });
    const full = await bridge.call("describe_dingtalk_command", { command: "doc read" });
    assert.deepEqual(detail.parameters, full.parameters);
    assert.equal(detail.native_flags, undefined);
    assert.ok(full.native_flags.node);
  } finally { bridge.close(); }
});

test("direct DWS invocation works from outside plugin, preserves argv and redacts results", async t => {
  const root = await mkdtemp(join(tmpdir(), "dws-read-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const file = join(root, "cli.mjs");
  await writeFile(file, '#!/usr/bin/env node\nconsole.log(process.argv[2]==="--version" ? "dws version v1.0.74 (fixture)" : JSON.stringify({success:true,argv:process.argv.slice(2),password:"private",leak:!!(process.env.DWS_CLIENT_SECRET||process.env.DINGTALK_BRIDGE_SECRET_DOC_PASSWORD)}));', { mode: 0o700 });
  const args = [setup, "cli", "doc", "+search", "--query", "Test | A & B", "--profile", account];
  const out = JSON.parse(execFileSync(process.execPath, args, { cwd: root, env: { PATH: process.env.PATH, DWS_CLI_PATH: file, DWS_CLIENT_SECRET: "fixture", DINGTALK_BRIDGE_SECRET_DOC_PASSWORD: "fixture" } }));
  assert.deepEqual(out.argv, ["doc", "+search", "--query=Test | A & B", "--profile=" + account, "--format=json"]);
  assert.equal(out.password, "[REDACTED]");
  assert.equal(out.leak, false);
});

test("bounded multi-page record queries stay on the read CLI", () => {
  const spec = plan(["aitable", "+record-query", "--profile", "corp:user", "--base-id", "base",
    "--table-id", "tbl", "--field-ids", "field", "--all", "--max-records", "100"]);
  assert.equal(spec.reference, false);
  assert.ok(spec.argv.some(flag => /^--(?:max-pages|page-limit)=10$/.test(flag)));
});
