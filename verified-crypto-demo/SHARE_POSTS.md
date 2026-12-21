# Ready-to-Share Posts / Paylaşım Taslakları

- **Fork Repository:** `https://github.com/abdulaziz-1akraa/rattle`
- **Verified Crypto & Ring-Buffer Suite:** `https://github.com/abdulaziz-1akraa/rattle/tree/main/verified-crypto-demo`
- **AnTT Security Auditor & Package CLI (`antt-kit`):** `https://github.com/abdulaziz-1akraa/rattle/tree/main/tools/antt-kit`
- **VS Code / LSP Extension (`vscode-antt`):** `https://github.com/abdulaziz-1akraa/rattle/tree/main/tools/vscode-antt`

---

## 1. LinkedIn (Türkçe)

Anthropic'in yeni açık kaynaklı sistem programlama dili **Rattle** ve kanıt motoru **AnTT**'yi Linux ortamımda sıfırdan derleyip ekosistemdeki eksik geliştirici araçlarını ve doğrulanmış kriptografi modüllerini açık kaynak olarak geliştirdim.

Birim testleri yalnızca denediğiniz girdilerin çalıştığını gösterir; Rattle ve AnTT ise kodun **tüm olası girdiler için matematiksel olarak hata yapamayacağını** derleme aşamasında kanıtlıyor.

Geliştirdiğim üç ana modül:

1. **Doğrulanmış Kriptografi ve Bellek Güvenliği Kütüphanesi (`verified-crypto-demo` — 71 matematiksel bildirim):**
   - Bağımlı tipli sabit uzunluklu bit vektörleri (`BitVec n`), N-bit XOR akış şifresi, ChaCha20/Salsa20 tarzı çok turlu **Rotate-XOR** şifrelemesi ve DES/Blowfish mimarisindeki **Feistel Blok Şifreleme Ağı** için %100 kayıpsız geri çözülme kanıtları,
   - Derleme anında sınır taşması (buffer overflow) imkânsız halka tampon bellek imleci (`RingCursor`).

2. **Güvenlik Denetçisi ve Paket Aracı (`tools/antt-kit`):**
   - Rattle tehdit modelinde (`THREAT_MODEL.md`) belirtilen bayat önbellek (stale cache), gizli aksiyom ve yanıltıcı sözleşme kalıplarını tarayıp hem hızlı paralel çekirdekte hem de Aeneas ile doğrulanmış minimal `antt-core` çekirdeğinde ikili denetim yapan sıfır bağımlılıklı CLI aracı (`init`, `audit`, `bench`).

3. **VS Code & Dil Sunucusu Eklentisi (`tools/vscode-antt`):**
   - `.antt` dosyaları için sözdizimi renklendirmesi, `antt lsp` entegrasyonu ve anlık kanıt/tip kontrolü sunan hazır editör eklentisi.

Performans ölçümü (Intel Core i7-13620H, WSL2 Linux):
- Toplam **88 modül ve 2.249 matematiksel bildirim** soğuk önbellekle **1,76 saniyede**, sıcak önbellekle **0,029 saniyede (~60 kat hızlanma)** sıfır hatayla doğrulandı ve tüm 68 açık teorem `antt-core` minimal çekirdeğinden **sıfır aksiyomla (`PASS`)** geçti.

Kaynak kodlar ve araçlar:
https://github.com/abdulaziz-1akraa/rattle/tree/main/verified-crypto-demo
https://github.com/abdulaziz-1akraa/rattle/tree/main/tools

#Anthropic #Rattle #FormalVerification #Rust #SystemsProgramming #Cryptography #OpenSource

---

## 2. LinkedIn / Reddit (`r/rust`, `r/ProgrammingLanguages`) / Hacker News (`Show HN`) — English

**Title:** Show HN: Developer tooling (`antt-kit`, VS Code LSP extension) and 71 verified crypto & ring-buffer proofs for Anthropic's new Rattle / AnTT toolchain

After building Anthropic's newly open-sourced **AnTT** cubical proof assistant from source on Linux, I put together three missing ecosystem pieces on top of the repository:

1. **`verified-crypto-demo/` (71 admitted declarations, 0 axioms, 0 holes):**
   - Dependently-typed `BitVec n`, N-bit XOR stream cipher, arbitrary `k`-bit circular rotation inverses, multi-round Rotate-XOR cipher, multi-round **Feistel block cipher** invertibility for arbitrary one-way round functions, and a compile-time bounded `RingCursor` (`Fin (cap + 1)`).
2. **`tools/antt-kit/` (Zero-dependency package scaffolder, benchmark runner & threat-model auditor):**
   - Mitigates the stale-cache, custom-axiom, and uppercase pattern-capture hazards documented in Rattle's `THREAT_MODEL.md` by combining static hazard scanning, isolated `ANTT_CACHE_DIR` runs, and secondary re-verification of every public theorem via `antt-core --kernel proved`.
3. **`tools/vscode-antt/` (VS Code / Cursor extension):**
   - Packages AnTT's TextMate grammar with `antt lsp` stdio support and a zero-dependency CLI diagnostics/hover fallback.

On an i7-13620H (WSL2 Linux), all **88 modules / 2,249 declarations** check in **1.76s cold** and **29ms warm (60.3x speedup)**, with all 68 public symbols passing `antt-core --kernel proved` in **0.28s**.

Repo links:
- Proofs & benchmarks: https://github.com/abdulaziz-1akraa/rattle/tree/main/verified-crypto-demo
- Tooling (`antt-kit` & `vscode-antt`): https://github.com/abdulaziz-1akraa/rattle/tree/main/tools
