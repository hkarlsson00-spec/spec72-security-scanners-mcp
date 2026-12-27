# @spec72/mcp

Zero-bloat, fast-startup stdio MCP bridge for [Spec72 Security Scanners](https://spec72.dev/security/).

Run pre-flight security checks directly from Claude Desktop, Cursor, Windsurf, Cline, OpenClaw, or any stdio MCP host with **zero runtime dependencies** and **no signup required**.

## Quick Start (1 command)

```bash
npx -y @spec72/mcp
```

For token-conscious agent routers, use `--compact` to expose only the 7 core pre-flight tools instead of all 20:

```bash
npx -y @spec72/mcp --compact
```

## MCP Host Configuration

### Claude Desktop / Cursor / Windsurf / Cline

```json
{
  "mcpServers": {
    "spec72-security": {
      "command": "npx",
      "args": ["-y", "@spec72/mcp", "--compact"]
    }
  }
}
```

### With Optional Prepaid API Key

Paid calls work pay-per-call via **x402 v2** (USDC on Base, Polygon, or Solana — no account needed). If you prefer prepaid credit packs instead of x402 per-call settlement, pass `SPEC72_API_KEY`:

```json
{
  "mcpServers": {
    "spec72-security": {
      "command": "npx",
      "args": ["-y", "@spec72/mcp", "--compact"],
      "env": {
        "SPEC72_API_KEY": "s72_live_..."
      }
    }
  }
}
```

Key handling for `SPEC72_API_KEY`:
- Sent **only** in the `X-Spec72-Key` header to `https://spec72.dev` or `https://*.spec72.dev` (stripped on any other host unless test-only `SPEC72_ALLOW_UNSAFE_KEY_HOST=1` is set).
- HTTP redirects are blocked (`redirect: "error"`) so the key is not forwarded cross-origin.
- The exact key value and `s72_*` tokens are redacted from outputs (200 JSON/SSE responses, 402 payment terms, structuredContent, error messages, stdout, and stderr).

## Free Tier (Out of the Box, Zero Signup)

- `watch_status` — Free (check status or cancel an existing watch; exposed in full mode)
- `verify_attestation` — Free (rate-limited; verifies Spec72 HMAC-SHA256 report signatures)
- `spec72_token_risk` — 5 free calls/day per IP before x402 ($0.02 USDC/call)
- `spec72_prompt_firewall` — 5 free calls/day per IP before x402 ($0.01 USDC/call)

## Core Pre-Flight Tools (`--compact` Mode)

| Tool | Purpose | Pricing |
| --- | --- | --- |
| `pay_guard` | Pre-payment policy & x402 endpoint check (**Advisory only**) | $0.005 USDC |
| `auto_scan` | Pre-install scan of `SKILL.md`, MCP configs, or `tools/list` manifests | $0.03 USDC |
| `tx_check` | Pre-sign EVM transaction, EIP-712, ERC-4337 UserOp, or EIP-7702 check (**Advisory only**) | $0.02 USDC |
| `address_risk` | EVM address screening (sanctions, drainer/phishing signals) | $0.05 USDC |
| `spec72_token_risk` | Pre-swap ERC-20 honeypot / tax / liquidity risk simulation | 5 free/day per IP, then $0.02 USDC |
| `spec72_prompt_firewall` | Prompt-injection scan on untrusted text, URLs, or tool definitions | 5 free/day per IP, then $0.01 USDC |
| `verify_attestation` | Verify Spec72 HMAC-SHA256 report signatures | Free (rate-limited) |

Full mode (default, without `--compact`) exposes all 20 live tools (counted from the live `tools/list` response on 27 Dec 2026), including `frontend_scan`, `domain_probe`, `agent_card_check`, `ai_bom`, `mcp_drift` (on-demand drift check), `pay_guard_receipt_verify`, `check_drift`, `watch_target`, `watch_status`, `spec72_output_dlp`, `spec72_allowance_risk`, `sol_token_risk` (Solana SPL / Token-2022 mint risk) and `sol_address_risk` (Solana address risk). Note: `--compact` filters `tools/list`; direct `tools/call` requests for other tools remain forwarded.

## How HTTP 402 (x402 v2) Is Handled

When a paid tool is invoked without a prepaid API key or signed x402 payment, the bridge does **not** crash. It returns a structured MCP tool result (`isError: true`) with decoded x402 v2 payment terms under `structuredContent.x402` so an x402-capable agent can sign and retry with `_meta["x402/payment"]`.

## CLI Flags & Environment Variables

| Flag | Env Var | Default | Description |
| --- | --- | --- | --- |
| `--compact`, `-c` | `SPEC72_COMPACT` | `false` | Filter `tools/list` to the 7 core pre-flight tools |
| `--url <url>` | `SPEC72_MCP_URL` | `https://spec72.dev/api/a2a/security-mcp` | Upstream Streamable HTTP MCP endpoint |
| `--timeout <ms>` | `SPEC72_TIMEOUT_MS` | `30000` | Upstream request timeout in milliseconds |
| — | `SPEC72_API_KEY` | *(unset)* | Optional prepaid credit key (`X-Spec72-Key`, `spec72.dev` hosts only) |
| — | `SPEC72_ALLOW_UNSAFE_KEY_HOST` | *(unset)* | **Test-only** (`1`) opt-in to send `X-Spec72-Key` to a non-`spec72.dev` host |

## Scope & Honest Limitations

- All scanners are deterministic, static/simulation checks and are **advisory only** — they do not guarantee absence of risk or confer compliance/certification.
- `mcp_drift` is an **on-demand drift check** against a prior baseline or snapshot.
- x402 v2 payment terms are offered for Base, Polygon, and Solana (USDC; live settlement last verified 2026-12-19); see [spec72.dev/pricing](https://spec72.dev/pricing).

## License

MIT
