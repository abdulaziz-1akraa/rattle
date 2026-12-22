# `antt-kit` (v0.2.0) — Scaffolder, Dual-Kernel Auditor, Contract-Gap Linter & Spec Slicer for AnTT & Rattle

**Author:** Abdulaziz Akraa (`abdulaziz-1akraa`)  
**License:** Apache-2.0  
**Version:** `0.2.0`  
**Runtime:** Zero-dependency Python 3 (`>= 3.8`, standard library only)

`antt-kit` is a standalone formal-verification and security CLI for **AnTT** (the Cartesian cubical proof engine) and **Rattle** (the verified systems programming language built on AnTT). It directly addresses operational, soundness, and specification-review gaps documented in the Rattle & AnTT manuals:

1. **No built-in package manager / scaffolder** ([`rattle/docs/GUIDE.md`](../../rattle/docs/GUIDE.md#what-is-missing)): configuring `antt-project.json`, relative `std` mounts, root `Lib.antt` module wiring, and cache `.gitignore` rules is manual.
2. **Verification soundness & cache hazards** ([`rattle/docs/THREAT_MODEL.md`](../../rattle/docs/THREAT_MODEL.md#known-holes)):
   - **Stale AnTT caches:** warm-cache runs admit unchanged `.oantt` artifacts on trust without re-checking kernel items.
   - **Single-kernel trust:** AnTT's parallel fast kernel and elaborator are performance-oriented; high-assurance checks benefit from independent re-verification with `antt-core --kernel proved` (the minimal Aeneas-verified slow kernel).
   - **Source & pattern hazards:** unreviewed `axiom` declarations, unfilled proof/probe holes (`?`, `?goal`, `{! ... !}`), and misleading uppercase constructor pattern bindings (`Some LIMIT`, which silently binds a fresh variable `LIMIT` and matches *any* `Some`).
3. **Contract under-specification & implementation-biased review** ([`rattle/docs/THREAT_MODEL_DETAILS.md`](../../rattle/docs/THREAT_MODEL_DETAILS.md#checking-what-a-contract-says)):
   - Machine-checked proofs only guarantee what a contract actually claims. Unbounded `#[unconfined]` functions without `limited_to` effect specs, asymmetric `Ok`/`Some`-only postconditions, and contracts that omit `result` compile and verify cleanly while leaving callers unprotected.
   - See [`STDLIB_CONTRACT_AUDIT.md`](./STDLIB_CONTRACT_AUDIT.md) for the empirical audit of Rattle's standard library (**336 `.rt` files, 1,921 `pub fn` signatures, 241 findings**).

---

## Commands

### 1. `antt-kit init` — Scaffold a Ready-to-Verify AnTT Package

Creates `antt-project.json` (auto-detecting `antt/lib` relative to the script/repository root with `--std-path` override support), `src/Lib.antt`, `src/Sample.antt` (containing 5 machine-checked definitions and cubical path proofs), and `.gitignore`.

```bash
./tools/antt-kit/antt-kit init ./my-verified-pkg --name my_verified_pkg
# Optional explicit std mount path:
./tools/antt-kit/antt-kit init ./my-verified-pkg --std-path ../antt/lib
```

### 2. `antt-kit audit` — Clean-Cache Dual-Kernel & Threat-Model Audit

Runs a three-stage verification and security audit, exiting non-zero (`1`) on any finding:

1. **Static Source Hazard Scan:** strips comments and string literals while preserving exact `file:line:col` offsets, flagging `axiom` declarations, unfilled proof holes (`?`, `?name`, `{! ... !}`), and uppercase constructor pattern bindings (`Some LIMIT`).
2. **Isolated Fresh-Cache Fast-Kernel Check:** creates a fresh temporary `ANTT_CACHE_DIR` (eliminating stale-cache trust), runs `antt check <project_dir>`, and inspects `antt report <project_dir>` metadata for rejected items, holes, axioms, and native extensions.
3. **Minimal Aeneas-Verified Slow-Kernel Check:** discovers `pub` definitions and theorems across `<project_dir>/src/**/*.antt` and runs `antt-core --kernel proved --show <symbol> ... $ANTT_CACHE_DIR` to independently re-verify every compiled kernel item and inspect each public theorem's transitive trust footprint (`axioms: none`, `native: 0`).

```bash
./tools/antt-kit/antt-kit audit ./verified-crypto-demo
```

Optional flags: `--no-core`, `--allow-axioms NAME,...`, `--allow-native-ext EXT,...`, `--antt-bin PATH`, `--antt-core-bin PATH`.

### 3. `antt-kit contract-lint` — Static Contract-Gap Analyzer *(New in v0.2.0)*

Comment- and string-aware static analyzer scanning Rattle `.rt` (and AnTT `.antt`) files for four classes of contract under-specification:

- **`unconfined-no-limit`:** `#[unconfined]` `pub fn` in `.rt` lacking a `limited_to` effect bound inside a `spec { ... }` block (e.g., `std::io::read` and `std::io::write_all`, whereas `std::io::write` properly bounds effects via `limited_to`).
- **`one-sided-branch`:** `pub fn` returning top-level `Result` or `Option` whose `ensures` clauses constrain `Ok` or `Some` without constraining `Err` or `None` (and without `elim result`).
- **`unconstrained-result`:** Non-unit `pub fn` (`-> T` where `T` is neither `()` nor `!`) declaring contract clauses (`requires`, `always`, `panics_only_if`, `ensures`) without ever constraining `result` in `ensures` or `spec`.
- **`trivial-clause`:** Vacuous `ensures` containing only `true` / `⊤` or unsatisfiable `requires` containing top-level `⊥` / `false`.

```bash
# Plain-text terminal report
./tools/antt-kit/antt-kit contract-lint rattle/library/std/src/io.rt

# GitHub-Flavored Markdown or JSON report across an entire crate
./tools/antt-kit/antt-kit contract-lint rattle/library/std/src --markdown --max-findings 25
./tools/antt-kit/antt-kit contract-lint rattle/library/std/src --json

# CI gate (exit code 1 if any contract gaps are found)
./tools/antt-kit/antt-kit contract-lint ./my-rattle-crate --strict
```

### 4. `antt-kit spec-slice` — Implementation-Blind Specification Review Bundle *(New in v0.2.0)*

Produces a Markdown **Implementation-Blind Specification Review Bundle** from `.rt` and `.antt` sources: extracts doc comments (`//!`, `///`, `--`), `pub` type/data/record/trait definitions, `ghost` models, `pub` function/theorem signatures, and all `requires` / `ensures` / `always` / `panics_only_if` / `total_if` / `canceled` / `spec` clauses while eliding `{ ... }` implementation bodies and proof terms (`= ...`), allowing human auditors to review contract strength without confirmation bias from the code.

```bash
# Print sliced specification bundle to stdout
./tools/antt-kit/antt-kit spec-slice rattle/library/std/src/io.rt

# Save a multi-file review bundle to disk
./tools/antt-kit/antt-kit spec-slice ./verified-crypto-demo --output /tmp/crypto-spec-review.md
```

### 5. `antt-kit bench` — Cold-Cache vs Warm-Cache Verification Benchmark

Measures cold-cache elaboration/checking speed against warm incremental cache speed (plus `antt-core --kernel proved` throughput) in an isolated temporary cache directory and emits a GitHub-Flavored Markdown table.

```bash
./tools/antt-kit/antt-kit bench ./verified-crypto-demo
```

---

## Türkçe Özet (Geliştirici Özeti)

**`antt-kit` (v0.2.0)**, **Rattle** sistem programlama dili ve **AnTT** kübik kanıt motoru için hiçbir harici bağımlılık gerektirmeyen (yalnızca Python 3 standart kütüphanesi) bir paket ilklendirme, çift çekirdekli güvenlik denetimi, statik sözleşme analizi (*contract-lint*), gövdesiz belirtim dilimleme (*spec-slice*) ve performans ölçüm aracıdır.

- **`antt-kit init <dizin>`:** Bağıl `antt/lib` standart kütüphane bağlantısını otomatik algılayan `antt-project.json`, `src/Lib.antt`, doğrulanmış kübik kanıtlar içeren `src/Sample.antt` ve `.gitignore` dosyalarını oluşturur.
- **`antt-kit audit <proje_dizini>`:** Bayat önbellek (*stale cache*) riskini ortadan kaldırmak için sıfır ve izole bir geçici `ANTT_CACHE_DIR` içinde hem hızlı paralel `antt check` çekirdeğini hem de Aeneas ile doğrulanmış minimal `antt-core --kernel proved` çekirdeğini çalıştırır; ayrıca `axiom`, açık kanıt boşlukları (`?`, `{! ... !}`) ve yanıltıcı `Some LIMIT` örüntü bağlamalarını yakalar.
- **`antt-kit contract-lint <yol> [--markdown] [--json] [--max-findings N]`:** `.rt` ve `.antt` dosyalarını yorum ve dizge (*string*) farkındalığıyla tarayarak eksik sözleşme kalıplarını (`unconfined-no-limit`, `one-sided-branch`, `unconstrained-result`, `trivial-clause`) raporlar. Rattle standart kütüphanesi üzerindeki gerçek denetim bulguları için [`STDLIB_CONTRACT_AUDIT.md`](./STDLIB_CONTRACT_AUDIT.md) belgesine bakınız.
- **`antt-kit spec-slice <yol> [--output <dosya>]`:** Uygulama gövdelerini (`{ ... }`) ve kanıt terimlerini ayıklayarak yalnızca dokümantasyon yorumlarını, veri/tip tanımlarını, `pub` imzaları ve sözleşme koşullarını içeren **Uygulamadan Bağımsız Belirtim İnceleme Paketi** (Markdown) üretir.
- **`antt-kit bench <proje_dizini>`:** Soğuk (*cold-cache*), sıcak (*warm-cache*) ve `antt-core` doğrulama sürelerini karşılaştıran Markdown tablosu çıktılar.
