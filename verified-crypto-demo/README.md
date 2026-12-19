# Formally Verified Symmetric Cryptography in AnTT (Rattle Ecosystem)

Hands-on developer showcase proving **compile-time mathematical correctness** for symmetric encryption primitives using **AnTT** — Anthropic's Cartesian cubical proof assistant powering the **Rattle** systems programming language.

Instead of relying solely on unit tests or runtime length assertions, every primitive in [`src/CipherProofs.antt`](src/CipherProofs.antt) carries machine-checked mathematical proofs verified by **both** AnTT's parallel fast kernel and `antt-core` (the minimal Aeneas-verified reference kernel), using **zero axioms** and **zero native extensions**.

---

## What Is Proved (`26` Admitted Declarations, `0` Rejected, `0` Holes)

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

---

## Verification Benchmark Results

Measured on **x86-64 Linux (WSL2 Ubuntu)** — **13th Gen Intel(R) Core(TM) i7-13620H** (16 hardware threads, 15 GiB RAM):

| Verification Stage | Scope Checked | Time | Verdict |
|---|---|---|---|
| **Cold Cache (`antt check`)** | `std` + `verified_crypto` (87 modules, **2,204 declarations**) | **1.70 s** | `0 rejected, 0 holes` |
| **Warm Incremental Cache (`antt check`)** | 87 modules, **2,204 declarations** | **0.03 s** (~56x faster) | `0 rejected, 0 holes` |
| **Minimal Reference Kernel (`antt-core`)** | Transitive closure of `feistel_cipher_correct` (33 kernel items) | **< 0.05 s** | `passed (axioms: none, native: 0)` |

---

## Quick Reproduction

After building `antt` and `antt-core` (`cd ../antt && cargo build --release -p antt -p antt-core`):

```bash
./verify_and_bench.sh
```

---

## Türkçe Özet (Geliştirici Özeti)

Bu klasör, Anthropic'in açık kaynaklı **Rattle** sistem programlama diliyle birlikte sunduğu **AnTT** kübik kanıt asistanı üzerinde geliştirilmiş ve matematiksel olarak doğrulanmış simetrik şifreleme örneklerini içerir:

- **`BitVec n` (Bağımlı Tipli Bit Vektörleri):** Anahtar ve veri bloklarının uzunluk uyumu derleme anında tip sistemi tarafından garanti altına alınır; çalışma zamanında (runtime) sınır kontrolü maliyeti oluşturmaz.
- **`stream_roundtrip`:** Herhangi bir `n` bit uzunluğundaki XOR akış şifresinin kayıpsız geri çözüldüğünü kanıtlar.
- **`feistel_cipher_correct`:** DES, Blowfish ve Twofish gibi blok şifrelerin temelini oluşturan çok turlu **Feistel ağının**, içteki `F` tur fonksiyonu tek yönlü (tersinmez) olsa bile her tur sayısı ve her anahtar dizisi için %100 kayıpsız çözüldüğünü matematiksel tümevarımla kanıtlar.
- **Çift Çekirdek Doğrulaması:** Hem paralel hızlı AnTT çekirdeğinde (**2.204 bildirim soğuk önbellekle 1,70 sn; sıcak önbellekle 0,03 sn**) hem de Aeneas ile doğrulanmış minimal `antt-core` çekirdeğinde **sıfır aksiyom ve sıfır hatayla** `passed` onayı almıştır.
