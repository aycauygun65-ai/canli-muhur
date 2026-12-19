# Aktif görevler — Canlı Mühür / Blok Saati

Kaynak plan: `docs/research/canli-muhur-gelen-plan.md`. Bu dosya o planın planlayıcı düzeltmeleriyle bağlayıcı halidir; çelişkide bu dosya geçerli.
Saatler: başlangıç 12:45 · kontrol 14:00 / 15:00 · özellik dondurma 15:45 · erken teslim 16:15 · kapanış 16:30.

## Manşet iddia (videoda ve README'de aynen)

"Bu video önceden hazırlanmadı, Monad'ın şu birkaç saniyelik blok aralığında çekildi ve sonradan değiştirilmediği doğrulanabilir."
Söylenmeyecek: "AI değildir", "değiştirilmesini engeller" (doğrusu: değişiklik ortaya çıkar), "fiziksel varlık kanıtı".

## Planlayıcı düzeltmeleri (gelen plana göre)

1. **Alt sınırı kontrat değil, videodaki kod kanıtlar.** `startBlock`'u istemci gönderir; yalan söyleyen istemci eski bir videoya yakın bir `startBlock` yazabilir. Bu yüzden:
   - `/verify`, penceredeki HER blok için beklenen kodu (`[startBlock..endBlock]` blok hash'lerinden, RPC ile) blok numarasıyla birlikte büyük listeler; videodaki fiziksel `/clock` kodu bu listede olmalı.
   - Videodaki "eski blok numaralı kayıt → kontrat reddi" sahnesi YANLIŞ iddia: kontrat videonun eski olduğunu bilemez. Yerine: (a) kayıttan 150+ blok sonra mühür denemesi → `WindowExpired` (üst sınır kanıtı), (b) önceden çekilmiş videoda görünen kod bu pencerenin listesinde yok → red.
2. `/clock` blok numarasını da gösterir (insan eşleştirmesi için: "#1234567 · 7F3A").
3. Kontrat `blockhash(startBlock)` ve `endBlock = block.number`'ı kendisi kaydeder (gelen plandaki gibi). Ara blokların hash'i zincir geçmişinde kalıcı; kontratta saklanmaz.
4. Sponsor tek cüzdan → `sealer` alanı herkes için aynı adres; README'de "mühürleyen adres sponsor relayer'dır" diye açık yaz.
5. Ham demo görüntüsü 15:00'te (ilk uçtan uca yeşil) Kişi 4 tarafından çekilmeye başlanır; 15:45–16:05 yalnız kurgu + seslendirme.
6. OCR kapsam dışı (14:00 kesintisi zaten öngörüyor). Kod eşleştirmesi insan gözüyle, sayfa yan yana gösterir.

## Kontrat şartnamesi (`contracts/`, admin yok)

- `seal(bytes32 videoHash, uint256 startBlock)`:
  - `videoHash != 0` değilse `EmptyHash`; daha önce mühürlüyse `AlreadySealed`.
  - `startBlock < block.number` ve `block.number - startBlock <= 150` değilse `WindowExpired`.
  - `bh = blockhash(startBlock)`; `bh == 0` ise `WindowExpired`.
  - Kaydet: `startBlock, startHash=bh, endBlock=block.number, sealer=msg.sender, sealedAt=block.timestamp`; `event Sealed(videoHash, startBlock, endBlock, startHash, sealer)`.
- `getSeal(bytes32) view` → kayıt (yoksa `endBlock == 0`).
- Testler (≥15): boş hash, duplicate, pencere sınırı (150 geçer / 151 red), `startBlock == block.number` red, gelecek blok red, event alanları, fuzz pencere, admin fonksiyonu yok.
- `foundry.toml`: `metadata_hash = "none"`, `use_literal_content = true`; deploy adresi `web/src/deployments.json`.
- Kod formatı (kontrat dışı, `web/src/lib/code.ts`, tek kaynak): `kod(N) = blockhash(N)` hex'inin ilk 4 karakteri, büyük harf. `/clock` ve `/verify` aynı fonksiyonu kullanır.

## 4 kişilik görev dağılımı

| Kişi | Alan (yalnız bu klasöre yazar) | 12:45–13:45 | 13:45–14:45 | 14:45–15:45 | Kabul kontrolü |
|---|---|---|---|---|---|
| **1. Kontrat** | `contracts/` | Repo iskeleti + ilk commit (13:00'e public), kontrat + deploy script | ≥15 Foundry testi, testnet deploy, Sourcify `full_match`, `deployments.json` | `web/src/lib/verify.ts`: `getSeal` + `[start..end]` blok hash'lerini RPC'den çekip beklenen kod listesi; gas raporu, `broadcast/` ve `.env` temizliği | `forge test` yeşil; MonadVision'da verified; verify.ts gerçek mühürle doğru liste döner |
| **2. Zincir & Sponsor** | `web/src/lib/` (verify.ts hariç) + `api/seal` | Chain tanımı (10143), `watchBlocks`/newHeads blok akışı, `code.ts`, `/api/seal` tek sponsor cüzdan (anahtar yalnız Vercel env) + global üst sınır | Tarayıcıda SHA-256 (`crypto.subtle.digest`), `writeContractSync` (takılırsa 250 ms polling), ms ölçümü | Hata ayrıştırma (`WindowExpired`/`AlreadySealed`/`EmptyHash` → Türkçe mesaj), sponsor bakiye kontrolü, ayrı RPC | Gerçek mühür <1.5 sn makbuz; üç hata da UI'da doğru metinle görünür |
| **3. Arayüz** | `web/src/components/` + sayfalar | `/clock` tam ekran (blok no + 4 haneli kod + renk), `/record` kamera (MediaRecorder, masaüstü Chrome) | `/verify` sürükle-bırak + 2 hazır örnek butonu + beklenen kod listesi + Ethereum (Simülasyon) kutusu + `MonadStrip` | `?mock=1` replay (etiketli), okunaklı fontlar, Vercel canlı deploy | Gizli sekmede kamerasız: 2 örnek butonu 5 sn içinde yeşil/kırmızı |
| **4. QA, README, Video** | `docs/` + `README.md` + `web/public/samples/` | Faucet → sponsor cüzdan MON, README kanıt tablosu iskeleti, OBS düzeni, video senaryosu (düzeltme 1'e göre) | Uçtan uca QA: gerçek çekim → yeşil; 1 sn kırpılmış kopya → kırmızı; 150+ blok geç mühür → `WindowExpired` | 15:00'ten itibaren ham demo çekimi; 2 hazır örnek dosyayı (`samples/`) Kişi 3'e ver; gerçek tx hash, adres, ms değerlerini README'ye işle | README tepesinde dolu "Jüri İçin Kanıt Tablosu" + "Ne gerçek, ne simüle?"; video ≤90 sn |

Planlama/review (hazarkasap): arayüz sözleşmesini 13:00'te dondurur (fonksiyon adları, event, `deployments.json` biçimi, `code.ts`), 14:00 ve 15:00 kontrollerini yürütür, son diff'i secret/`.env` için okur.

## Kontrol noktaları (gelen plandan, değişmedi)

| Saat | Şart | Olmazsa |
|---|---|---|
| 13:00 | Repo public, ilk commit, arayüz sözleşmesi donmuş | Hemen kodlamaya başla |
| 14:00 | Kontrat deploy + `full_match`; `/clock` canlı akıyor | Ek özellikleri tamamen çıkar |
| 15:00 | `/record → mühür → /verify` gerçek testnet'te yeşil | 2 hazır örneği hemen kaydet ve göm |
| 15:45 | Özellik dondurma; Vercel canlı; README dolu | Yalnız bug fix |
| 16:05 | 90 sn video hazır (en fazla 2 çekim) | Sesi ve okunurluğu tamamsa yükle |
| 16:15 | Gizli sekme jüri testi geçti → erken teslim | 16:30'a bırakma |

## Açık riskler

- Monad'da `blockhash` son 256 blok için çalışıyor mu: Kişi 1 ilk testte doğrular (13:30'a kadar).
- MediaRecorder çıktısı indirildiğinde byte'ı byte aynı olmalı (SHA-256 eşleşmesi): Kişi 2 ilk mühürde doğrular.
- Sponsor anahtarı yalnız Vercel env'de; repoya, ekran görüntüsüne, videoya girmez.
- Public RPC ~20 req/s: `/clock` tek WebSocket aboneliği; `/verify` ≤150 bloğu tek batch'te çeker.
