# AnTT Language Support (`vscode-antt`)

Editor support for **AnTT** (`.antt` and `.core.antt`) in VS Code, VS Code Remote (WSL / SSH), Cursor, and Antigravity.

## Features

- **TextMate Grammar**: Bundles the surface and core AnTT grammar (`syntaxes/antt.tmLanguage.json`) covering declarations, cubical primitives (`𝕀`, `𝔽`, `coe`, `hcom`, `com`), holes (`?`, `{! … !}`), escaped identifiers (`«…»`), and nested block comments (`{- … -}`).
- **Language Configuration**: Comment toggling (`--` and `{- -}`), bracket matching, and auto-closing pairs for `()`, `{}`, `[]`, instance braces `⦃⦄`, escaped names `«»`, and interactive probes `{! !}`.
- **Dual-Mode Diagnostics & Hover**:
  1. **Zero-Dependency CLI Mode (works out of the box, no `npm install` needed)**: Runs `antt check` on open and save to populate the Problems panel (`DiagnosticCollection`) and the `AnTT` output channel, and queries `antt info --json` on hover to show declared types, instantiated use-site types, and hole contexts.
  2. **Full LSP Mode (`antt lsp`)**: When `vscode-languageclient` is installed locally (`npm install`) and `antt.enableLsp` is `true`, connects directly to `antt lsp` over stdio for live edit diagnostics, semantic tokens, hover, go-to-definition, and `antt fmt` document formatting.
- **Automatic Binary Discovery**: Uses `antt` from `PATH` by default, and automatically detects a repository build at `antt/target/release/antt` or `target/release/antt` when working inside a Rattle / AnTT checkout.

## Quick Install

From WSL / Linux / macOS:

```bash
cd tools/vscode-antt
./install.sh
```

`install.sh` symlinks the extension into `~/.vscode/extensions` and, whenever present, `~/.vscode-server/extensions`, `~/.cursor/extensions`, `~/.cursor-server/extensions`, `~/.antigravity/extensions`, and `~/.antigravity-server/extensions`.

Useful flags:

```bash
./install.sh --copy       # Copy files instead of symlinking
./install.sh --uninstall  # Remove installed extension directories/symlinks
```

After installing, run **Developer: Reload Window** in your editor and open any `.antt` file.

### Optional: Enabling Live `antt lsp` Transport

The extension works immediately after `./install.sh` with zero Node dependencies. If you have Node.js/npm available and want live as-you-type LSP transport (`antt lsp`) instead of on-open/on-save CLI checking:

```bash
cd tools/vscode-antt
npm install
```

Then run **AnTT: Restart Language Support** (or reload the window).

## Settings

| Setting | Type | Default | Description |
|---|---|---|---|
| `antt.executablePath` | `string` | `"antt"` | Path to the `antt` binary. Supports `~/` expansion and automatic workspace `target/release/antt` detection when left at `"antt"`. |
| `antt.enableLsp` | `boolean` | `true` | Connect to `antt lsp` when `vscode-languageclient` is present; falls back automatically to `antt check` + `antt info` CLI mode otherwise. |

## Commands

- **AnTT: Check Current File** (`antt.checkCurrentFile`) — Save (if dirty) and run `antt check` on the active `.antt` file.
- **AnTT: Restart Language Support** (`antt.restartServer`) — Reload configuration and restart the active LSP or CLI runner.
- **AnTT: Show Output Channel** (`antt.showOutput`) — Open the `AnTT` output log.

## Note on Standalone `.antt` Files

AnTT checks modules that belong to a library declared in an `antt-project.json` file. For quick standalone scratch files, place an `antt-project.json` in the same folder:

```json
{"name": "scratch", "src": "."}
```

With root module `Lib.antt` (and `mod Foo` lines for additional modules).

---

## Türkçe Kısa Rehber

**`vscode-antt`**, VS Code, VS Code Remote (WSL / SSH), Cursor ve Antigravity editörlerinde **AnTT** (`.antt` ve `.core.antt`) dosyaları için sözdizimi renklendirmesi, tanılamalar (diagnostics) ve tür bilgisi (hover) desteği sağlar.

### Kurulum

```bash
cd tools/vscode-antt
./install.sh
```

Betik, eklentiyi `~/.vscode/extensions` dizinine ve mevcutsa `~/.vscode-server/extensions` (ve Cursor / Antigravity karşılıklarına) sembolik bağ olarak kurar. Hiçbir `npm install` adımı gerektirmeden doğrudan çalışır:

- **Sıfır Bağımlılıklı CLI Kipi**: Dosya açıldığında ve kaydedildiğinde `antt check` çalıştırarak hataları ve açık hedef (`goal`) bağlamlarını *Problems* paneline aktarır; imleçle üzerine gelindiğinde `antt info --json` üzerinden terim türlerini gösterir.
- **Tam LSP Kipi (`antt lsp`)**: İsteğe bağlı olarak eklenti klasöründe `npm install` çalıştırıldığında `vscode-languageclient` üzerinden doğrudan `antt lsp` dil sunucusuna bağlanır (anlık tanılama, tanıma gitme, semantik renklendirme ve `antt fmt` biçimlendirme).

### Ayarlar

- `antt.executablePath` (varsayılan: `"antt"`): `antt` ikili dosyasının yolu. Varsayılan değerde bırakıldığında önce `PATH`, ardından çalışma alanındaki `antt/target/release/antt` kontrol edilir.
- `antt.enableLsp` (varsayılan: `true`): `vscode-languageclient` kuruluysa `antt lsp` bağlantısını etkinleştirir; aksi durumda otomatik olarak CLI kipine geçer.

---

## Author & License

- **Author**: Abdulaziz Akraa ([abdulaziz-1akraa](https://github.com/abdulaziz-1akraa))
- **License**: Apache-2.0 (`SPDX-License-Identifier: Apache-2.0`). Bundled `syntaxes/antt.tmLanguage.json` originates from the AnTT tree under Apache-2.0.
