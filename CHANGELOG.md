# Changelog

All notable changes to `@spec72/mcp` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project uses [Semantic Versioning](https://semver.org/). Entries are taken from the git history of this repository and from the published npm tarballs.

## [Unreleased]

### Added

- Root `CHANGELOG.md` covering 0.1.0, 0.1.1, and 0.1.2.
- Static analysis: ESLint (`eslint` recommended rules, `--max-warnings 0`) runs in the CI workflow on Node 20, 22, and 24, and a CodeQL workflow analyzes the JavaScript sources on pushes and pull requests to `main` and on a weekly schedule.
- ESLint and its config packages are development dependencies only. They are not part of the published npm tarball, whose `files` list is unchanged.

## [0.1.4] - 2026-12-29

### Changed

- 0.1.4 — repository moved to the spec72dev GitHub organization; provenance now names spec72dev/spec72-security-scanners-mcp. No functional changes.

## [0.1.2] - 2026-12-27

### Changed

- Package README: the full (non-`--compact`) tool list now says 20 live tools instead of 18, and names `sol_token_risk` (Solana SPL / Token-2022 mint risk) and `sol_address_risk` (Solana address risk).
- Package version and CLI `--version` (`PKG_VERSION` in `src/bridge.mjs`) bumped from 0.1.1 to 0.1.2.

### Added

- Root `LICENSE` (MIT) and `CONTRIBUTING.md`.
- CI workflow that installs from the lockfile, runs the test suite, and checks that the CLI prints its version, on Node 20, 22, and 24.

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

[Unreleased]: https://github.com/spec72dev/spec72-security-scanners-mcp/compare/v0.1.4...HEAD
[0.1.4]: https://github.com/spec72dev/spec72-security-scanners-mcp/compare/v0.1.3...v0.1.4
[0.1.2]: https://github.com/spec72dev/spec72-security-scanners-mcp/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/spec72dev/spec72-security-scanners-mcp/releases/tag/v0.1.1
[0.1.0]: https://www.npmjs.com/package/@spec72/mcp/v/0.1.0
