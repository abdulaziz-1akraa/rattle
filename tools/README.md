# AnTT Developer Tooling Suite

Community developer tooling built for the **AnTT** proof assistant and **Rattle** verification ecosystem.

## Included Tools

| Directory | Description |
|---|---|
| [`antt-kit/`](antt-kit/README.md) | Zero-dependency CLI for scaffolding new AnTT packages (`init`), eliminating stale-cache and hidden-axiom hazards with dual-kernel verification (`audit`), and benchmarking cold vs. incremental proof checking (`bench`). |
| [`vscode-antt/`](vscode-antt/README.md) | Ready-to-install VS Code / Cursor editor extension providing `.antt` syntax highlighting, language configuration, live `antt lsp` integration, and zero-dependency CLI diagnostics/hover fallback. |

See also [`../verified-crypto-demo/`](../verified-crypto-demo/README.md) for 71 formally verified cryptographic and bounded-memory declarations audited end-to-end with `antt-kit` and `antt-core`.

## License

Apache-2.0
