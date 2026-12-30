# @spec72/mcp

Zero-bloat, fast-startup stdio MCP bridge for **Spec72 — Pay-per-call Security-as-a-Service for AI Agents** ([spec72.dev/security](https://spec72.dev/security/)).

Run pre-flight security checks before your agent installs a tool, signs, pays or trusts a counterparty, directly from Claude Desktop, Cursor, Windsurf, Cline, OpenClaw, or any stdio MCP host, with **zero runtime dependencies** and **no signup required**.

## Quick Start (60 seconds, 1 command)

```bash
npx -y @spec72/mcp
```

Pin for production: `npx -y @spec72/mcp@0.1.5` (or `"args": ["-y", "@spec72/mcp@0.1.5"]` in your MCP host config) so a later release is not picked up without you choosing it.

Add it to your MCP host config (see below), then call `tools/list`. Full setup notes: [spec72.dev/security/#quick-start](https://spec72.dev/security/#quick-start).

For token-conscious agent routers, use `--compact` to expose only the 7 core pre-flight tools instead of all 23:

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

## Pricing and Free Tools

Paid tools cost **$0.005 to $0.10 USDC per call** (live prices: [spec72.dev/pricing](https://spec72.dev/pricing) and [spec72.dev/llms.txt](https://spec72.dev/llms.txt)).

Free tools (zero signup):
- `watch_status` — Free (check status or cancel an existing watch; exposed in full mode)
- `verify_attestation` — Free (rate-limited; verifies Spec72 HMAC-SHA256 report signatures)

Free tier: Prompt Firewall and Token Risk offer 5 free calls per UTC day per client IP over **HTTP only**, opt in with `?tier=free` or the header `X-Spec72-Tier: free`. Calls made **over MCP, including through this bridge, are paid** at the normal per-call price.

## All 23 Live Tools

Full mode (default, without `--compact`) exposes all 23 live tools: 21 paid and 2 free (counted from the live `tools/list` response of `https://spec72.dev/api/a2a/security-mcp` and `https://spec72.dev/health` on 29 Dec 2026).

| Tool | Purpose | Price per call |
| --- | --- | --- |
| `pay_guard` | Pre-payment policy & x402 endpoint check (**Advisory only**) | $0.005 USDC |
| `auto_scan` | Pre-install scan of `SKILL.md`, MCP configs, or `tools/list` manifests | $0.03 USDC |
| `tx_check` | Pre-sign EVM transaction, EIP-712, ERC-4337 UserOp, or EIP-7702 check (**Advisory only**) | $0.02 USDC |
| `address_risk` | EVM address screening (sanctions, drainer/phishing signals) | $0.05 USDC |
| `spec72_token_risk` | Pre-swap ERC-20 honeypot / tax / liquidity risk simulation | $0.008 USDC |
| `spec72_prompt_firewall` | Prompt-injection scan on untrusted text, URLs, or tool definitions | $0.005 USDC |
| `verify_attestation` | Verify Spec72 HMAC-SHA256 report signatures | Free (rate-limited) |
| `frontend_scan` | Security scan of a public Web3 frontend or agent UI by URL | $0.10 USDC |
| `domain_probe` | Phishing and drainer-domain probe for a hostname | $0.02 USDC |
| `agent_card_check` | Validate an A2A Agent Card against the A2A 1.0 spec | $0.02 USDC |
| `ai_bom` | Basic CycloneDX SBOM of an AI agent or MCP server, with known-vulnerability lookup | $0.10 USDC |
| `mcp_drift` | On-demand drift check of a remote MCP server against your baseline | $0.02 USDC |
| `pay_guard_receipt_verify` | Check the HMAC signature of a Pay Guard receipt | $0.02 USDC |
| `check_drift` | On-demand drift check against your baseline (snapshot or `baseline_id`) | Same as the scanner it re-runs ($0.02–$0.05 USDC) |
| `watch_target` | Scheduled drift checks with signed HTTPS callbacks (prepaid, minimum 30 runs) | Runs × per-run price |
| `watch_status` | Status, last runs, or cancel a watch | Free |
| `spec72_output_dlp` | Data-loss check before an agent returns output or passes it on | $0.005 USDC |
| `spec72_allowance_risk` | Spend-permission check for EVM wallets before an agent signs an approval | $0.008 USDC |
| `sol_token_risk` | Pre-trade risk check for a Solana SPL Token or Token-2022 mint | $0.01 USDC |
| `sol_address_risk` | Pre-payment risk check for a Solana address | $0.03 USDC |
| `session_policy_check` | Pre-grant check of a session key / smart-account permission policy | $0.03 USDC |
| `kya` | Know-Your-Agent: pass / review / fail verdict on a counterparty AI agent | $0.05 USDC |
| `secrets_scan` | Secrets and credential scan of agent configs (`mcp.json`, `SKILL.md`, `.env`) | $0.005 USDC |

The 7 tools in `--compact` mode are `pay_guard`, `auto_scan`, `tx_check`, `address_risk`, `spec72_token_risk`, `spec72_prompt_firewall` and `verify_attestation`. Note: `--compact` filters `tools/list`; direct `tools/call` requests for other tools remain forwarded.

## Trust and Verification

Public records you can check yourself (details: [spec72.dev/reputation](https://spec72.dev/reputation/)):

- **Base ERC-8004 #1238687** — on-chain agent identity in the ERC-8004 Identity Registry on Base.
- **Concordium #6070** — Concordium Agent Registry, Mainnet (shows a verified human identity stands behind the agent; not an endorsement of Spec72).
- **Self Agent ID #333 on Celo** — SelfAgentRegistry on Celo Mainnet.
- **CSA STAR Level 1 listed (self-assessment)** — published self-assessment in the Cloud Security Alliance STAR Registry, including STAR for AI Level 1.
- **OpenSSF Best Practices: passing** — [bestpractices.dev project 18897](https://www.bestpractices.dev/en/projects/18897) for this repository.
- **npm provenance** — published from GitHub Actions via npm Trusted Publishing (OIDC), with SLSA provenance attestations on npm.

These records describe identity, published self-assessments and build provenance. They are not a certification, and they say nothing about the correctness of any scan result.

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
