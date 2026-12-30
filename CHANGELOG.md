# Changelog

All notable changes to `@spec72/mcp` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project uses [Semantic Versioning](https://semver.org/). Entries are taken from the git history of this repository and from the published npm tarballs.

## [Unreleased]

## [0.1.5] - 2026-12-30

### Fixed

- `tools/list` responses forwarded by the stdio bridge now carry corrected tool annotations for six tools. `mcp_drift` and `check_drift` were announced as read-only (`readOnlyHint: true`) although `mcp_drift` stores a per-wallet baseline on the first check, updates it on later checks and replaces it with `rebaseline: true`, and `check_drift` creates a stored baseline when none is given and replaces it with `save_baseline: true`. Both are now `readOnlyHint: false`, `destructiveHint: true`, `idempotentHint: false`, `openWorldHint: true`: each can replace a stored baseline (`rebaseline: true`, `save_baseline: true`), and replacing stored state is not additive. `session_policy_check`, `kya` and `secrets_scan` did not declare `destructiveHint`; they only analyse the submitted input and store nothing, so they now declare `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: true`. `watch_status` was announced as read-only (`readOnlyHint: true`, `destructiveHint: false`), but `action: "cancel"` sets an active watch to cancelled and clears its stored callback secret; it never creates watches, and cancelling a watch that is already cancelled, exhausted or expired changes nothing. It is now `readOnlyHint: false`, `destructiveHint: true`, `idempotentHint: true`, `openWorldHint: false`.
- Tool names, descriptions, input schemas, tool logic and the other tools are unchanged. The bridge only adjusts these annotations in `tools/list`; the remote server at `https://spec72.dev/api/a2a/security-mcp` and the static server cards on spec72.dev are updated separately.

### Changed

- Package README: added a "Pin for production" line with `npx -y @spec72/mcp@0.1.5`.
- Package README: "live settlement last verified 2026-12-19" now reads "live settlement last checked", without a date.
- Changelog: the repository-only entries that sat under `[Unreleased]` (root changelog, ESLint in CI, CodeQL; committed 2026-12-27 while the package stayed 0.1.2) moved under `[0.1.2]`, so `[Unreleased]` is empty.
- Package version and CLI `--version` (`PKG_VERSION` in `src/bridge.mjs`) bumped from 0.1.4 to 0.1.5.

### Added

- Test that asserts the annotations of these six tools in forwarded `tools/list` responses, and that other tools, names and schemas are forwarded unchanged.

## [0.1.4] - 2026-12-29

### Changed

- 0.1.4 — repository moved to the spec72dev GitHub organization; provenance now names spec72dev/spec72-security-scanners-mcp. No functional changes.

## [0.1.3] - 2026-12-29

### Changed

- Package README: positioning line now reads "Spec72 — Pay-per-call Security-as-a-Service for AI Agents"; quick start renamed to "Quick Start (60 seconds, 1 command)" with a link to the setup notes on spec72.dev.
- Package README: "All 23 Live Tools" table lists all 23 live tools with the price per call (21 paid, 2 free), replacing the 20-tool list.
- Package README: free tier clarified. Prompt Firewall and Token Risk offer 5 free calls per UTC day per client IP over HTTP only (`?tier=free` or `X-Spec72-Tier: free`); calls over MCP, including through this bridge, are paid at the normal per-call price.
- Package README: added "Trust and Verification" with the public identity records, the CSA STAR Level 1 self-assessment, OpenSSF Best Practices (passing) and npm provenance, noting that these are not a certification.
- Package version and CLI `--version` (`PKG_VERSION` in `src/bridge.mjs`) bumped from 0.1.2 to 0.1.3.

## [0.1.2] - 2026-12-27

### Changed

- Package README: the full (non-`--compact`) tool list now says 20 live tools instead of 18, and names `sol_token_risk` (Solana SPL / Token-2022 mint risk) and `sol_address_risk` (Solana address risk).
- Package version and CLI `--version` (`PKG_VERSION` in `src/bridge.mjs`) bumped from 0.1.1 to 0.1.2.

### Added

- Root `LICENSE` (MIT) and `CONTRIBUTING.md`.
- CI workflow that installs from the lockfile, runs the test suite, and checks that the CLI prints its version, on Node 20, 22, and 24.
- Root `CHANGELOG.md` covering 0.1.0, 0.1.1, and 0.1.2 (repository commit of 2026-12-27, after the 0.1.2 release; package version stayed 0.1.2).
- Static analysis: ESLint (`eslint` recommended rules, `--max-warnings 0`) runs in the CI workflow on Node 20, 22, and 24, and a CodeQL workflow analyzes the JavaScript sources on pushes and pull requests to `main` and on a weekly schedule.
- ESLint and its config packages are development dependencies only. They are not part of the published npm tarball, whose `files` list is unchanged.

### Published

- Published to npm through GitHub Actions OIDC Trusted Publishing with npm SLSA provenance.

## [0.1.1] - 2026-12-23

### Changed

- Package version and CLI `--version` (`PKG_VERSION` in `src/bridge.mjs`) bumped from 0.1.0 to 0.1.1.
- `bin` entry in `package.json` normalized from `./bin/spec72-mcp.mjs` to `bin/spec72-mcp.mjs` for npm publish. The npm registry already stored the 0.1.0 `bin` entry without the `./` prefix.
- `packages/mcp/bin/spec72-mcp.mjs` marked executable in git (mode `100755`). The bridge source is otherwise unchanged from 0.1.0.

### Published

- Published to npm through GitHub Actions OIDC Trusted Publishing with provenance. The GitHub Release includes the npm tarball, its SHA-256, and a CycloneDX SBOM.

## [0.1.0] - 2026-12-20

### Added

- First public release of `@spec72/mcp`: a zero-dependency stdio MCP bridge (`bin/spec72-mcp.mjs`, `src/bridge.mjs`) for Spec72 Security Scanners, with `--compact` mode, `--version`, and structured handling of HTTP 402 (x402 v2) payment requirements.
- The same source was committed to this repository on 2026-12-22 together with its tests, package README, and MIT license, plus supply-chain files: the npm Trusted Publishing workflow with provenance and SBOM, the OpenSSF Scorecard workflow, Dependabot configuration, and `SECURITY.md`.

[Unreleased]: https://github.com/spec72dev/spec72-security-scanners-mcp/compare/v0.1.5...HEAD
[0.1.5]: https://github.com/spec72dev/spec72-security-scanners-mcp/compare/v0.1.4...v0.1.5
[0.1.4]: https://github.com/spec72dev/spec72-security-scanners-mcp/compare/v0.1.3...v0.1.4
[0.1.3]: https://github.com/spec72dev/spec72-security-scanners-mcp/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/spec72dev/spec72-security-scanners-mcp/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/spec72dev/spec72-security-scanners-mcp/releases/tag/v0.1.1
[0.1.0]: https://www.npmjs.com/package/@spec72/mcp/v/0.1.0
