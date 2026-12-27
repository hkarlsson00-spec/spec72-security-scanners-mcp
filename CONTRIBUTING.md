# Contributing to @spec72/mcp

Thanks for your interest. This repository is maintained by Spec72 and holds the source of the
npm package [`@spec72/mcp`](https://www.npmjs.com/package/@spec72/mcp) under `packages/mcp/`.

## How to propose a change

1. Open an issue first for anything larger than a small fix, so the change can be discussed.
2. Fork the repository (or create a branch if you have write access) and make your change.
3. Open a pull request against `main`. Pull requests are the only way changes are merged.
4. A maintainer reviews the pull request. Changes are merged only after review and after the
   CI checks pass.

## Requirements for acceptable contributions

- Node.js 20 or newer and npm.
- From `packages/mcp/`, install with `npm ci` and run `npm test`. All tests must pass.
- Add or update automated tests for any new or changed behavior. Bug fixes should include a test
  that fails before the fix.
- The bridge must keep zero runtime dependencies.
- Never commit API keys, tokens or `.env` files.
- Keep documentation honest: scanner results are advisory.

## Releases

Releases are made by maintainers only, by pushing a tag `vX.Y.Z` that matches the version in
`packages/mcp/package.json`. The tag starts the `publish-provenance` workflow, which publishes to
npm through OIDC Trusted Publishing with provenance. Contributors do not publish releases.

## Reporting bugs

Open a GitHub issue with the steps to reproduce, expected and actual behavior, the package version,
the MCP host and the Node.js version. For security issues, do **not** open a public issue; follow
[SECURITY.md](./SECURITY.md) and email contact@spec72.dev.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](./LICENSE).
