# `antt-kit` — Package Scaffolder, Threat-Model Auditor & Benchmark CLI for AnTT

**Author:** Abdulaziz Akraa (`abdulaziz-1akraa`)  
**License:** Apache-2.0  
**Runtime:** Zero-dependency Python 3 (`>= 3.8`, standard library only)

`antt-kit` is a standalone developer CLI for **AnTT** (the Cartesian cubical proof assistant behind the **Rattle** systems programming language). It directly addresses two operational and security gaps documented in the Rattle & AnTT manuals:

1. **No built-in package manager / scaffolder** ([`rattle/docs/GUIDE.md`](../../rattle/docs/GUIDE.md#what-is-missing)): setting up `antt-project.json`, `std` library mounts, root `Lib.antt` module wiring, and `.gitignore` rules is manual.
2. **Verification soundness & contract hazards** ([`rattle/docs/THREAT_MODEL.md`](../../rattle/docs/THREAT_MODEL.md#known-holes)):
   - **Stale AnTT caches:** warm-cache runs admit unchanged `.oantt` artifacts on trust without re-opening or re-checking kernel items, and stale cache state after file/axiom changes has historically permitted false verdicts.
   - **Single-kernel trust:** AnTT's parallel fast kernel and elaborator are performance-oriented; high-assurance checks benefit from independent re-verification with `antt-core --kernel proved` (the minimal Aeneas-verified slow kernel).
   - **Source & contract hazards:** unreviewed `axiom` declarations, leftover proof/probe holes (`?`, `?goal`, `{! ... !}`), and misleading uppercase single-identifier pattern bindings inside constructors (such as `Some LIMIT`, which silently binds a fresh variable `LIMIT` and matches *any* `Some`).

---

## Commands

### 1. `antt-kit init` — Scaffold a Ready-to-Verify Package

Creates `antt-project.json` (mounting `std` to `/home/ada/rattle/antt/lib` by default, or any relative/absolute `--std-path`), `src/Lib.antt`, `src/Sample.antt` (containing 5 machine-checked definitions and cubical path proofs), and `.gitignore`.

```bash
./tools/antt-kit/antt-kit init ./my-verified-pkg --name my_verified_pkg
# Or with a relative std mount:
./tools/antt-kit/antt-kit init ./my-verified-pkg --std-path ../antt/lib
```

### 2. `antt-kit audit` — Clean-Cache Dual-Kernel & Threat-Model Audit

Runs a three-stage verification and security audit, exiting non-zero (`1`) on any finding:

1. **Static Source Hazard Scan:** strips comments and string literals while preserving exact `file:line:col` positions, flagging `axiom` declarations, unfilled proof holes (`?`, `?name`, `{! ... !}`), and uppercase constructor pattern bindings (`Some LIMIT`).
2. **Isolated Fresh-Cache Fast-Kernel Check:** creates a fresh temporary `ANTT_CACHE_DIR` (eliminating stale-cache trust), runs `antt check <project_dir>`, and inspects `antt report <project_dir>` metadata for rejected items, holes, axioms, and native extensions.
3. **Minimal Aeneas-Verified Slow-Kernel Check:** discovers `pub` definitions and theorems across `<project_dir>/src/**/*.antt` and runs `antt-core --kernel proved --show <symbol> ... $ANTT_CACHE_DIR` to independently re-verify every compiled kernel item and inspect each public theorem's transitive trust footprint (`axioms: none`, `native: 0`).

```bash
./tools/antt-kit/antt-kit audit ./verified-crypto-demo
```

Optional flags:
- `--no-core`: skip the `antt-core --kernel proved` stage.
- `--allow-axioms NAME,...`: explicitly permit named axioms (e.g., `Prim.Axiom.lem`).
- `--allow-native-ext EXT,...`: explicitly permit native extensions (e.g., `nat`).
- `--antt-bin PATH` / `--antt-core-bin PATH`: override binary locations (also configurable via `ANTT_BIN` and `ANTT_CORE_BIN`).

### 3. `antt-kit bench` — Cold-Cache vs Warm-Cache Verification Benchmark

Measures cold-cache elaboration/checking speed against warm incremental cache speed (plus `antt-core --kernel proved` throughput) in an isolated temporary cache directory and prints a ready-to-paste GitHub-Flavored Markdown table.

```bash
./tools/antt-kit/antt-kit bench ./verified-crypto-demo
```

---

## Türkçe Özet (Geliştirici Özeti)

**`antt-kit`**, Rattle sistem programlama dilinin kanıt motoru olan **AnTT** için hiçbir harici kütüphane gerektirmeyen (sıfır bağımlılıklı Python 3) bir paket ilklendirme, güvenlik denetimi ve performans ölçüm aracıdır.

`GUIDE.md` ve `THREAT_MODEL.md` belgelerinde belirtilen eksiklikleri doğrudan çözer:

- **`antt-kit init <dizin>`:** Standart kütüphane (`std`) bağlantısı yapılandırılmış `antt-project.json`, `src/Lib.antt`, gerçek kübik kanıtlar içeren `src/Sample.antt` ve `.gitignore` dosyalarını tek komutla oluşturur.
- **`antt-kit audit <proje_dizini>`:** Bayat önbellek (*stale cache*) zafiyetini önlemek için her çalıştırmada izole ve sıfır bir geçici `ANTT_CACHE_DIR` oluşturur; projeyi hem paralel hızlı `antt check` çekirdeğiyle hem de Aeneas ile doğrulanmış minimal `antt-core --kernel proved` çekirdeğiyle (`pub` tanım ve teoremler üzerinde `--show` ile) çift katmanlı doğrular. Ayrıca kaynak kodları `axiom` bildirimleri, açık bırakılmış kanıt boşlukları (`?`, `{! ... !}`) ve `Some LIMIT` gibi büyük harfli yanıltıcı yapıcı (*constructor*) örüntü bağlamalarına karşı tarar.
- **`antt-kit bench <proje_dizini>`:** Soğuk önbellek (*cold-cache*) ve sıcak önbellek (*warm-cache*) doğrulama sürelerini karşılaştırarak temiz bir Markdown performans tablosu üretir.
