# Security Policy

Spec72 builds pre-flight security checks for AI agents, MCP servers and x402 payments.
This repository is the public source repository linked from the npm package
[`@spec72/mcp`](https://www.npmjs.com/package/@spec72/mcp).

The full policy is the Spec72 Vulnerability Disclosure Policy:
https://spec72.dev/security/vdp/

## How to report a vulnerability

Please do **not** open a public issue, pull request or discussion for a suspected vulnerability.

Report privately through one of these channels:

1. **GitHub Private Vulnerability Reporting**: open a private advisory at
   https://github.com/hkarlsson00-spec/spec72-security-scanners-mcp/security/advisories/new
   (available once Private Vulnerability Reporting is enabled on this repository).
2. **Email**: contact@spec72.dev

Please include the affected package version, endpoint or file, steps to reproduce, the impact,
and a proof of concept if you have one. Do not include real third-party personal data.
Reports in English or Spanish are welcome.

We handle reports asynchronously by email or through the private advisory. We do not require
live calls or meetings.

## What to expect (realistic targets for a small team)

| Step | Target |
|---|---|
| Acknowledge receipt | within 3 business days |
| Initial triage and severity | within 10 business days |
| Fix or mitigation, Critical | target 30 days |
| Fix or mitigation, High | target 60 days |
| Medium / Low | best effort, next scheduled release |
| Status updates | at least every 14 days until resolved |

We will tell you when the issue is fixed and, with your consent, credit you in our acknowledgments.

## Scope

In scope for this repository:

- The npm package `@spec72/mcp` and the source under `packages/mcp/`.
- Release and publishing configuration under `.github/workflows/`.
- The Spec72 Security Scanners remote MCP server described in this repository, and the
  Spec72 HTTP APIs under https://spec72.dev listed in the full policy.

Examples of issues we care most about: leakage or cross-origin forwarding of an API key by the
stdio bridge, bypass of payment-required (HTTP 402) handling, injection through tool inputs or
upstream responses, and supply-chain compromise of `@spec72/mcp` releases.

Out of scope: third-party services (GitHub, npm, Cloudflare and others), denial of service or
volumetric testing, social engineering, advisory verdict disagreements without a demonstrable
logic flaw, and findings from automated scanners without a working proof of impact.

## Rules of engagement

- Only test against accounts, wallets or keys you own.
- Stop and report as soon as you can demonstrate impact; do not pivot, persist or exfiltrate data.
- Do not publicly disclose before we have fixed the issue or 90 days have passed since
  acknowledgment, whichever comes first (we may agree on an extension together).

## Safe Harbor

If you make a good-faith effort to follow this policy, we consider your research authorized; we
will not pursue or support legal action against you, and if a third party brings action against
you for activities that complied with this policy, we will make it known that you acted in
compliance. This is not authorization to test third-party systems. If in doubt, ask us first at
contact@spec72.dev.

## Rewards

This is a vulnerability disclosure policy; we do not currently offer guaranteed monetary rewards.
We may, at our discretion, offer public credit for valid reports.

## Verifying releases

Releases published through the `publish-provenance` workflow are intended to carry npm provenance
attestations and a CycloneDX SBOM attached to the GitHub Release. Consumers can check registry
signatures and provenance attestations with `npm audit signatures` in a project that depends on
`@spec72/mcp`.
