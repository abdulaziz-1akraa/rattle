# AnTT & Rattle Developer Tooling Suite

Community developer tooling built for the **AnTT** proof assistant and **Rattle** formal verification ecosystem.

## Included Tools & Audits

| Path | Description |
|---|---|
| [`antt-kit/`](antt-kit/README.md) | Zero-dependency CLI (`v0.2.0`) for scaffolding AnTT packages (`init`), dual-kernel soundness & stale-cache auditing (`audit`), static contract-gap analysis (`contract-lint`), implementation-blind specification slicing (`spec-slice`), and verification benchmarking (`bench`). |
| [`antt-kit/STDLIB_CONTRACT_AUDIT.md`](antt-kit/STDLIB_CONTRACT_AUDIT.md) | Empirical contract-strength audit across **336 `.rt` files (1,921 `pub fn` signatures)** in Rattle's `library/std/src`, cataloging 241 under-specification findings (`unconfined-no-limit`, `one-sided-branch`, and `unconstrained-result`). |
| [`vscode-antt/`](vscode-antt/README.md) | Ready-to-install VS Code / Cursor editor extension providing `.antt` syntax highlighting, language configuration, live `antt lsp` integration, and zero-dependency CLI diagnostics/hover fallback. |

See also [`../verified-crypto-demo/`](../verified-crypto-demo/README.md) for **126 formally verified cryptographic and network protocol declarations** (XOR stream cipher, multi-round Feistel cipher, Rotate-XOR cipher, bounded `RingCursor`, collision-bound **Merkle tree inclusion verifier**, and bidirectional **anti-replay nonce guard**) audited end-to-end with `antt-kit` and `antt-core`.

## License

Apache-2.0
