# Demo Video Senaryosu — Canlı Mühür / Blok Saati (≤90 sn)

**Hedef süre:** `85 saniye` (üst sınır `90 sn`, 5 sn güvenlik payı).  
**Referans:** `docs/SPEC.md` (özellikle Manşet İddia ve Planlayıcı Düzeltmeleri 1–6).

---

## Bağlayıcı Kurallar (Okumadan Çekme)

### Manşet İddia (Videoda Aynen Söylenecek)
> "Bu video önceden hazırlanmadı, Monad'ın şu birkaç saniyelik blok aralığında çekildi ve sonradan değiştirilmediği doğrulanabilir."

### KESİNLİKLE Söylenmeyecekler
- ❌ `"AI değildir"` / `"Yapay zekâ olmadığını kanıtlar"`
- ❌ `"Değiştirilmesini engeller"` → ✅ Doğrusu: **"Sonradan değiştirildiği ortaya çıkar"**
- ❌ `"Fiziksel varlık kanıtı"`
- ❌ **"Eski blok numaralı kayıt gönderildi, kontrat reddetti"** (YANLIŞ iddia — SPEC düzeltme 1: kontrat videonun eski olduğunu bilemez; alt sınırı kontrat değil, videoda görünen `/clock` kodu kanıtlar.)
- ❌ Ekranda `.env`, `SPONSOR_PRIVATE_KEY`, Vercel env paneli, private key veya token görünmeyecek.

---

## Çekim Çekim Senaryo (85 sn)

### 00:00 – 00:12 (12 sn) · Açılış ve Manşet İddia
- **Sahne:** `F1` (`#/clock` tam ekran canlı akarken, ardından `#/record` yan yana).
- **Ekran:** `#1234567 · 7F3A` formatında her blokta saniye altı hızla değişen canlı Monad Testnet blok saati.
- **Seslendirme:**
  > "Bu gördüğünüz canlı bir Monad Testnet blok saati. Canlı Mühür ile şunu kanıtlıyoruz: **Bu video önceden hazırlanmadı, Monad'ın şu birkaç saniyelik blok aralığında çekildi ve sonradan değiştirilmediği doğrulanabilir.**"

### 00:12 – 00:34 (22 sn) · Canlı Çekim + 1.5 sn Altında On-Chain Mühürleme
- **Sahne:** `F1` (`#/record` aktif, kameranın kadrajında ikinci cihazdaki `#/clock` kodu net okunuyor).
- **Eylem:**
  1. "Kaydı Başlat"a tıkla (`startBlock` o anki blok numarasından alınır).
  2. 4–5 saniye çekim yap; kadrajdaki `/clock` ekranında en az 2–3 farklı 4 karakterli kodun aktığını göster (ör. `#1234567 · 7F3A` → `#1234570 · B9C2`).
  3. "Durdur ve Mühürle"ye tıkla.
  4. Tarayıcı videonun SHA-256 özetini hesaplar, `/api/seal` sponsor relayer üzerinden Monad Testnet'e gönderir; **<1.5 sn** içinde makbuz (`ms`, `startBlock..endBlock`, MonadVision `txHash`) görünür ve video indirilir.
- **Seslendirme:**
  > "Kayıt başlarken güncel blok numarasını alıyoruz; kadrajda canlı blok kodları akıyor. Durdurduğumuzda tarayıcı videonun SHA-256 özetini alıyor ve kullanıcıdan cüzdan ya da gas istemeden tek sponsor relayer üzerinden Monad Testnet'e mühürlüyor. Bir buçuk saniyenin altında makbuz hazır ve işlem zincirde."

### 00:34 – 00:52 (18 sn) · Yeşil Doğrulama + Alt Sınır Kanıtı (SPEC Düzeltme 1b)
- **Sahne:** `F2` (`#/verify`).
- **Eylem:**
  1. İndirilen videoyu `#/verify`'a bırak → **Yeşil onay**, blok aralığı (`startBlock..endBlock`) ve RPC'den çekilen **beklenen kod listesi** büyük biçimde görünür.
  2. Videodaki `/clock` kodu ile listedeki blok numarası/kodu yan yana imleçle işaretlenir (OCR yok, insan gözüyle doğrulama).
  3. **Alt sınır reddi (önceden çekilmiş video):** Önceden çekilmiş bir videonun karesindeki farklı kodun, bu `[startBlock..endBlock]` beklenen kod listesinde **yer almadığı** vurgulanır.
- **Seslendirme:**
  > "Doğrulama sayfasına videoyu bıraktığımızda, kontratta kayıtlı penceredeki her bloğun beklenen 4 haneli kodu doğrudan RPC'den çekilip yan yana listeleniyor. Videoda gördüğümüz kod bu listede. Önceden çekilmiş bir videoyu yeni bir pencereyle mühürlemeye kalkarsanız, videodaki kod bu listede olmayacağı için alt sınırda yakalanır."

### 00:52 – 01:08 (16 sn) · Bütünlük Reddi + Üst Sınır `WindowExpired` (SPEC Düzeltme 1a)
- **Sahne:** `F2` (`#/verify` ve kısa `WindowExpired` kanıtı).
- **Eylem:**
  1. Aynı videonun **1 saniye kırpılmış kopyasını** (veya Hazır Örnek 2 butonunu) `#/verify`'a ver → **Kırmızı sonuç**: `"Mühür bulunamadı / dosya değiştirilmiş"`.
  2. Kayıttan **150+ blok sonra** yapılan mühür denemesinde kontratın döndüğü **`WindowExpired`** hatasını göster (ekranda Türkçe hata mesajı).
- **Seslendirme:**
  > "Videodan tek bir saniye bile kırpıldığında SHA-256 değişir ve sonradan değiştirildiği anında ortaya çıkar. Kayıttan 150 bloktan daha geç mühürlemeye çalışıldığında ise akıllı kontrat `WindowExpired` hatasıyla işlemi reddederek üst sınırı zincir üzerinde garanti eder."

### 01:08 – 01:25 (17 sn) · Monad Hızı, Şeffaflık ve Kapanış
- **Sahne:** `F2` (Ethereum Simülasyon kutusu) → `F3` (MonadVision tx + verified kontrat + 2 hazır örnek butonu vurgusu).
- **Eylem:**
  1. `/verify` üzerindeki **Ethereum (Simülasyon)** karşılaştırma kutusunu kısa göster (etiketin "Simülasyon" olduğunu açıkça söyle).
  2. `F3`'e geç: MonadVision'da gerçek mühür işlemini, `sealer` adresinin sponsor relayer olduğunu ve Sourcify `full_match` doğrulanmış kontratı göster.
  3. Gizli sekmede kamerasız test için 2 hazır örnek butonunu hatırlat.
- **Seslendirme:**
  > "Bu deneyimi mümkün kılan Monad'ın saniye altı blok ritmi; simülasyon kutusunda gördüğünüz gibi Ethereum blok süreleriyle aynı akıcılık oluşmuyor. İşlemlerimiz Monad Testnet'te gerçek ve doğrulanmış kontratta; `sealer` alanı tek sponsor relayer adresimizdir. Jürimiz kamerasız, gizli sekmede iki hazır örnek butonuyla 5 saniyede yeşil ve kırmızı sonucu deneyebilir. Teşekkürler."

---

## Çekim Sonrası Hızlı Doğrulama (Edit/Export Kontrolü)

- [ ] Toplam süre **≤ 90 sn** (hedef ~85 sn).
- [ ] Manşet iddia tam ve doğru söylendi; yasaklı ifadelerden hiçbiri yok.
- [ ] Alt sınır (`/clock` kodu vs. beklenen kod listesi) ve üst sınır (`150+ blok → WindowExpired`) **SPEC düzeltme 1'e** tam uygun anlatıldı.
- [ ] "Ethereum (Simülasyon)" ve sponsor relayer (`sealer`) şeffaf biçimde belirtildi.
- [ ] 1080p'de `#<blok> · <KOD>`, beklenen kod listesi ve MonadVision `txHash` rahat okunuyor.
- [ ] Ekranda hiçbir gizli anahtar, `.env` veya token görünmüyor.
