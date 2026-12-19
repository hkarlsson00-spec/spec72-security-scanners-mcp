# Spec72 Security Scanners

Pre-flight security scans for MCP servers and agent skills. Call before install, pay or sign.

Spec72 Security Scanners is a **remote MCP server** over **Streamable HTTP**. There is nothing to install locally: point your MCP client at the endpoint below.

- **Endpoint:** `https://spec72.dev/api/a2a/security-mcp`
- **Transport:** Streamable HTTP (JSON-RPC 2.0 over POST, JSON responses)
- **Official MCP Registry:** `dev.spec72/spec72-security-scanners` (version `2026.12.19`)
- **Website:** https://spec72.dev/security/

## Payment

Paid tools use **x402 pay-per-call** in **USDC on Base**. A paid call without payment returns a payment-required result; the client retries with the signed payment. `watch_status` and `verify_attestation` are free. Prices are listed per tool below and can change; the live `tools/list` response is authoritative.

## Connect

`initialize` and `tools/list` are free, so a client can inspect the server before paying for any call.

```json
{
  "mcpServers": {
    "spec72-security-scanners": {
      "type": "streamable-http",
      "url": "https://spec72.dev/api/a2a/security-mcp"
    }
  }
}
```

## Tools

| Tool | What it does | Price (USDC, x402) |
| --- | --- | --- |
| `auto_scan` | Scans a `SKILL.md`, an MCP server config or an MCP `tools/list` manifest before install; returns score 0-100, verdict pass/warn/fail and findings | 0.03 |
| `mcp_drift` | Detects tool changes and rug pulls on a public remote MCP server against your baseline | 0.02 |
| `tx_check` | Pre-sign risk check for an unsigned EVM transaction (Base first) or an EIP-712 signature request | 0.02 |
| `address_risk` | Risk report for an EVM address on Base before an agent pays or approves it | 0.05 |
| `pay_guard` | Pre-flight payment check before an AI agent pays; returns allow/block/needs-confirmation | 0.005 |
| `pay_guard_receipt_verify` | Checks the HMAC signature of a receipt issued by Spec72 Pay Guard | 0.02 |
| `frontend_scan` | Security scan of a public Web3 frontend or agent UI by URL | 0.10 |
| `domain_probe` | Phishing and drainer-domain probe for a hostname, without loading the page | 0.02 |
| `agent_card_check` | Validates an A2A Agent Card before trusting a remote agent | 0.02 |
| `ai_bom` | SBOM (CycloneDX 1.5) with known-vulnerability lookup for an AI agent or MCP server dependencies | 0.10 |
| `check_drift` | On-demand drift check against your baseline, with a signed diff | Same as the scanner call |
| `watch_target` | Prepaid scheduled drift checks with signed HTTPS callbacks (minimum 30 runs) | Per run, prepaid |
| `watch_status` | Status, last runs, or cancel a watch | Free |
| `verify_attestation` | Checks a Spec72 report against its signatures | Free (rate-limited) |
| `spec72_token_risk` | Pre-swap risk check for an ERC-20 token on Base or Ethereum | 0.008 |
| `spec72_prompt_firewall` | Prompt-injection scan of untrusted text, tool results, web pages or tool definitions | 0.004 |
| `spec72_output_dlp` | Data-loss check before an AI agent returns output or passes it to another agent | 0.005 |
| `spec72_allowance_risk` | Spend-permission check for EVM wallets on Base and Ethereum before an approval is signed | 0.008 |

## Results

Scan tools return structured JSON. Depending on the tool, results include a score, a verdict (pass/warn/fail), a `recommended_action` (allow/warn/block) and findings. Reports carry an HMAC-signed attestation that `verify_attestation` can check. Results are automated and advisory.

## Links

- Security scanners: https://spec72.dev/security/
- Service catalog: https://spec72.dev/services.json
- Official MCP Registry entry: https://registry.modelcontextprotocol.io/v0/servers?search=dev.spec72/spec72-security-scanners
