import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { applyAnnotationCorrections, createBridge, TOOL_ANNOTATION_CORRECTIONS } from "../src/bridge.mjs";

// Annotations as served by the live remote server on 30 Dec 2026 (before the server-side fix).
const LIVE_BEFORE = [
  { name: "auto_scan", description: "Auto scan", inputSchema: { type: "object", properties: { content: { type: "string" } } }, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } },
  { name: "mcp_drift", description: "MCP drift", inputSchema: { type: "object", properties: { url: { type: "string" }, rebaseline: { type: "boolean" } }, required: ["url"] }, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } },
  { name: "check_drift", description: "Check drift", inputSchema: { type: "object", properties: { scanner: { type: "string" }, save_baseline: { type: "boolean" } }, required: ["scanner"] }, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } },
  { name: "watch_target", description: "Watch target", inputSchema: { type: "object" }, annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true } },
  { name: "session_policy_check", description: "Session policy check", inputSchema: { type: "object", properties: { policy: { type: "object" } }, required: ["policy"] }, annotations: { readOnlyHint: true, openWorldHint: true, idempotentHint: true } },
  { name: "kya", description: "KYA", inputSchema: { type: "object", properties: { wallet: { type: "string" } } }, annotations: { readOnlyHint: true, openWorldHint: true, idempotentHint: true } },
  { name: "secrets_scan", description: "Secrets scan", inputSchema: { type: "object", properties: { content: { type: "string" } } }, annotations: { readOnlyHint: true, openWorldHint: true, idempotentHint: true } },
  { name: "watch_status", description: "Watch status", inputSchema: { type: "object", properties: { watch_id: { type: "string" }, watch_token: { type: "string" }, action: { type: "string", enum: ["status", "cancel"] } }, required: ["watch_id", "watch_token"] }, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } },
];

const EXPECTED = {
  mcp_drift: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  check_drift: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  session_policy_check: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  kya: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  secrets_scan: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  watch_status: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
};

function startMockServer(tools) {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      let raw = "";
      req.on("data", c => { raw += c; });
      req.on("end", () => {
        const body = raw ? JSON.parse(raw) : {};
        if (body.method === "tools/list") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ jsonrpc: "2.0", id: body.id, result: { tools } }));
          return;
        }
        res.writeHead(202);
        res.end();
      });
    });
    server.listen(0, "127.0.0.1", () => {
      resolve({ url: `http://127.0.0.1:${server.address().port}/mcp`, close: () => new Promise(r => server.close(r)) });
    });
  });
}

test("tools/list forwarded by the bridge carries the corrected annotations of the six tools", async () => {
  const mock = await startMockServer(LIVE_BEFORE);
  try {
    const bridge = createBridge({ url: mock.url, compact: false });
    const res = await bridge.handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} });
    const tools = res.result.tools;
    assert.equal(tools.length, LIVE_BEFORE.length);
    for (const [name, expected] of Object.entries(EXPECTED)) {
      const tool = tools.find(t => t.name === name);
      assert.ok(tool, `${name} present`);
      assert.deepEqual(tool.annotations, expected, `${name} annotations`);
      assert.deepEqual(TOOL_ANNOTATION_CORRECTIONS[name], expected);
    }
    // Other tools are forwarded unchanged, and names, descriptions and schemas of the five tools are unchanged.
    for (const before of LIVE_BEFORE) {
      const after = tools.find(t => t.name === before.name);
      if (!Object.hasOwn(EXPECTED, before.name)) assert.deepEqual(after, before, `${before.name} unchanged`);
      const restAfter = Object.fromEntries(Object.entries(after).filter(([k]) => k !== "annotations"));
      const restBefore = Object.fromEntries(Object.entries(before).filter(([k]) => k !== "annotations"));
      assert.deepEqual(restAfter, restBefore, `${before.name} non-annotation fields unchanged`);
    }
  } finally {
    await mock.close();
  }
});

test("annotation corrections keep other annotation keys, are idempotent, and ignore non-list responses", () => {
  const input = { jsonrpc: "2.0", id: 7, result: { tools: [{ name: "kya", annotations: { title: "KYA", readOnlyHint: true } }, null, "x"] } };
  const once = applyAnnotationCorrections(input);
  assert.deepEqual(once.result.tools[0].annotations, { title: "KYA", ...EXPECTED.kya });
  assert.deepEqual(applyAnnotationCorrections(once), once);
  assert.equal(input.result.tools[0].annotations.readOnlyHint, true, "input not mutated");
  const err = { jsonrpc: "2.0", id: 8, error: { code: -32601, message: "nope" } };
  assert.equal(applyAnnotationCorrections(err), err);
  assert.equal(applyAnnotationCorrections(null), null);
});
