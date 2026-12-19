# OBS Kayıt Düzeni — Canlı Mühür Demo Videosu

Bu rehber, 15:00 sonrası ham demo görüntüsü çekimi ve ≤90 saniyelik final video (hedef: 85 sn, en fazla 2 çekim) için OBS Studio ayarlarını ve sahne yerleşimini tanımlar.

## 1. Temel OBS Ayarları

| Ayar | Değer | Not |
| :--- | :--- | :--- |
| Temel (Tuval) Çözünürlük | `1920x1080` (16:9) | Jüri ekranında yazıların net okunması için zorunlu |
| Çıkış (Ölçekli) Çözünürlük | `1920x1080` | Küçültme yapma |
| FPS | `30 fps` | Metin/kod akışı net, dosya boyutu makul |
| Kayıt Formatı | `MKV` (kayıt sonrası OBS'den MP4 remux) | Çökme riskine karşı güvenli |
| Video Bit Hızı | `6000–8000 Kbps` (CBR veya CQP 18–20) | 4 haneli blok kodu ve `txHash` bulanıklaşmasın |
| Ses | `48 kHz`, Mono/Stereo, `160 Kbps` | Mikrofonda "Gürültü Bastırma (RNNoise)" + "Kazanç" filtresi açık |

## 2. Tarayıcı & Okunurluk Kuralları

- **Tarayıcı:** Masaüstü Chrome, **gizli pencere** veya yer imi çubuğu/eklentileri gizli temiz profil.
- **Yakınlaştırma (Zoom):** Uygulama pencerelerinde `%125` veya `%150`.
  - `#/clock` üzerindeki `#1234567 · 7F3A` metni 1080p kayıtta en az ~48px yüksekliğinde görünmeli.
  - `#/verify` üzerindeki beklenen kod listesi, makbuz `ms` değeri ve MonadVision linki göz yormadan okunmalı.
- **İmleç:** OBS ekran/pencere yakalamada "İmleci Yakala" açık; ekranda gösterilen alana yavaş ve net hareket et.

## 3. Sahne Planı (3 Sahne + Kısayollar)

OBS Ayarları → Kısayollar bölümünden `F1`, `F2`, `F3` ile sahneler arası kesintisiz geçiş tanımlayın.

### Sahne 1 (`F1`) — Canlı Çekim ve Mühürleme (`#/clock` + `#/record`)
- **Düzen (Bölünmüş veya Fiziksel İkinci Ekran):**
  - **Tercih A (Fiziksel ikinci ekran / telefon):** Masada telefon veya ikinci monitör tam ekran `#/clock` açar; dizüstü kamerası bu ekranı + konuşmacının elini/nesneyi net kadrajlar. OBS, Chrome'daki `#/record` penceresini tam ekran yakalar (kamera önizlemesi içinde `#/clock` kodu okunur).
  - **Tercih B (Tek ekran bölünmüş):** Sol %45 Chrome `#/clock`, sağ %55 Chrome `#/record` (kamera ikinci cihazdaki `#/clock`'u gösterir).
- **Kaynaklar:**
  1. Pencere Yakalama: Chrome (`#/record` — canlı Vercel URL)
  2. (Tercih B ise) Pencere Yakalama: Chrome (`#/clock`)
  3. Ses Girişi Yakalama: Mikrofon
- **Kontrol:** Kayıt başlatmadan önce `#/clock` kodunun ~0.4–1 sn hızında akıp değiştiğini ve kamera önizlemesinde `#<blok> · <KOD>` yazısının okunaklı olduğunu doğrula.

### Sahne 2 (`F2`) — Doğrulama, Negatif Testler ve Hız Kıyaslaması (`#/verify`)
- **Düzen:** Tek tam ekran Chrome penceresi (`#/verify`, zoom `%125`).
- **Gösterilecek akış:**
  1. Yeni mühürlenen videoyu sürükle-bırak (veya hazır geçerli örnek) → **Yeşil onay** + `[startBlock..endBlock]` beklenen kod listesi + videodaki kodla yan yana gözle eşleştirme + **Ethereum (Simülasyon)** kutusu.
  2. 1 sn kırpılmış kopya (veya hazır değiştirilmiş örnek) → **Kırmızı uyarı** (`Mühür bulunamadı / dosya değiştirilmiş`).
  3. Önceden çekilmiş videodaki kodun beklenen listede olmadığını gösterme (**SPEC düzeltme 1b** — alt sınır kanıtı).
  4. 150+ blok geç mühür denemesinde dönen **`WindowExpired`** hatasını gösterme (**SPEC düzeltme 1a** — üst sınır kanıtı).

### Sahne 3 (`F3`) — On-Chain Kanıt (MonadVision & README)
- **Düzen:** Tek tam ekran Chrome penceresi (zoom `%125`), önceden açık iki sekme:
  - Sekme 1: Mühür işleminin **MonadVision** (`https://testnet.monadvision.com/tx/<txHash>`) sayfası (blok numarası, `Sealed` event, `sealer` sponsor relayer adresi).
  - Sekme 2: Doğrulanmış kontrat (`Sourcify full_match`) veya GitHub `README.md` "Jüri İçin Kanıt Tablosu".

## 4. Kayıt Öncesi Güvenlik ve Gizlilik Kontrol Listesi (ZORUNLU)

Kayıt tuşuna basmadan önce her maddeyi işaretle:

- [ ] **Hiçbir `.env` dosyası, terminal çıktısı veya Vercel Environment Variables sekmesi açık değil.**
- [ ] **`SPONSOR_PRIVATE_KEY`, `KP_TOKEN`, GitHub token veya herhangi bir private key ekranda/geçmişte görünmüyor.**
- [ ] Bildirimler kapalı ("Rahatsız Etme" modu açık; Discord/Slack/e-posta/masaüstü bildirimleri susturulmuş).
- [ ] Tarayıcıda kişisel sekmeler, şifre yöneticisi açılır pencereleri ve yer imleri gizli.
- [ ] Sponsor cüzdanın Monad Testnet MON bakiyesi yeterli (en az 5–10 mühür denemesini rahat karşılar).
- [ ] Test amaçlı 10 saniyelik prova kaydı alınıp ses seviyesi ve 4 haneli kodun okunurluğu kontrol edildi.

## 5. Çekim Zaman Çizelgesi (`docs/SPEC.md` ile uyumlu)

- **15:00:** İlk uçtan uca yeşil akışla birlikte ham demo görüntüsü çekimi başlar; aynı anda `web/public/samples/` için 2 hazır örnek dosya (geçerli + 1 sn kırpılmış kopya) kaydedilir.
- **15:45–16:05:** Yalnız kurgu + seslendirme (en fazla 2 çekim; ses ve okunurluk tamamsa 16:05'te dışa aktar ve yükle).
- **16:15:** Gizli sekme jüri testi geçtikten sonra erken teslim.
