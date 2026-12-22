# Empirical Contract-Gap Audit of the Rattle Standard Library (`std`)

**Author:** Abdulaziz Akraa (`abdulaziz-1akraa`)  
**License:** Apache-2.0  
**Tooling:** `antt-kit` v0.2.0 (`contract-lint` & `spec-slice`)  
**Target Corpus:** `rattle/library/std/src` (336 `.rt` files, 1,921 `pub fn` signatures)

---

## 1. Executive Summary

In Rattle's verification architecture ([`rattle/docs/THREAT_MODEL.md`](../../rattle/docs/THREAT_MODEL.md)), AnTT rejects invalid proofs, unfilled holes, and undeclared axioms, shifting the primary human audit surface to **specification completeness**: a machine-checked proof guarantees only what a function's contract explicitly states.

Running `antt-kit contract-lint rattle/library/std/src` across all 336 `.rt` modules (1,921 public function signatures outside macro templates) surfaced **241 static contract under-specification findings** across three active gap categories:

| Rule | Findings | Contract Under-Specification Pattern |
|---|---:|---|
| `unconfined-no-limit` | **205** | `#[unconfined]` `pub fn` missing a `limited_to` effect bound in `spec { ... }` |
| `one-sided-branch` | **19** | `Result`/`Option` `pub fn` constraining `Ok`/`Some` without `Err`/`None` or `elim result` |
| `unconstrained-result` | **17** | Non-unit `pub fn` declaring contract clauses without constraining `result` in `ensures` or `spec` |
| `trivial-clause` | **0** | Vacuous `ensures { true }` / `ensures { ⊤ }` or unsatisfiable `requires { ⊥ }` / `requires { false }` |
| **Total** | **241** | Across 17 top-level `std` subsystems |

---

## 2. Distribution by Standard Library Subsystem

| Subsystem (`std::*`) | `unconfined-no-limit` | `one-sided-branch` | `unconstrained-result` | `trivial-clause` | Total |
|---|---:|---:|---:|---:|---:|
| `net` | 58 | 0 | 0 | 0 | **58** |
| `fs` | 44 | 0 | 3 | 0 | **47** |
| `os` | 45 | 0 | 0 | 0 | **45** |
| `io` | 15 | 10 | 0 | 0 | **25** |
| `path` | 11 | 0 | 0 | 0 | **11** |
| `collections` | 1 | 3 | 4 | 0 | **8** |
| `rt` | 7 | 0 | 0 | 0 | **7** |
| `sync` | 0 | 0 | 7 | 0 | **7** |
| `thread` | 3 | 2 | 2 | 0 | **7** |
| `time` | 6 | 0 | 0 | 0 | **6** |
| `panic` | 4 | 1 | 0 | 0 | **5** |
| `signal` | 3 | 1 | 0 | 0 | **4** |
| `fmt` | 2 | 1 | 0 | 0 | **3** |
| `lang` | 3 | 0 | 0 | 0 | **3** |
| `process` | 2 | 0 | 1 | 0 | **3** |
| `env` | 1 | 0 | 0 | 0 | **1** |
| `string` | 0 | 1 | 0 | 0 | **1** |
| **Total** | **205** | **19** | **17** | **0** | **241** |

*(Note: `os/linux.rt` defines 292 `#[unconfined] pub fn` raw Linux syscall wrappers that properly declare `spec { ... limited_to ... }` bounds and therefore pass `unconfined-no-limit`; the 45 `os` findings originate in higher-level `os::fd` and `os::unix` wrappers that drop those bounds.)*

---

## 3. Concrete Findings & Case Studies

### 3.1 Unbounded Ambient Effects on `#[unconfined]` Public APIs (`unconfined-no-limit` — 205 findings)

In Rattle, marking a function `#[unconfined]` grants permission to perform arbitrary system calls and terminate the process (`exit_group`), unless its specification restricts effects via `limited_to` inside a `spec { ... }` clause (or the caller explicitly threads an `io` syscall-log invariant).

Generating an implementation-blind slice of `rattle/library/std/src/io.rt` (`antt-kit spec-slice rattle/library/std/src/io.rt`) exposes a direct asymmetry across descriptor primitives in the same file:

- **`io::read` (`io.rt:84`) — FLAGGED (`unconfined-no-limit`):**
  ```rust
  #[partial]
  #[unconfined]
  pub fn read(file: u32, buffer: &mut [u8]) -> result::Result<usize, Errno>
      ensures same_length { length buffer.new ≡ length buffer.old }
      ensures at_most { (count : ℕ) → result ≡ Ok count → count ≤ length buffer.old }
      panics_only_if { ⊥ }
      requires io { 0 < length buffer.old }
      always io { specs.io.Own (specs.io.Reads file (length buffer.old) io.old) io.log }
      ensures io { ... }
  { /* body elided */ }
  ```
  `io::read` carries `#[unconfined]` with **no** `spec { λ run. limited_to ... }` bound. For callers using the default (non-`io`) contract, the specification alone does not rule out syscalls on unrelated file descriptors or ambient IO side effects.

- **`io::write` (`io.rt:103`) — NOT FLAGGED (properly bounded reference pattern):**
  ```rust
  #[partial]
  #[unconfined]
  pub fn write(file: u32, bytes: &[u8]) -> result::Result<usize, Errno>
      ensures { (count : ℕ) → result ≡ Ok count → count ≤ length bytes.now }
      panics_only_if { ⊥ }
      spec { λ run. limited_to (λ _ file _. call_on "write" file) this-clauses run }
      ...
  ```
  `io::write` explicitly confines its ambient execution to `"write"` calls on `file`.

- **`io::write_all` (`io.rt:134`) — FLAGGED (`unconfined-no-limit`):**
  Omits both `spec { ... limited_to ... }` and default (non-`io`) `ensures` clauses, despite wrapping `io::write` on the same descriptor `file`.

- **Representative high-exposure wrappers also missing `limited_to`:**
  - `fs.rt:51, 61, 71` — `fs::read`, `fs::read_to_string`, `fs::write` (carry `#[unconfined]` with zero contract clauses).
  - `fs/file.rt:58, 77, 98` — `File::open`, `File::create`, `File::metadata`.
  - `io/vectored.rt:112, 132, 149, 173, 194, 220` — `read_vectored`, `write_vectored`, `read_vectored_at`, `write_vectored_at`, `read_vectored_with`, `write_vectored_with`.
  - `collections/hash_map/random_state.rt:24` — `RandomState::new` (ambient `#[unconfined]` on hash-seed initialization without confining effects to `getrandom`).

---

### 3.2 Asymmetric Postconditions on `Result` and `Option` (`one-sided-branch` — 19 findings)

`contract-lint` identifies 19 `pub fn` items returning top-level `Result` or `Option` where `ensures` constrains `Ok` / `Some` without `Err` / `None` or `elim result`:

1. **Unconstrained Failure Branches (6 findings where `Err` is completely unspecified):**
   - `collections/binary_heap/methods.rt:35` (`BinaryHeap::try_reserve`) & `string/editing.rt:45` (`String::try_reserve`):
     ```rust
     pub fn try_reserve(&mut self, additional: usize) -> Result<(), AllocError>
         ensures keeps { self.new ≡ self.old }
         ensures fits { result ≡ Ok tt → 2 * (length self.old + additional) < 2 ^ usize_bits }
     ```
     Because `Err` is unguarded, a trivial implementation that always returns `Err(AllocError)` without attempting allocation satisfies both `keeps` and `fits`. (Contrast `String::try_push_str` at `string/editing.rt:51`, which at least states state preservation on `Err`, though capacity-reservation liveness remains unstated.)
   - `thread/builder.rt:33` (`Builder::spawn`) & `thread/builder.rt:55` (`Builder::spawn_scoped`): `ensures*` specifies the thread promise when `result-source.decode ends result-model ≡ Ok it`, with no `Err` clause characterizing failure or dropped-closure state on `Err`.
   - `fmt/derived.rt:10` (`first`) & `panic.rt:72` (`catch_unwind`, where `result ≡ Ok value` is intentional under Rattle's abort-on-panic model because unwinding never occurs).

2. **Two-Tier Default vs. `io` Contract Gap (10 findings in `std::io`):**
   - `io.rt:84` (`read`), `io.rt:103` (`write`), `io/messages.rt:32, 75` (`send_message`, `receive_message`), and `io/vectored.rt:112, 132, 149, 173, 194, 220` (`read_vectored*`, `write_vectored*`).
   - Each declares a one-sided primary `ensures` (`(count : ℕ) → result ≡ Ok count → count ≤ length ...`) while placing `Err` characterization solely inside the optional `ensures io` second contract. Any verified caller that does not opt into `io` syscall-log tracking receives neither `Err` constraints nor buffer-content postconditions.

3. **Syntactic Precision Notes (3 findings with implicit branch coverage):**
   - `signal.rt:56` (`Signal::from_number`): uses a biconditional `(it : _) → (result ≡ Some it) ↔ (specs.signals.number it ≡ number)`, which logically entails `result ≡ None` when no signal matches `number`, though `None` is not named syntactically.
   - `collections/btree_map.rt:341` (`BTreeMap::insert`) & `collections/hash_map/map.rt:401` (`HashMap::insert`): equate `result ≡ lookup ...` (determining both `Some` and `None`) while mentioning `Some` inside map-update or key-drop clauses.

---

### 3.3 Contracts Omitting Return-Value Constraints (`unconstrained-result` — 17 findings)

Non-unit public functions that carry formal contract clauses (`requires`, `always`, `panics_only_if`, or `ensures`) yet never mention `result` in `ensures` or `spec` create an audit blind spot: the function appears "verified" in signatures, while callers learn nothing about its returned value.

| Location | Function | Return Type | Clauses Present | Missing Specification |
|---|---|---|---|---|
| `collections/hash_map/map.rt:388` | `HashMap::try_reserve` | `Result<(), AllocError>` | `ensures` | Preserves map entries, but `result` (`Ok` vs `Err` and capacity bound) is completely unmentioned |
| `collections/hash_set.rt:224` | `HashSet::try_reserve` | `Result<(), AllocError>` | `ensures` | Preserves set elements; `result` unconstrained |
| `collections/vec_deque/capacity.rt:32` | `VecDeque::try_reserve` | `Result<(), AllocError>` | `ensures` | Preserves deque elements; `result` unconstrained |
| `collections/vec_deque/capacity.rt:43` | `VecDeque::try_reserve_exact` | `Result<(), AllocError>` | `ensures` | Preserves deque elements; `result` unconstrained |
| `thread/parallelism.rt:12` | `available_parallelism` | `io::Result<NonZero<usize>>` | `always io`, `ensures io` | Proves `sched_getaffinity` syscall occurred, but never links `result` to the returned CPU mask |
| `fs/metadata.rt:13` | `fs::metadata` | `io::Result<Metadata>` | `panics_only_if` | Panic bound only; returned `Metadata` / `Err` unconstrained (unlike `File::metadata_of` at line 29) |
| `fs/remove.rt:14` | `fs::remove_file` | `io::Result<()>` | `panics_only_if` | Panic bound only; `Ok`/`Err` outcome unconstrained |
| `fs/rename.rt:12` | `fs::rename` | `io::Result<()>` | `panics_only_if` | Panic bound only; `Ok`/`Err` outcome unconstrained |
| `process.rt:24` | `process::id` | `u32` | `panics_only_if` | Panic bound only; PID range (`< 2^31`) and `getpid` correspondence unstated |
| `sync/once_lock.rt:85` | `OnceLock::get_or_init` | `&T` | `panics_only_if` | Panic bound only; returned `&T` reference not linked to initialized cell state |
| `sync/once_lock.rt:110` | `OnceLock::wait` | `&T` | `panics_only_if` | Panic bound only; returned `&T` reference unconstrained |
| `sync/arc/weak.rt:85` | `Weak::upgrade` | `Option<Arc<T>>` | `panics_only_if` | Panic bound only; `Some`/`None` upgrade semantics unstated |
| `sync/barrier.rt:26` | `Barrier::wait` | `BarrierWaitResult` | `panics_only_if` | Panic bound only; leader election invariant unstated |
| `sync/mutex/object.rt:59` | `Mutex::lock` (dyn) | `MutexGuardDyn<'a, D>` | `panics_only_if` | Panic bound only; guard ownership relation unstated |
| `sync/rw_lock/object.rt:61` | `RwLock::read` (dyn) | `RwLockReadGuardDyn<'a, D>` | `panics_only_if` | Panic bound only; read-guard state unstated |
| `sync/rw_lock/object.rt:73` | `RwLock::write` (dyn) | `RwLockWriteGuardDyn<'a, D>` | `panics_only_if` | Panic bound only; write-guard state unstated |
| `thread/scoped.rt:123` | `Scope::defer` | `io::Result<Deferred>` | `requires` | Precondition only; `result` unconstrained |

---

## 4. Reproducing This Audit

From the repository root:

```bash
# 1. Full Markdown contract-gap report across Rattle's standard library
./tools/antt-kit/antt-kit contract-lint rattle/library/std/src --markdown

# 2. Machine-readable JSON report or bounded preview
./tools/antt-kit/antt-kit contract-lint rattle/library/std/src --json
./tools/antt-kit/antt-kit contract-lint rattle/library/std/src --max-findings 20

# 3. Implementation-blind specification slice of std::io (bodies elided)
./tools/antt-kit/antt-kit spec-slice rattle/library/std/src/io.rt
```
