# Ready-to-Share Posts / Paylaşım Taslakları

Repository Link: `https://github.com/abdulaziz-1akraa/rattle/tree/main/verified-crypto-demo`

---

## 1. LinkedIn (Türkçe)

Anthropic'in yeni açık kaynaklı sistem programlama dili **Rattle** ve kanıt motoru **AnTT**'yi kendi Linux ortamımda sıfırdan derleyip kriptografi üzerinde test ettim.

Birim testleri (unit test) sadece denediğiniz girdilerin çalıştığını gösterir; Rattle ve AnTT ise kodun **tüm olası girdiler için matematiksel olarak hata yapamayacağını** derleme aşamasında kanıtlıyor.

Kendi fork'umda geliştirdiğim `verified-crypto-demo` modülünde şunları uçtan uca doğruladım:
- Bağımlı tiplerle (`BitVec n`) çalışma zamanı sınır kontrolü (bounds-check) gerektirmeyen sabit genişlikli bit vektörleri,
- N-bit simetrik XOR akış şifresi (stream cipher) kayıpsız şifreleme/çözme kanıtı,
- DES, Blowfish ve Twofish'in temelini oluşturan çok turlu **Feistel Blok Şifreleme Ağı**'nın, tek yönlü herhangi bir `F` tur fonksiyonu ve herhangi bir tur sayısı için %100 kayıpsız geri çözüldüğünün matematiksel kanıtı (`feistel_cipher_correct`).

Performans sonuçları oldukça etkileyici:
- Standart kütüphane + şifreleme kanıtları dahil toplam **87 modül ve 2.204 matematiksel bildirim** soğuk önbellekle **1,70 saniyede**, artımlı önbellekle **0,03 saniyede (30 ms)** sıfır hatayla doğrulandı.
- Üretilen kanıt terimleri, Aeneas ile doğrulanmış minimal `antt-core` çekirdeğinden de **sıfır aksiyomla (`passed`)** geçti.

Doğrulanmış kaynak kodları ve tek komutluk benchmark script'ini incelemek isteyenler için açık kaynak repo:
https://github.com/abdulaziz-1akraa/rattle/tree/main/verified-crypto-demo

#Anthropic #Rattle #FormalVerification #Rust #SystemsProgramming #Cryptography #AI

---

## 2. LinkedIn / Reddit / Hacker News (English)

**Title:** Formally verifying a multi-round Feistel block cipher & N-bit stream cipher in Anthropic's new AnTT / Rattle toolchain (2,204 declarations checked in 1.70s cold / 30ms warm)

I compiled Anthropic's newly open-sourced **AnTT** cubical proof assistant (the verification engine behind the **Rattle** systems language) from source on WSL2 Linux and built a self-contained cryptographic verification showcase:

- Dependently-typed `BitVec n` eliminating runtime key/block length checks,
- Full XOR algebra & N-bit stream cipher round-trip proof (`stream_roundtrip`),
- Structural induction proof (`feistel_cipher_correct`) that an arbitrary-round Feistel network recovers any `(L, R)` plaintext block for *any* arbitrary one-way round function `F` and key schedule,
- Dual-checked by both AnTT's parallel fast kernel (**87 modules / 2,204 declarations in 1.70s cold, 0.03s cached**) and `antt-core` (minimal reference kernel: `passed`, `axioms: none`, `native: 0`).

Code & reproducible benchmark script:
https://github.com/abdulaziz-1akraa/rattle/tree/main/verified-crypto-demo

---

## 3. X (Twitter)

Anthropic'in yeni sistem dili Rattle'ın kanıt motoru AnTT'yi Linux'ta sıfırdan derleyip çok turlu Feistel blok şifreleme ve N-bit akış şifresi doğrulaması yazdım.

2.204 matematiksel bildirim soğuk önbellekle 1.70 sn, sıcak önbellekle 30 ms'de sıfır hatayla doğrulandı:
https://github.com/abdulaziz-1akraa/rattle/tree/main/verified-crypto-demo
