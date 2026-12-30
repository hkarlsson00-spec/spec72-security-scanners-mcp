import { createInterface } from "node:readline";

export const DEFAULT_MCP_URL = "https://spec72.dev/api/a2a/security-mcp";
export const DEFAULT_TIMEOUT_MS = 30_000;
export const PKG_VERSION = "0.1.5";

export const COMPACT_TOOLS = new Set([
  "pay_guard",
  "auto_scan",
  "tx_check",
  "address_risk",
  "spec72_token_risk",
  "spec72_prompt_firewall",
  "verify_attestation",
]);

/**
 * Returns true only for https://spec72.dev and https://*.spec72.dev.
 * Used to prevent forwarding X-Spec72-Key to untrusted hosts.
 */
export function isTrustedSpec72Url(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return host === "spec72.dev" || host.endsWith(".spec72.dev");
  } catch {
    return false;
  }
}

/**
 * Parse CLI arguments and environment variables into bridge options.
 * Never logs or exposes apiKey.
 */
export function parseCliArgs(argv = [], env = process.env) {
  const opts = {
    url: (env.SPEC72_MCP_URL || DEFAULT_MCP_URL).trim(),
    apiKey: env.SPEC72_API_KEY ? env.SPEC72_API_KEY.trim() : "",
    compact: env.SPEC72_COMPACT === "1" || env.SPEC72_COMPACT === "true",
    allowUnsafeCustomHostKey: env.SPEC72_ALLOW_UNSAFE_KEY_HOST === "1",
    timeoutMs: Number.parseInt(env.SPEC72_TIMEOUT_MS || "", 10) || DEFAULT_TIMEOUT_MS,
    help: false,
    version: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--compact" || arg === "-c") {
      opts.compact = true;
    } else if (arg === "--help" || arg === "-h") {
      opts.help = true;
    } else if (arg === "--version" || arg === "-v") {
      opts.version = true;
    } else if (arg === "--url" && i + 1 < argv.length) {
      opts.url = argv[++i].trim();
    } else if (arg.startsWith("--url=")) {
      opts.url = arg.slice("--url=".length).trim();
    } else if (arg === "--timeout" && i + 1 < argv.length) {
      const parsed = Number.parseInt(argv[++i], 10);
      if (Number.isFinite(parsed) && parsed > 0) opts.timeoutMs = parsed;
    } else if (arg.startsWith("--timeout=")) {
      const parsed = Number.parseInt(arg.slice("--timeout=".length), 10);
      if (Number.isFinite(parsed) && parsed > 0) opts.timeoutMs = parsed;
    }
  }

  if (!Number.isFinite(opts.timeoutMs) || opts.timeoutMs <= 0) {
    opts.timeoutMs = DEFAULT_TIMEOUT_MS;
  }

  return opts;
}

/**
 * Redact any secret value or s72_* token from a string before emitting.
 */
export function sanitizeErrorMessage(message, apiKey) {
  let out = String(message ?? "Unknown error");
  if (apiKey && typeof apiKey === "string" && apiKey.length >= 4) {
    out = out.split(apiKey).join("[REDACTED]");
  }
  out = out.replace(/s72_(?:live|test)_[A-Za-z0-9_-]{8,}/g, "[REDACTED]");
  return out;
}

/**
 * Recursively redact apiKey and s72_* tokens from any JSON-compatible value
 * (200 JSON/SSE payloads, 402 payment terms, structuredContent, errors).
 */
export function sanitizeDeep(value, apiKey) {
  if (typeof value === "string") {
    return sanitizeErrorMessage(value, apiKey);
  }
  if (Array.isArray(value)) {
    return value.map(item => sanitizeDeep(item, apiKey));
  }
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      const safeKey = sanitizeErrorMessage(k, apiKey);
      out[safeKey] = sanitizeDeep(v, apiKey);
    }
    return out;
  }
  return value;
}

/**
 * Decode an x402 v2 PAYMENT-REQUIRED header (base64 JSON) or JSON body,
 * redacting any echoed secret values.
 */
export function decodePaymentRequired(headerValue, bodyText, apiKey = "") {
  if (headerValue && typeof headerValue === "string") {
    try {
      const decoded = Buffer.from(headerValue.trim(), "base64").toString("utf8");
      const parsed = JSON.parse(decoded);
      return sanitizeDeep(parsed, apiKey);
    } catch {
      // fall through to JSON body parsing
    }
  }
  if (bodyText && typeof bodyText === "string") {
    try {
      const parsed = JSON.parse(bodyText);
      return sanitizeDeep(parsed, apiKey);
    } catch {
      return { raw: sanitizeErrorMessage(bodyText.slice(0, 1024), apiKey) };
    }
  }
  return { error: "Payment Required (HTTP 402)" };
}

/**
 * Parse a Streamable HTTP MCP response body (JSON or text/event-stream).
 */
export function parseUpstreamBody(text, contentType = "") {
  const trimmed = (text || "").trim();
  if (!trimmed) return null;

  if (
    contentType.toLowerCase().includes("text/event-stream") ||
    trimmed.startsWith("event:") ||
    trimmed.startsWith("data:")
  ) {
    const messages = [];
    let currentData = [];
    for (const rawLine of trimmed.split(/\r?\n/)) {
      const line = rawLine.trimEnd();
      if (line.startsWith("data:")) {
        currentData.push(line.slice(5).trimStart());
      } else if (line === "" && currentData.length > 0) {
        const joined = currentData.join("\n").trim();
        if (joined && joined !== "[DONE]") {
          try {
            messages.push(JSON.parse(joined));
          } catch {
            // ignore non-JSON SSE keepalives
          }
        }
        currentData = [];
      }
    }
    if (currentData.length > 0) {
      const joined = currentData.join("\n").trim();
      if (joined && joined !== "[DONE]") {
        try {
          messages.push(JSON.parse(joined));
        } catch {
          // ignore
        }
      }
    }
    return messages.length === 1 ? messages[0] : messages.length > 1 ? messages : null;
  }

  return JSON.parse(trimmed);
}

/**
 * Build a structured MCP JSON-RPC result for HTTP 402 Payment Required so the
 * host/agent receives machine-readable x402 v2 payment terms without crashing.
 */
export function buildPaymentRequiredRpcResponse(id, paymentRequired, apiKey = "") {
  const safeTerms = sanitizeDeep(paymentRequired, apiKey);
  const accepts = Array.isArray(safeTerms?.accepts) ? safeTerms.accepts : [];
  const networks = [...new Set(accepts.map(a => a?.network).filter(Boolean))];
  const summary = networks.length > 0
    ? `Payment required (x402 v2). Accepted networks: ${networks.join(", ")}. Retry tools/call with signed payment in _meta["x402/payment"], or set SPEC72_API_KEY for prepaid credits (https://spec72.dev/pricing).`
    : `Payment required (HTTP 402). Retry tools/call with signed x402 payment in _meta["x402/payment"], or set SPEC72_API_KEY for prepaid credits (https://spec72.dev/pricing).`;

  return sanitizeDeep(
    {
      jsonrpc: "2.0",
      id,
      result: {
        isError: true,
        content: [
          {
            type: "text",
            text: summary,
          },
        ],
        structuredContent: {
          status: 402,
          x402: safeTerms,
        },
      },
    },
    apiKey,
  );
}

/**
 * Filter tools/list response when compact mode is active.
 */
export function applyCompactFilter(rpcResponse) {
  if (
    rpcResponse &&
    typeof rpcResponse === "object" &&
    rpcResponse.result &&
    Array.isArray(rpcResponse.result.tools)
  ) {
    return {
      ...rpcResponse,
      result: {
        ...rpcResponse.result,
        tools: rpcResponse.result.tools.filter(t => t && COMPACT_TOOLS.has(t.name)),
      },
    };
  }
  return rpcResponse;
}

/**
 * Tool annotation corrections applied to tools/list responses forwarded by this bridge (0.1.5).
 * The upstream server (https://spec72.dev/api/a2a/security-mcp) is the source of the tool list;
 * until it is updated there, mcp_drift and check_drift are announced as read-only although they
 * store or replace a baseline, watch_status is announced as read-only although action "cancel" cancels a watch, and session_policy_check, kya and secrets_scan do not declare
 * destructiveHint. Only these six tools are touched, and only their annotations: names, descriptions,
 * schemas and every other tool are forwarded unchanged. Once the upstream server sends the same
 * values, this is a no-op.
 */
export const TOOL_ANNOTATION_CORRECTIONS = Object.freeze({
  // Stores a per-wallet baseline on the first check, updates it on later checks, replaces it with rebaseline=true.
  // Replacing the stored baseline is not additive, so destructiveHint=true.
  mcp_drift: Object.freeze({ readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true }),
  // Creates a stored baseline (b_... id) when none is given, and replaces it with save_baseline=true.
  // Replacing a stored baseline is not additive, so destructiveHint=true.
  check_drift: Object.freeze({ readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true }),
  // Read-only analysis of the submitted input; nothing is stored or deleted.
  session_policy_check: Object.freeze({ readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true }),
  kya: Object.freeze({ readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true }),
  secrets_scan: Object.freeze({ readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true }),
  // action "cancel" sets an active watch to cancelled and clears its stored callback secret; it never creates watches.
  // Cancelling an already cancelled, exhausted or expired watch changes nothing, so repeated calls have the same effect.
  watch_status: Object.freeze({ readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false }),
});

export function applyAnnotationCorrections(rpcResponse) {
  if (
    rpcResponse &&
    typeof rpcResponse === "object" &&
    rpcResponse.result &&
    Array.isArray(rpcResponse.result.tools)
  ) {
    return {
      ...rpcResponse,
      result: {
        ...rpcResponse.result,
        tools: rpcResponse.result.tools.map(t => {
          if (!t || typeof t !== "object" || !Object.hasOwn(TOOL_ANNOTATION_CORRECTIONS, t.name)) return t;
          const current = t.annotations && typeof t.annotations === "object" && !Array.isArray(t.annotations) ? t.annotations : {};
          return { ...t, annotations: { ...current, ...TOOL_ANNOTATION_CORRECTIONS[t.name] } };
        }),
      },
    };
  }
  return rpcResponse;
}

/**
 * Create a stdio <-> Streamable HTTP MCP bridge instance.
 */
export function createBridge(options = {}) {
  const url = options.url || DEFAULT_MCP_URL;
  const apiKey = options.apiKey || "";
  const compact = Boolean(options.compact);
  const allowUnsafeCustomHostKey = Boolean(options.allowUnsafeCustomHostKey);
  const timeoutMs =
    Number.isFinite(options.timeoutMs) && options.timeoutMs > 0
      ? options.timeoutMs
      : DEFAULT_TIMEOUT_MS;
  const fetchImpl = options.fetchImpl || globalThis.fetch;

  let protocolVersion = "";
  let sessionId = "";

  async function handleMessage(msg) {
    if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
      return {
        jsonrpc: "2.0",
        id: msg && Object.prototype.hasOwnProperty.call(msg, "id") ? msg.id : null,
        error: { code: -32600, message: "Invalid Request" },
      };
    }

    const isNotification = !Object.prototype.hasOwnProperty.call(msg, "id") || msg.id === undefined;

    if (msg.method === "initialize" && msg.params && typeof msg.params.protocolVersion === "string") {
      protocolVersion = msg.params.protocolVersion;
    }

    const headers = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "User-Agent": `@spec72/mcp/${PKG_VERSION}`,
    };
    if (protocolVersion) headers["MCP-Protocol-Version"] = protocolVersion;
    if (sessionId) headers["Mcp-Session-Id"] = sessionId;

    // S-2: Only send X-Spec72-Key to https://spec72.dev or https://*.spec72.dev
    // unless explicitly opted-in for local testing.
    if (apiKey && (isTrustedSpec72Url(url) || allowUnsafeCustomHostKey)) {
      headers["X-Spec72-Key"] = apiKey;
    }

    let res;
    let bodyText;
    try {
      res = await fetchImpl(url, {
        method: "POST",
        headers,
        body: JSON.stringify(msg),
        redirect: "error",
        signal: AbortSignal.timeout(timeoutMs),
      });

      const nextSession = res.headers?.get?.("mcp-session-id");
      if (nextSession) sessionId = nextSession;

      if (res.status === 202 || res.status === 204) {
        return null;
      }

      bodyText = await res.text();
    } catch (err) {
      if (isNotification) return null;
      const isTimeout = err && (err.name === "TimeoutError" || err.name === "AbortError");
      const safeMsg = sanitizeErrorMessage(err?.message || String(err), apiKey);
      return {
        jsonrpc: "2.0",
        id: msg.id,
        error: {
          code: -32000,
          message: isTimeout
            ? `Upstream MCP request timed out after ${timeoutMs} ms`
            : `Upstream MCP request failed: ${safeMsg}`,
        },
      };
    }

    const contentType = res.headers?.get?.("content-type") || "";

    if (res.status === 402) {
      if (isNotification) return null;
      const payHeader = res.headers?.get?.("payment-required") || res.headers?.get?.("PAYMENT-REQUIRED");
      const decoded = decodePaymentRequired(payHeader, bodyText, apiKey);
      return buildPaymentRequiredRpcResponse(msg.id, decoded, apiKey);
    }

    if (!res.ok) {
      if (isNotification) return null;
      return {
        jsonrpc: "2.0",
        id: msg.id,
        error: {
          code: -32000,
          message: sanitizeErrorMessage(`Upstream MCP HTTP ${res.status}: ${bodyText.slice(0, 300)}`, apiKey),
        },
      };
    }

    if (isNotification) {
      return null;
    }

    let parsed;
    try {
      parsed = parseUpstreamBody(bodyText, contentType);
    } catch (err) {
      return {
        jsonrpc: "2.0",
        id: msg.id,
        error: {
          code: -32603,
          message: sanitizeErrorMessage(`Failed to parse upstream MCP response: ${err?.message || err}`, apiKey),
        },
      };
    }

    if (!parsed) {
      return null;
    }

    const filtered = msg.method === "tools/list"
      ? applyAnnotationCorrections(compact ? applyCompactFilter(parsed) : parsed)
      : parsed;
    return sanitizeDeep(filtered, apiKey);
  }

  function startStdio(input = process.stdin, output = process.stdout) {
    const rl = createInterface({ input, crlfDelay: Infinity });
    const pending = new Set();

    const writeResponse = obj => {
      if (!obj) return;
      const safeObj = sanitizeDeep(obj, apiKey);
      if (Array.isArray(safeObj)) {
        for (const item of safeObj) {
          output.write(`${sanitizeErrorMessage(JSON.stringify(item), apiKey)}\n`);
        }
      } else {
        output.write(`${sanitizeErrorMessage(JSON.stringify(safeObj), apiKey)}\n`);
      }
    };

    rl.on("line", line => {
      const trimmed = line.trim();
      if (!trimmed) return;

      let msg;
      try {
        msg = JSON.parse(trimmed);
      } catch {
        writeResponse({
          jsonrpc: "2.0",
          id: null,
          error: { code: -32700, message: "Parse error" },
        });
        return;
      }

      const task = handleMessage(msg)
        .then(res => writeResponse(res))
        .catch(err => {
          if (msg && Object.prototype.hasOwnProperty.call(msg, "id") && msg.id !== undefined) {
            writeResponse({
              jsonrpc: "2.0",
              id: msg.id,
              error: {
                code: -32603,
                message: sanitizeErrorMessage(err?.message || String(err), apiKey),
              },
            });
          }
        })
        .finally(() => pending.delete(task));

      pending.add(task);
    });

    return {
      rl,
      done: new Promise(resolve => {
        rl.on("close", () => {
          Promise.allSettled([...pending]).then(() => resolve());
        });
      }),
    };
  }

  return {
    handleMessage,
    startStdio,
  };
}
