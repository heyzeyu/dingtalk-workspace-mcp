#!/usr/bin/env node
import { createGate } from './gate.mjs';
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";
import { createBridge, TOOL_DEFINITIONS } from "./bridge.mjs";
import { BridgeError, redact, recoveryFacts } from "./cli.mjs";

export function startServer({ input = process.stdin, output = process.stdout, bridge = createBridge() } = {}) {
  const lines = createInterface({ input, crlfDelay: Infinity });
  const gate = createGate();
  const connecting = new Map();
  const send = value => output.write(`${JSON.stringify(value)}\n`);
  const rpcError = (id, code, message) => send({ jsonrpc: "2.0", id, error: { code, message } });
  async function dispatch(request) {
    if (!request || Array.isArray(request) || request.jsonrpc !== "2.0" || typeof request.method !== "string" || (Object.hasOwn(request, "id") && request.id !== null && !["string", "number"].includes(typeof request.id))) return rpcError(null, -32600, "Invalid Request");
    if (!Object.hasOwn(request, "id")) {
      // Cancel only an in-flight setup request, not arbitrary business writes
      // whose remote outcome may already be committed. Unknown IDs are ignored.
      if (request.method === "notifications/cancelled") { gate.cancel(request.params?.requestId); connecting.get(request.params?.requestId)?.abort(); }
      return; // Notifications never receive responses.
    }
    const { id, method, params } = request;
    const reply = result => send({ jsonrpc: "2.0", id, result });
    switch (method) {
      case "initialize": {
        const supported = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
        return reply({ protocolVersion: supported.includes(params?.protocolVersion) ? params.protocolVersion : supported[0], capabilities: { tools: { listChanged: false } }, serverInfo: { name: "dingtalk-codex-bridge", version: "0.6.5" }, instructions: "Use official Skills and node scripts/setup.mjs cli with a single --profile for ordinary reads. MCP handles connect_dingtalk, native Sheets, files, writes, events, raw APIs and fallback reads. Reuse the login. Verify writes and never replay unknown outcomes." });
      }
      case "ping": return reply({});
      case "tools/list": return reply({ tools: TOOL_DEFINITIONS });
      case "tools/call": {
        if (typeof params?.name !== "string") return rpcError(id, -32602, "Tool name is required");
        const readOnly = TOOL_DEFINITIONS.some(t => t.name === params.name && t.annotations.readOnlyHint);
        const slot = gate.acquire(id, readOnly);
        if (!(typeof slot === 'boolean' ? slot : await slot))
          return reply({ isError: true, content: [{ type: "text", text: JSON.stringify({ error: { code: "BUSY", message: "Request did not run. Queue full, expired or cancelled. Only reads can wait." } }) }] });
        const controller = params.name === "connect_dingtalk" ? new AbortController() : null;
        if (controller) connecting.set(id, controller);
        const toolReply = result => { if (!controller?.signal.aborted) return reply(result); };
        try {
          const result = await bridge.call(params.name, params.arguments, controller ? { signal: controller.signal } : undefined);
          if (JSON.stringify(result).length > 200000) {
            if (result.mutation?.submitted) throw new BridgeError("MUTATION_OUTCOME_UNKNOWN", "The write was submitted but its receipt is too large. Read back the target; do not repeat the write.", { operation: result.operation, resource: result.resource?.url, recovery: recoveryFacts(result.result) });
            throw new BridgeError("OUTPUT_LIMIT", "Result exceeded the output limit. Use a smaller request; no truncated JSON was returned.");
          }
          return toolReply({ content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result });
        } catch (error) {
          const facts = error instanceof BridgeError ? { code: error.code, message: error.message, ...(error.details ? { details: redact(error.details) } : {}) } : { code: "INTERNAL_ERROR", message: "Unexpected bridge failure; no diagnostics or credentials were returned." };
          if (facts.code === "OUTPUT_LIMIT") facts.next_action = { message: "Keep the same profile and cursor. Narrow the cell range or request fewer records and columns per page." };
          const composite = [facts.details?.reason, facts.details?.category].find(reason =>
            ["aitable_composite_partial_success", "aitable_composite_unknown"].includes(reason));
          if (composite || /OUTCOME_UNKNOWN|PARTIAL/.test(facts.code)) {
            facts.next_action = {
              outcome: composite === "aitable_composite_partial_success" ? "partial_success" : "unknown",
              retry: false,
              message: "Keep the original profile and receipt. Read the target or task, verify each item, and never replay the batch."
            };
          } else if (facts.code === "DWS_REQUEST_FAILED" && !readOnly) {
            facts.next_action = { retry: false, message: "Check the platform reason and original target. Verify effects before retrying any write." };
          }
          if (["CLI_MISSING", "CLI_VERSION_MISMATCH"].includes(facts.code)) facts.next_action = { tool: "connect_dingtalk", message: "Use guided setup in this chat; an explicit DWS_CLI_PATH override must point to the pinned official version." };
          return toolReply({ isError: true, content: [{ type: "text", text: JSON.stringify({ error: facts }) }] });
        } finally { if (connecting.get(id) === controller) connecting.delete(id); gate.release(); }
      }
      default: return rpcError(id, -32601, "Method not found");
    }
  }
  lines.on("line", line => {
    if (!line.trim()) return;
    if (line.length > 1000000) return rpcError(null, -32600, "Request exceeds size limit");
    let request;
    try { request = JSON.parse(line); } catch { return rpcError(null, -32700, "Parse error"); }
    dispatch(request).catch(() => rpcError(request?.id ?? null, -32603, "Internal error"));
  });
  lines.once("close", () => { gate.close(); for (const controller of connecting.values()) controller.abort(); bridge.close?.(); });
  return lines;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const bridge = createBridge();
  const lines = startServer({ bridge });
  let shuttingDown = false;
  async function shutdown() {
    if (shuttingDown) return;
    shuttingDown = true;
    lines.close();
    // Allow the login child's SIGKILL fallback to run. Bound the wait if the
    // OS still cannot terminate or reap the child.
    const deadline = setTimeout(() => process.exit(1), 5000);
    await bridge.close();
    clearTimeout(deadline);
    process.exit(0);
  }
  for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, shutdown);
  process.once("exit", () => bridge.close());
}
