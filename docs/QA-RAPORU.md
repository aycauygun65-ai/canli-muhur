# Uçtan Uca QA Raporu — Canlı Mühür (Issue #11)

**Tarih:** 19 Aralık 2026 (`11:19:49 UTC` / `14:19:49 TRT`)  
**Canlı Prod URL:** `https://canli-muhur-bound-pay.vercel.app`  
**Ağ:** Monad Testnet (Chain ID `10143`)  
**Kontrat (`CanliMuhur.sol`):** [`0xD6A45886Cdb003002F5C70b21ADd76B59F4B4c8b`](https://testnet.monadvision.com/address/0xD6A45886Cdb003002F5C70b21ADd76B59F4B4c8b) (deployBlock `#89490573`, Sourcify `full_match`)  
**Sponsor Relayer (`sealer`):** [`0xb38ea9Cec201f009D200954E5e2fe6CC012dDD66`](https://testnet.monadvision.com/address/0xb38ea9Cec201f009D200954E5e2fe6CC012dDD66)

---

## Özet Sonuç Tablosu

| # | Senaryo | Beklenen | Gerçek Sonuç | Durum |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Canlı blok yakalama + gerçek MP4 mühürleme (`POST /api/seal`) | HTTP `200`, makbuz `<1.5 sn`, geçerli `txHash` | HTTP `200`, sunucu **`514 ms`** / istemci RTT **`1361 ms`**, `txHash` `0x3383b30f…f19da45`, pencere `#89494969–#89494989` | **GEÇTİ** |
| 2 | Zincir doğrulaması (`getSeal` + `[startBlock..endBlock]` beklenen kod şeridi) | Yeşil; videodaki canlı `/clock` kodları listede; `sealer` = sponsor | `endBlock = 89494989`, `21` beklenen kod çekildi; videodaki 4 canlı kodun **tamamı** (`27C7`, `D42A`, `24A0`, `7636`) listede eşleşti; `sealer` = sponsor relayer | **GEÇTİ** |
| 3 | 1 sn kırpılmış kopya (`kirpik.mp4` → SHA-256 + `getSeal`) | Farklı SHA-256, `endBlock == 0` → Kırmızı | Farklı SHA-256 (`0x08670112…aa91c9`), `getSeal.endBlock = 0` → `"Kayıt yok ya da dosya değiştirilmiş"` | **GEÇTİ** |
| 4 | 150+ blok geç mühür (`startBlock = latest - 155`) | HTTP `4xx`, `error: "WindowExpired"` | HTTP `400`, `{"error":"WindowExpired","message":"Kayıt penceresi doldu (150 blok sınırı aşıldı veya başlangıç bloğu geçersiz)."}` | **GEÇTİ** |
| 5 | Tekrar mühür denemesi (aynı `orijinal.mp4` hash'i) | HTTP `409`, `error: "AlreadySealed"` | HTTP `409`, `{"error":"AlreadySealed","message":"Bu video özeti daha önce zincire mühürlenmiş."}` | **GEÇTİ** |
| 6 | Boş hash denemesi (`0x000…000`) | HTTP `400`, `error: "EmptyHash"` | HTTP `400`, `{"error":"EmptyHash","message":"Geçersiz video özeti (boş hash mühürlenemez)."}` | **GEÇTİ** |
| 7 | Protokol kontrolü (`GET /api/seal`) | HTTP `405` | HTTP `405` | **GEÇTİ** |
| 8 | Sponsor bakiye kontrolü (QA sonrası `eth_getBalance`) | Pozitif MON bakiyesi | **`0.979600 MON`** (`979600000000000000` wei) | **GEÇTİ** |

---

## 1. Gerçek Mühürleme & Yeşil Doğrulama Kanıtı

- **Dosya:** `web/public/samples/orijinal.mp4` (`43,344` bayt ≈ `42.3 KB`, 4 sn, H.264/yuv420p)
- **SHA-256:** `0xd4b84871a8b49e4e129d5647d6cc23b19fbaf073bdc8769d87d4827237dfe0cf`
- **Mühür İşlemi (`POST https://canli-muhur-bound-pay.vercel.app/api/seal`):**
  - **TxHash:** [`0x3383b30f82bcc7b8241ce7aef97fc64515990aca01c47e9d23bba35b0f19da45`](https://testnet.monadvision.com/tx/0x3383b30f82bcc7b8241ce7aef97fc64515990aca01c47e9d23bba35b0f19da45)
  - **Blok Aralığı:** `#89494969` – `#89494989` (`20` blok fark, `21` beklenen kod)
  - **Makbuz Süresi:** `514 ms` (sunucu `api/seal`) · `1361 ms` (uçtan uca istemci RTT)
  - **`startHash`:** `0x27c7a72e902f665ca2de0c3f1431e5ec63b42d11a0c1679ab3b1b8a2ec1b45a7`
  - **`sealer`:** `0xb38ea9Cec201f009D200954E5e2fe6CC012dDD66` (sponsor relayer)
- **Videoda görünen canlı blok kodları ve RPC doğrulaması:**
  - `#89494969 · 27C7` — pencere şeridinde doğrulandı ✓
  - `#89494973 · D42A` — pencere şeridinde doğrulandı ✓
  - `#89494977 · 24A0` — pencere şeridinde doğrulandı ✓
  - `#89494984 · 7636` — pencere şeridinde doğrulandı ✓

## 2. 1 Saniye Kırpılmış Kopya (Kırmızı Doğrulama Kanıtı)

- **Üretim komutu:** `ffmpeg -y -ss 1 -i web/public/samples/orijinal.mp4 -c:v libx264 -preset fast -pix_fmt yuv420p -movflags +faststart web/public/samples/kirpik.mp4`
- **Dosya:** `web/public/samples/kirpik.mp4` (`17,044` bayt ≈ `16.6 KB`, 3 sn)
- **SHA-256:** `0x0867011229456ef8da06449c46511bfca123283800383c9a9267ca30b4aa91c9`
- **Sonuç:** Orijinal özetten farklı; `getSeal` → `endBlock == 0` → `/verify` kırmızı sonuç döner (`"Kayıt yok ya da dosya değiştirilmiş"`).

## 3. 150+ Blok Geç Mühür (`WindowExpired` Kanıtı)

- **Test anındaki güncel blok:** `#89495013`
- **Gönderilen `startBlock`:** `#89494858` (`delta = 155 blok > MAX_WINDOW = 150`)
- **Canlı `/api/seal` yanıtı:** `HTTP 400` · `{"error":"WindowExpired","message":"Kayıt penceresi doldu (150 blok sınırı aşıldı veya başlangıç bloğu geçersiz)."}`

## 4. Operasyonel Gözlem (RPC Rate Limit)

- Etkinlik ortak WiFi IP'sinden `https://testnet-rpc.monad.xyz` zaman zaman `HTTP 429 Rate limit exceeded` döndürmektedir.
- `https://rpc-testnet.monadinfra.com` (fallback olarak tanımlı) ve `https://monad-testnet.drpc.org` tekil isteklerde `HTTP 200` ile kararlı çalışmaktadır. Canlı `/api/seal` birincil RPC olarak `rpc-testnet.monadinfra.com` kullandığından sunucu tarafı `514 ms` ile etkilenmemiştir.
