# Formally Verified Symmetric Cryptography & Bounded Systems Primitives in AnTT (Rattle Ecosystem)

Hands-on developer showcase proving **compile-time mathematical correctness** for symmetric encryption and zero-bounds-check systems primitives using **AnTT** — Anthropic's Cartesian cubical proof assistant powering the **Rattle** systems programming language.

Instead of relying solely on unit tests or runtime length/bounds assertions, every primitive in [`src/CipherProofs.antt`](src/CipherProofs.antt) and [`src/ArxAndRingBuffer.antt`](src/ArxAndRingBuffer.antt) carries machine-checked mathematical proofs verified by **both** AnTT's parallel fast kernel and `antt-core` (the minimal Aeneas-verified reference kernel), using **zero axioms** and **zero native extensions**.

---

## What Is Proved (`71` Admitted Declarations, `0` Rejected, `0` Holes)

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

---

## Verification Benchmark Results

Measured on **x86-64 Linux (WSL2 Ubuntu)** — **13th Gen Intel(R) Core(TM) i7-13620H** (16 hardware threads, 15 GiB RAM):

| Verification Stage | Scope Checked | Time | Verdict |
|---|---|---|---|
| **Cold Cache (`antt check`)** | `std` + `verified_crypto` (88 modules, **2,249 declarations**) | **1.75 s** | `0 rejected, 0 holes` |
| **Warm Incremental Cache (`antt check`)** | 88 modules, **2,249 declarations** | **0.02 s** (~87x faster) | `0 rejected, 0 holes` |
| **Minimal Reference Kernel (`antt-core`)** | Transitive closure of `feistel_cipher_correct` (33 kernel items) | **< 0.05 s** | `passed (axioms: none, native: 0)` |
| **Minimal Reference Kernel (`antt-core`)** | Transitive closure of `rx_cipher_correct` (50 kernel items) | **< 0.05 s** | `passed (axioms: none, native: 0)` |
| **Minimal Reference Kernel (`antt-core`)** | Transitive closure of `cursor_next_wraps` (37 kernel items) | **< 0.05 s** | `passed (axioms: none, native: 0)` |

---

## Quick Reproduction

After building `antt` and `antt-core` (`cd ../antt && cargo build --release -p antt -p antt-core`):

```bash
./verify_and_bench.sh
```

---

## Türkçe Özet (Geliştirici Özeti)

Bu klasör, Anthropic'in açık kaynaklı **Rattle** sistem programlama diliyle birlikte sunduğu **AnTT** kübik kanıt asistanı üzerinde geliştirilmiş ve matematiksel olarak doğrulanmış simetrik şifreleme ile sınır garantili sistem bileşenlerini içerir (`verified_crypto` içinde toplam **71 doğrulanmış bildirim**):

- **`BitVec n` (Bağımlı Tipli Bit Vektörleri):** Anahtar ve veri bloklarının uzunluk uyumu derleme anında tip sistemi tarafından garanti altına alınır; çalışma zamanında (runtime) sınır kontrolü maliyeti oluşturmaz.
- **`stream_roundtrip`:** Herhangi bir `n` bit uzunluğundaki XOR akış şifresinin kayıpsız geri çözüldüğünü kanıtlar.
- **`feistel_cipher_correct`:** DES, Blowfish ve Twofish gibi blok şifrelerin temelini oluşturan çok turlu **Feistel ağının**, içteki `F` tur fonksiyonu tek yönlü (tersinmez) olsa bile her tur sayısı ve her anahtar dizisi için %100 kayıpsız çözüldüğünü matematiksel tümevarımla kanıtlar.
- **`bv_rotr1_rotl1` & `rx_cipher_correct`:** `BitVec n` üzerinde dairesel bit döndürme (1-bit ve `k`-bit sağa/sola rotasyon) işlemlerinin birbirinin tam tersi olduğunu ve çok turlu **Rotate-XOR** şifrelemesinin her anahtar dizisi için kayıpsız ve bijektif olduğunu kanıtlar.
- **`RingCursor` (`Fin (suc cap)` Tabanlı Dairesel Tampon İmleci):** Dairesel tampon (ring buffer) indekslerinin kapasite sınırını (`cap`) asla aşamayacağını derleme zamanında kanıtlar; sınırda sıfıra sarma (`cursor_next_wraps`), güvenli ilerleme (`cursor_next_step`), çok adımlı toplamsal ilerleme (`cursor_advance_add`) ve sıfırlama/doygunluk eşkuvvetlilik (idempotence) teoremlerini içerir.
- **Çift Çekirdek Doğrulaması:** Hem paralel hızlı AnTT çekirdeğinde (**2.249 bildirim soğuk önbellekle 1,75 sn; sıcak önbellekle 0,02 sn**) hem de Aeneas ile doğrulanmış minimal `antt-core` çekirdeğinde **sıfır aksiyom ve sıfır hatayla** `passed` onayı almıştır.
