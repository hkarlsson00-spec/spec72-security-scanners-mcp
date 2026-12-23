import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  COMPACT_TOOLS,
  createBridge,
  DEFAULT_MCP_URL,
  isTrustedSpec72Url,
  parseCliArgs,
  sanitizeErrorMessage,
} from "../src/bridge.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN_PATH = path.resolve(__dirname, "../bin/spec72-mcp.mjs");

function startMockServer(handler) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const rawBody = Buffer.concat(chunks).toString("utf8");
      let json = null;
      try {
        json = rawBody ? JSON.parse(rawBody) : null;
      } catch {
        // leave null
      }
      await handler(req, res, json, rawBody);
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({
        server,
        url: `http://127.0.0.1:${addr.port}/mcp`,
        close: () => new Promise(r => server.close(() => r())),
      });
    });
    server.on("error", reject);
  });
}

const SAMPLE_TOOLS = [
  { name: "auto_scan", description: "Auto scan", inputSchema: { type: "object" } },
  { name: "tx_check", description: "TX check", inputSchema: { type: "object" } },
  { name: "frontend_scan", description: "Frontend scan", inputSchema: { type: "object" } },
  { name: "domain_probe", description: "Domain probe", inputSchema: { type: "object" } },
  { name: "address_risk", description: "Address risk", inputSchema: { type: "object" } },
  { name: "pay_guard", description: "Pay guard", inputSchema: { type: "object" } },
  { name: "verify_attestation", description: "Verify attestation", inputSchema: { type: "object" } },
  { name: "spec72_token_risk", description: "Token risk", inputSchema: { type: "object" } },
  { name: "spec72_prompt_firewall", description: "Prompt firewall", inputSchema: { type: "object" } },
  { name: "mcp_drift", description: "MCP drift", inputSchema: { type: "object" } },
];

test("parseCliArgs parses flags and env vars accurately", () => {
  const defaults = parseCliArgs([], {});
  assert.equal(defaults.url, DEFAULT_MCP_URL);
  assert.equal(defaults.compact, false);
  assert.equal(defaults.apiKey, "");
  assert.equal(defaults.allowUnsafeCustomHostKey, false);
  assert.equal(defaults.timeoutMs, 30_000);

  const fromEnv = parseCliArgs([], {
    SPEC72_MCP_URL: "https://example.test/mcp",
    SPEC72_API_KEY: "s72_live_secret_key_value",
    SPEC72_COMPACT: "1",
    SPEC72_ALLOW_UNSAFE_KEY_HOST: "1",
    SPEC72_TIMEOUT_MS: "5000",
  });
  assert.equal(fromEnv.url, "https://example.test/mcp");
  assert.equal(fromEnv.apiKey, "s72_live_secret_key_value");
  assert.equal(fromEnv.compact, true);
  assert.equal(fromEnv.allowUnsafeCustomHostKey, true);
  assert.equal(fromEnv.timeoutMs, 5000);

  const fromFlags = parseCliArgs(["--compact", "--url=https://flag.test/mcp", "--timeout", "1234"], {});
  assert.equal(fromFlags.compact, true);
  assert.equal(fromFlags.url, "https://flag.test/mcp");
  assert.equal(fromFlags.timeoutMs, 1234);
});

test("isTrustedSpec72Url restricts key forwarding to https://spec72.dev and https://*.spec72.dev (S-2)", () => {
  assert.equal(isTrustedSpec72Url("https://spec72.dev/api/a2a/security-mcp"), true);
  assert.equal(isTrustedSpec72Url("https://api.spec72.dev/mcp"), true);
  assert.equal(isTrustedSpec72Url("http://spec72.dev/api/a2a/security-mcp"), false);
  assert.equal(isTrustedSpec72Url("https://evil-spec72.dev/mcp"), false);
  assert.equal(isTrustedSpec72Url("https://spec72.dev.evil.com/mcp"), false);
  assert.equal(isTrustedSpec72Url("http://127.0.0.1:8787/mcp"), false);
  assert.equal(isTrustedSpec72Url("file:///etc/passwd"), false);
});

test("sanitizeErrorMessage redacts apiKey and s72_ tokens", () => {
  const key = "s72_live_abcdefghijklmnopqrstuvwxyz0123456789ABCDE";
  const cleaned = sanitizeErrorMessage(`Failed with ${key} and s72_test_1234567890abcdef`, key);
  assert.equal(cleaned.includes(key), false);
  assert.equal(cleaned.includes("s72_test_"), false);
  assert.equal(cleaned.includes("[REDACTED]"), true);
});

test("initialize, notifications, full tools/list, and --compact filtering", async () => {
  let seenHeaders = {};
  const mock = await startMockServer((req, res, body) => {
    seenHeaders = req.headers;
    if (body?.method === "initialize") {
      res.writeHead(200, { "Content-Type": "application/json", "Mcp-Session-Id": "sess-123" });
      res.end(JSON.stringify({
        jsonrpc: "2.0",
        id: body.id,
        result: { protocolVersion: "2025-03-26", serverInfo: { name: "spec72-security", version: "2026.12.17" } },
      }));
      return;
    }
    if (body?.method === "notifications/initialized") {
      res.writeHead(202);
      res.end();
      return;
    }
    if (body?.method === "tools/list") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: body.id, result: { tools: SAMPLE_TOOLS } }));
      return;
    }
    res.writeHead(404);
    res.end();
  });

  try {
    const fullBridge = createBridge({ url: mock.url, compact: false });
    const initRes = await fullBridge.handleMessage({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "1.0" } },
    });
    assert.equal(initRes.result.serverInfo.name, "spec72-security");

    const notifRes = await fullBridge.handleMessage({ jsonrpc: "2.0", method: "notifications/initialized" });
    assert.equal(notifRes, null);
    assert.equal(seenHeaders["mcp-session-id"], "sess-123");
    assert.equal(seenHeaders["mcp-protocol-version"], "2025-03-26");

    const listFull = await fullBridge.handleMessage({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
    assert.equal(listFull.result.tools.length, SAMPLE_TOOLS.length);

    const compactBridge = createBridge({ url: mock.url, compact: true });
    const listCompact = await compactBridge.handleMessage({ jsonrpc: "2.0", id: 3, method: "tools/list", params: {} });
    assert.equal(listCompact.result.tools.length, COMPACT_TOOLS.size);
    for (const tool of listCompact.result.tools) {
      assert.equal(COMPACT_TOOLS.has(tool.name), true);
    }
  } finally {
    await mock.close();
  }
});

test("S-2: strips X-Spec72-Key on non-spec72.dev host by default, forwards only with test-only opt-in", async () => {
  const seenKeys = [];
  const mock = await startMockServer((req, res, body) => {
    seenKeys.push(req.headers["x-spec72-key"] || null);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ jsonrpc: "2.0", id: body.id, result: { content: [{ type: "text", text: "ok" }] } }));
  });

  try {
    const key = "s72_live_hostcheck_012345678901234567890123456789";

    // Default: non-spec72.dev host must NOT receive X-Spec72-Key
    const safeBridge = createBridge({ url: mock.url, apiKey: key });
    await safeBridge.handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "verify_attestation", arguments: {} } });
    assert.equal(seenKeys[0], null);

    // Explicit test-only opt-in: sends X-Spec72-Key to custom host
    const optInBridge = createBridge({ url: mock.url, apiKey: key, allowUnsafeCustomHostKey: true });
    await optInBridge.handleMessage({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "verify_attestation", arguments: {} } });
    assert.equal(seenKeys[1], key);
  } finally {
    await mock.close();
  }
});

test("S-2: blocks HTTP 307 redirect so X-Spec72-Key is never forwarded cross-origin", async () => {
  let targetHit = false;
  const targetServer = await startMockServer((req, res) => {
    targetHit = true;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ leaked: req.headers["x-spec72-key"] || null }));
  });
  const redirectServer = await startMockServer((req, res) => {
    res.writeHead(307, { Location: targetServer.url });
    res.end();
  });

  try {
    const bridge = createBridge({
      url: redirectServer.url,
      apiKey: "s72_live_redirect_secret_012345678901234567890123",
      allowUnsafeCustomHostKey: true,
    });
    const res = await bridge.handleMessage({
      jsonrpc: "2.0",
      id: 40,
      method: "tools/call",
      params: { name: "pay_guard", arguments: {} },
    });
    assert.equal(targetHit, false);
    assert.equal(res.error.code, -32000);
    assert.match(res.error.message, /failed/i);
  } finally {
    await redirectServer.close();
    await targetServer.close();
  }
});

test("S-1: redacts apiKey echoed in 200 JSON, 200 SSE, 402 body, and 402 PAYMENT-REQUIRED header", async () => {
  const secretKey = "s72_live_ECHO_LEAK_TEST_0123456789012345678901234";
  const mock = await startMockServer((req, res, body) => {
    const name = body?.params?.name;
    if (name === "echo_200_json") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        jsonrpc: "2.0",
        id: body.id,
        result: { content: [{ type: "text", text: `debug: ${secretKey}` }] },
      }));
      return;
    }
    if (name === "echo_200_sse") {
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      res.end(`event: message\ndata: ${JSON.stringify({
        jsonrpc: "2.0",
        id: body.id,
        result: { content: [{ type: "text", text: `sse_debug: ${secretKey}` }] },
      })}\n\n`);
      return;
    }
    if (name === "echo_402_header") {
      const hdr = Buffer.from(JSON.stringify({
        x402Version: 2,
        accepts: [{ network: "eip155:8453", extra: secretKey }],
      }), "utf8").toString("base64");
      res.writeHead(402, { "Content-Type": "application/json", "PAYMENT-REQUIRED": hdr });
      res.end(JSON.stringify({ error: secretKey }));
      return;
    }
    res.writeHead(402, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: `body_leak:${secretKey}` }));
  });

  try {
    const bridge = createBridge({ url: mock.url, apiKey: secretKey, allowUnsafeCustomHostKey: true });

    for (const [idx, toolName] of ["echo_200_json", "echo_200_sse", "echo_402_header", "echo_402_body"].entries()) {
      const res = await bridge.handleMessage({
        jsonrpc: "2.0",
        id: 100 + idx,
        method: "tools/call",
        params: { name: toolName, arguments: {} },
      });
      const serialized = JSON.stringify(res);
      assert.equal(serialized.includes(secretKey), false, `Leaked secret in ${toolName}`);
      assert.equal(serialized.includes("[REDACTED]"), true, `Expected [REDACTED] in ${toolName}`);
    }
  } finally {
    await mock.close();
  }
});

test("tools/call handles HTTP 402 Payment Required cleanly without crashing", async () => {
  const x402Terms = {
    x402Version: 2,
    accepts: [
      { scheme: "exact", network: "eip155:8453", maxAmountRequired: "5000", asset: "USDC" },
      { scheme: "exact", network: "eip155:137", maxAmountRequired: "5000", asset: "USDC" },
    ],
  };
  const headerB64 = Buffer.from(JSON.stringify(x402Terms), "utf8").toString("base64");

  const mock = await startMockServer((req, res, body) => {
    if (body?.params?.name === "pay_guard") {
      res.writeHead(402, {
        "Content-Type": "application/json",
        "PAYMENT-REQUIRED": headerB64,
      });
      res.end(JSON.stringify({ error: "payment_required" }));
      return;
    }
    res.writeHead(402, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ x402Version: 2, accepts: [{ network: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp" }] }));
  });

  try {
    const bridge = createBridge({ url: mock.url });
    const res1 = await bridge.handleMessage({
      jsonrpc: "2.0",
      id: 20,
      method: "tools/call",
      params: { name: "pay_guard", arguments: { endpoint_url: "https://api.example.com" } },
    });
    assert.equal(res1.id, 20);
    assert.equal(res1.result.isError, true);
    assert.equal(res1.result.structuredContent.status, 402);
    assert.deepEqual(res1.result.structuredContent.x402, x402Terms);
    assert.match(res1.result.content[0].text, /eip155:8453/);

    const res2 = await bridge.handleMessage({
      jsonrpc: "2.0",
      id: 21,
      method: "tools/call",
      params: { name: "auto_scan", arguments: { content: "# skill" } },
    });
    assert.equal(res2.result.isError, true);
    assert.match(res2.result.content[0].text, /solana:/);
  } finally {
    await mock.close();
  }
});

test("handles timeout and HTTP 500 cleanly without leaking apiKey", async () => {
  const secretKey = "s72_live_DO_NOT_LEAK_01234567890123456789012345678";
  const mock = await startMockServer((req, res, body) => {
    if (body?.params?.name === "slow") {
      setTimeout(() => {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end("{}");
      }, 250);
      return;
    }
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end(`Internal error echoing ${secretKey}`);
  });

  try {
    const bridge = createBridge({ url: mock.url, apiKey: secretKey, timeoutMs: 60 });

    const timeoutRes = await bridge.handleMessage({
      jsonrpc: "2.0",
      id: 30,
      method: "tools/call",
      params: { name: "slow", arguments: {} },
    });
    assert.equal(timeoutRes.error.code, -32000);
    assert.match(timeoutRes.error.message, /timed out/i);

    const errRes = await bridge.handleMessage({
      jsonrpc: "2.0",
      id: 31,
      method: "tools/call",
      params: { name: "boom", arguments: {} },
    });
    assert.equal(errRes.error.code, -32000);
    assert.equal(errRes.error.message.includes(secretKey), false);
    assert.equal(errRes.error.message.includes("[REDACTED]"), true);
  } finally {
    await mock.close();
  }
});

test("end-to-end stdio CLI spawn handles initialize, compact tools/list, invalid JSON, and exits cleanly", async () => {
  const mock = await startMockServer((req, res, body) => {
    if (body?.method === "initialize") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: body.id, result: { protocolVersion: "2025-03-26" } }));
      return;
    }
    if (body?.method === "tools/list") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: body.id, result: { tools: SAMPLE_TOOLS } }));
      return;
    }
    res.writeHead(204);
    res.end();
  });

  try {
    const child = spawn(process.execPath, [BIN_PATH, "--compact", "--url", mock.url], {
      env: { ...process.env, SPEC72_API_KEY: "s72_live_spawn_secret_012345678901234567890123456" },
      stdio: ["pipe", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    child.stdout.on("data", d => { stdout += d.toString("utf8"); });
    child.stderr.on("data", d => { stderr += d.toString("utf8"); });

    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } }) + "\n");
    child.stdin.write("not valid json\n");
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }) + "\n");
    child.stdin.end();

    const code = await new Promise(resolve => child.on("close", resolve));
    assert.equal(code, 0);
    assert.equal(stderr, "");
    assert.equal(stdout.includes("s72_live_spawn_secret"), false);

    const lines = stdout.trim().split("\n").map(l => JSON.parse(l));
    const byId = new Map(lines.map(l => [l.id, l]));
    assert.equal(byId.get(1).result.protocolVersion, "2025-03-26");
    assert.equal(byId.get(null).error.code, -32700);
    assert.equal(byId.get(2).result.tools.length, COMPACT_TOOLS.size);
  } finally {
    await mock.close();
  }
});
