#!/usr/bin/env node
import { createBridge, DEFAULT_MCP_URL, DEFAULT_TIMEOUT_MS, parseCliArgs, PKG_VERSION } from "../src/bridge.mjs";

const opts = parseCliArgs(process.argv.slice(2), process.env);

if (opts.version) {
  process.stdout.write(`@spec72/mcp ${PKG_VERSION}\n`);
  process.exit(0);
}

if (opts.help) {
  process.stdout.write(`Usage: spec72-mcp [options]

Zero-bloat stdio MCP bridge for Spec72 Security Scanners.

Options:
  --compact, -c       Expose only the 7 core pre-flight tools (smaller context)
  --url <url>         Override upstream MCP URL (default: ${DEFAULT_MCP_URL})
  --timeout <ms>      Request timeout in ms (default: ${DEFAULT_TIMEOUT_MS})
  --version, -v       Print package version
  --help, -h          Show this help text

Environment variables:
  SPEC72_MCP_URL                Upstream Streamable HTTP MCP endpoint
  SPEC72_API_KEY                Optional prepaid API key (sent as X-Spec72-Key ONLY to https://spec72.dev or https://*.spec72.dev; redacted from all outputs)
  SPEC72_COMPACT                Set to "1" or "true" to enable compact tool mode
  SPEC72_TIMEOUT_MS             Request timeout in milliseconds
  SPEC72_ALLOW_UNSAFE_KEY_HOST  Test-only opt-in ("1") to allow sending X-Spec72-Key to a custom non-spec72.dev host
`);
  process.exit(0);
}

const bridge = createBridge({
  url: opts.url,
  apiKey: opts.apiKey,
  compact: opts.compact,
  allowUnsafeCustomHostKey: opts.allowUnsafeCustomHostKey,
  timeoutMs: opts.timeoutMs,
});

const { done } = bridge.startStdio(process.stdin, process.stdout);
await done;
