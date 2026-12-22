# Formally Verified Cryptography, Merkle Integrity & Anti-Replay Systems Primitives in AnTT (Rattle Ecosystem)

Hands-on developer showcase proving **compile-time mathematical correctness** and **complete bidirectional security contracts** for symmetric encryption, binary Merkle tree inclusion verifiers, stateful network anti-replay guards, and zero-bounds-check systems primitives using **AnTT** — Anthropic's Cartesian cubical proof assistant powering the **Rattle** systems programming language.

Instead of relying solely on unit tests, runtime assertions, or one-sided completeness proofs, every primitive in [`src/CipherProofs.antt`](src/CipherProofs.antt), [`src/ArxAndRingBuffer.antt`](src/ArxAndRingBuffer.antt), [`src/MerkleIntegrity.antt`](src/MerkleIntegrity.antt), and [`src/ReplayGuard.antt`](src/ReplayGuard.antt) carries machine-checked mathematical proofs verified by **both** AnTT's parallel fast kernel and `antt-core --kernel proved` (the minimal Aeneas-verified reference kernel), using **zero axioms** and **zero native extensions**.

---

## What Is Proved (`126` Admitted Declarations, `0` Rejected, `0` Holes)

### Module 1: [`src/CipherProofs.antt`](src/CipherProofs.antt) (`26` Declarations)

1. **Boolean XOR Algebra (`xor_comm`, `xor_assoc`, `xor_self`, `xor_cancel_left/right`)**
   Full algebraic laws required for stream and block cipher cancellation.
2. **Dependently-Typed Fixed-Width Bit-Vectors (`BitVec n`)**
   Key and block widths are enforced in the type signature (`BitVec n`), eliminating key/plaintext length mismatches and runtime bounds checks at compile time.
3. **N-Bit Symmetric XOR Stream Cipher (`stream_roundtrip`)**
   Proves `stream_decrypt key (stream_encrypt key plaintext) ≡ plaintext` for arbitrary bit-width `n : ℕ`.
4. **Multi-Round Feistel Block Cipher Network (`feistel_cipher_correct`)**
   Models the core cryptographic structure of **DES, Blowfish, Twofish, and Camellia**. Proves by structural induction over any round-key schedule `ks : List Key` that encryption followed by decryption recovers the exact plaintext block `(L, R) : BitVec n × BitVec n` — **even when the inner round function `F : Key → BitVec n → BitVec n` is an arbitrary non-invertible one-way function**.

```antt
pub feistel_cipher_correct : {n : ℕ} {Key : Type 0}
    (F : Key → BitVec n → BitVec n)
    (ks : List Key)
    (plaintext : BitVec n × BitVec n)
    → feistel_decrypt F ks (feistel_encrypt F ks plaintext) ≡ plaintext
feistel_cipher_correct F []       plaintext = refl
feistel_cipher_correct F (k ∷ ks) plaintext =
  ap (feistel_decrypt F ks) (feistel_round_invertible F k (feistel_encrypt F ks plaintext))
  ∙ feistel_cipher_correct F ks plaintext
```

### Module 2: [`src/ArxAndRingBuffer.antt`](src/ArxAndRingBuffer.antt) (`45` Declarations)

5. **N-Bit Circular Bit-Vector Rotations (`bv_snoc`, `bv_rotl1`, `bv_rotr1`, `bv_rotl`, `bv_rotr`)**
   Implements 1-bit and arbitrary `k`-bit circular left/right rotations on `BitVec n`, proving two-sided invertibility (`bv_rotr1_rotl1`, `bv_rotl1_rotr1`, `bv_rotr_rotl`, `bv_rotl_rotr`).
6. **Multi-Round Rotate-XOR Symmetric Cipher (`rx_cipher_correct`, `rx_encrypt_decrypt`)**
   Models ARX-style Rotate-XOR diffusion/key-mixing rounds (`rx_round`, `rx_unround`, `rx_encrypt`, `rx_decrypt`) over any key schedule `ks : List (BitVec n)`, proving lossless decryption (`rx_decrypt ks (rx_encrypt ks msg) ≡ msg`) and full ciphertext bijectivity.
7. **Compile-Time Bounded Ring-Buffer Cursor (`RingCursor`)**
   Models a capacity-bounded ring-buffer cursor over dependent `Fin (suc cap)` (`cursor_zero`, `cursor_max`, `cursor_reset`, `cursor_next`, `cursor_advance`, `cursor_saturate`). Guarantees by type construction that cursor indices never exceed `cap` (`cursor_in_bounds`, `cursor_advance_in_bounds`), and proves boundary wrap-around (`cursor_next_wraps`), in-bounds increment (`cursor_next_step`), multi-step composition (`cursor_advance_add`), and reset/saturation idempotence.

```antt
pub rx_cipher_correct : {n : ℕ} (ks : List (BitVec n)) (msg : BitVec n)
    → rx_decrypt ks (rx_encrypt ks msg) ≡ msg
rx_cipher_correct []       msg = refl
rx_cipher_correct (k ∷ ks) msg =
  ap (rx_decrypt ks) (rx_round_invertible k (rx_encrypt ks msg))
  ∙ rx_cipher_correct ks msg
```

### Module 3: [`src/MerkleIntegrity.antt`](src/MerkleIntegrity.antt) (`27` Declarations)

8. **Generic Binary Merkle Inclusion Verifier & Sub-Path Composition (`compute_root`, `verify_inclusion`, `compute_root_append`)**
   Models bottom-up Merkle inclusion paths (`Side`, `MerkleStep Hash`, `MerklePath Hash`, `step_hash`, `compute_root`, `verify_inclusion`) over any `{Hash : Type 0}` and compression function `H : Hash → Hash → Hash`. Proves path composition (`compute_root H (p₁ ++ p₂) leaf ≡ compute_root H p₂ (compute_root H p₁ leaf)`) and bidirectional boolean verifier completeness/rejection (`verify_inclusion_complete`, `verify_inclusion_compose`, `verify_inclusion_sound`, `verify_inclusion_rejects_mismatch`).
9. **Converse Collision-Bound Soundness & Tamper Rejection (`merkle_witness_unique`, `merkle_path_injective`, `merkle_forged_leaf_rejected`)**
   Given collision-resistance (`HashInjective H`), proves by structural induction that matching roots along matching tree directions uniquely determine **both** the leaf (`merkle_witness_unique`) **and** every sibling witness hash along the path (`merkle_path_injective`), guaranteeing that any forged leaf or tampered sibling path evaluates `verify_inclusion` to `false`.

```antt
pub merkle_witness_unique : {Hash : Type 0}
    (H : Hash → Hash → Hash)
    (inj : HashInjective H)
    (path₁ path₂ : MerklePath Hash)
    (leaf₁ leaf₂ : Hash)
    → path_sides path₁ ≡ path_sides path₂
    → compute_root H path₁ leaf₁ ≡ compute_root H path₂ leaf₂
    → leaf₁ ≡ leaf₂
```

### Module 4: [`src/ReplayGuard.antt`](src/ReplayGuard.antt) (`28` Declarations)

10. **Decidable Strict Comparison & Bidirectional Anti-Replay Contract (`lt_bool`, `check_nonce`)**
    Models a stateful monotonic packet nonce guard (`Decision = accept | reject_replay`, `check_nonce : ℕ → ℕ → (Decision × ℕ)`) over a verified boolean comparator `lt_bool` reflected two-ways onto `<` and `≤`. Proves both forward acceptance (`fresh_nonce_accepted`, `fresh_step_accepted`), forward rejection **with strict state frame preservation** (`stale_or_equal_rejected_and_unchanged`, `equal_nonce_rejected`), and converse characterizations (`accepted_implies_fresh`, `rejected_implies_stale_and_unchanged`).
11. **Monotonic High-Water Mark & Immediate / Delayed Stream Replay Freedom (`high_water_monotonic`, `no_double_accept`, `no_delayed_replay`)**
    Proves `high ≤ (check_nonce high nonce).1` for **all** `high` and **all** `nonce`, immediate replay rejection (`no_double_accept` — whether the first packet was fresh or already stale), and multi-packet stream replay rejection across any arbitrary burst of subsequent packets (`process_nonces_monotonic`, `no_delayed_replay`).

```antt
pub no_double_accept : (high nonce : ℕ)
    → check_nonce (check_nonce high nonce).1 nonce
      ≡ (Decision.reject_replay, (check_nonce high nonce).1)
```

---

## Verification Benchmark Results

Measured on **x86-64 Linux (WSL2 Ubuntu)** — **13th Gen Intel(R) Core(TM) i7-13620H** (16 hardware threads, 15 GiB RAM):

| Verification Stage | Scope Checked | Time | Verdict |
|---|---|---|---|
| **Cold Cache (`antt check`)** | `std` + `verified_crypto` (90 modules, **2,304 declarations**) | **1.00 s** | `0 rejected, 0 holes` |
| **Warm Incremental Cache (`antt check`)** | 90 modules, **2,304 declarations** | **0.01 s** (~100x faster) | `0 rejected, 0 holes` |
| **Aeneas-Proved Kernel (`antt-core --kernel proved`)** | Transitive closure of `feistel_cipher_correct` (33 kernel items) | **< 0.40 s** | `passed (axioms: none, native: 0)` |
| **Aeneas-Proved Kernel (`antt-core --kernel proved`)** | Transitive closure of `rx_cipher_correct` (50 kernel items) | **< 0.40 s** | `passed (axioms: none, native: 0)` |
| **Aeneas-Proved Kernel (`antt-core --kernel proved`)** | Transitive closure of `cursor_next_wraps` (37 kernel items) | **< 0.40 s** | `passed (axioms: none, native: 0)` |
| **Aeneas-Proved Kernel (`antt-core --kernel proved`)** | Transitive closure of `merkle_witness_unique` (35 kernel items) | **< 0.40 s** | `passed (axioms: none, native: 0)` |
| **Aeneas-Proved Kernel (`antt-core --kernel proved`)** | Transitive closure of `merkle_path_injective` (35 kernel items) | **< 0.40 s** | `passed (axioms: none, native: 0)` |
| **Aeneas-Proved Kernel (`antt-core --kernel proved`)** | Transitive closure of `high_water_monotonic` (41 kernel items) | **< 0.40 s** | `passed (axioms: none, native: 0)` |
| **Aeneas-Proved Kernel (`antt-core --kernel proved`)** | Transitive closure of `no_double_accept` (22 kernel items) | **< 0.40 s** | `passed (axioms: none, native: 0)` |
| **Aeneas-Proved Kernel (`antt-core --kernel proved`)** | Transitive closure of `no_delayed_replay` (69 kernel items) | **< 0.40 s** | `passed (axioms: none, native: 0)` |

---

## Quick Reproduction

After building `antt` and `antt-core` (`cd ../antt && cargo build --release -p antt -p antt-core`):

```bash
./verify_and_bench.sh
```

---

## Türkçe Özet (Geliştirici Özeti)

Bu klasör, Anthropic'in açık kaynaklı **Rattle** sistem programlama diliyle birlikte sunduğu **AnTT** kübik kanıt asistanı üzerinde geliştirilmiş; tam çift yönlü (hem kabul/tamlık hem de ters yönde sağlamlık, sahtecilik reddi ve durum koruma garantili) matematiksel olarak doğrulanmış kriptografi ve ağ/sistem güvenliği bileşenlerini içerir (`verified_crypto` içinde toplam **126 doğrulanmış bildirim**):

- **`BitVec n`, `stream_roundtrip` & `feistel_cipher_correct` (`src/CipherProofs.antt` — 26 bildirim):** Bağımlı tipli sabit genişlikli bit vektörleri, N-bit XOR akış şifresi ve tek yönlü `F` tur fonksiyonuna sahip çok turlu **Feistel blok şifreleme ağının** %100 kayıpsız geri çözüldüğünü kanıtlar.
- **`bv_rotr1_rotl1`, `rx_cipher_correct` & `RingCursor` (`src/ArxAndRingBuffer.antt` — 45 bildirim):** Dairesel bit döndürme (1-bit ve `k`-bit), çok turlu **Rotate-XOR** şifrelemesi ve `Fin (suc cap)` tabanlı taşması imkânsız dairesel tampon imlecini doğrular.
- **`MerkleIntegrity` (`src/MerkleIntegrity.antt` — 27 bildirim):** İkili **Merkle Ağacı Üyelik Kanıtı Doğrulayıcısı** için hem alt yol birleştirme ve doğrulama tamlığını (`compute_root_append`, `verify_inclusion_complete`) hem de çarpışma direnci altında **ters yönlü sağlamlığı** (`merkle_witness_unique`, `merkle_path_injective`, `merkle_forged_leaf_rejected`, `merkle_tampered_path_rejected`) kanıtlar; hiçbir sahte yaprağın veya değiştirilmiş kardeş özetin aynı kök altında kabul edilemeyeceğini garanti eder.
- **`ReplayGuard` (`src/ReplayGuard.antt` — 28 bildirim):** Ağ paketleri için durumlu **Tekrar Saldırısı Önleyici (Anti-Replay) Monoton Nonce Koruması** modeller; taze paketlerin kabulünü (`fresh_nonce_accepted`), eski/tekrar paketlerin reddedilip yüksek su izi (`high_water`) durumunun **kesin olarak değişmeden korunduğunu** (`stale_or_equal_rejected_and_unchanged`), monotonluğu (`high_water_monotonic`) ve hem anlık (`no_double_accept`) hem de gecikmeli paket akışı tekrarlarının (`no_delayed_replay`) her durumda reddedildiğini kanıtlar.
- **Çift Çekirdek Doğrulaması:** Hem paralel hızlı AnTT çekirdeğinde (**90 modül ve 2.304 bildirim soğuk önbellekle 1,00 sn; sıcak önbellekle 0,01 sn**) hem de Aeneas ile doğrulanmış minimal `antt-core --kernel proved` çekirdeğinde **sıfır aksiyom ve sıfır hatayla** `passed` onayı almıştır.

---

## Author & License

- **Author:** Abdulaziz Akraa (`abdulaziz-1akraa`)
- **License:** Apache-2.0
