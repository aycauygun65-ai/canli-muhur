# Canlı Mühür / Blok Saati

Monad Blitz Kayseri v2 (19 Aralık 2026) için etkinlikte yazıldı.

> "Bu video önceden hazırlanmadı, Monad'ın şu birkaç saniyelik blok aralığında çekildi ve sonradan değiştirilmediği doğrulanabilir."

## Jüri İçin Kanıt Tablosu

| Kriter | Kanıt |
| :--- | :--- |
| Etkinlikte yazıldı | İlk commit 19 Aralık 2026; tüm geliştirme geçmişi bu repoda. |
| Monad Testnet deploy & verify | [`0xD6A45886Cdb003002F5C70b21ADd76B59F4B4c8b`](https://testnet.monadvision.com/address/0xD6A45886Cdb003002F5C70b21ADd76B59F4B4c8b) (Chain ID `10143`, deployBlock `#89490573`, [Sourcify `exact_match`](https://repo.sourcify.dev/10143/0xD6A45886Cdb003002F5C70b21ADd76B59F4B4c8b)) |
| Manşet iddia canlı çalışıyor | [https://canli-muhur-bound-pay.vercel.app](https://canli-muhur-bound-pay.vercel.app) (`#/clock`, `#/record`, `#/verify`) |
| Gerçek ölçüm (mühürleme) | [tx `0x3383b30f…f19da45`](https://testnet.monadvision.com/tx/0x3383b30f82bcc7b8241ce7aef97fc64515990aca01c47e9d23bba35b0f19da45) · blok `#89494969–#89494989` · sunucu **`514 ms`** / istemci RTT **`1361 ms`** (`<1.5 sn`) |
| Hata & sınır testleri | 1 sn kırpılmış video → kırmızı (`endBlock == 0`); 155 blok geç mühür → `400 WindowExpired`; tekrar mühür → `409 AlreadySealed`; boş hash → `400 EmptyHash` ([`docs/QA-RAPORU.md`](docs/QA-RAPORU.md)) |
| Sponsor relayer (`sealer`) cüzdanı | [`0xb38ea9Cec201f009D200954E5e2fe6CC012dDD66`](https://testnet.monadvision.com/address/0xb38ea9Cec201f009D200954E5e2fe6CC012dDD66) · faucet ile `1.0 MON` fonlandı ([tx `0x83723ab4…8a0ca0`](https://testnet.monadvision.com/tx/0x83723ab43c4f035f8b3d8ca53acc2f502c62e898150c1dc2af9ff62f958a0ca0), QA sonrası bakiye `0.979600 MON`) |
| Kamerasız 5 sn jüri testi | Gizli sekmede [`#/verify`](https://canli-muhur-bound-pay.vercel.app/#/verify) → 2 hazır örnek butonu: `orijinal.mp4` (`42.3 KB`, yeşil) & `kirpik.mp4` (`16.6 KB`, kırmızı) ([`web/public/samples/README.md`](web/public/samples/README.md)) |
| Demo videosu (≤90 sn) | _Video linki (çekim & kurgu sonrası eklenecek; senaryo: [`docs/VIDEO-SENARYOSU.md`](docs/VIDEO-SENARYOSU.md))_ |

## Ne gerçek, ne simüle?

| Bileşen | Durum | Açıklama |
| :--- | :--- | :--- |
| `CanliMuhur.sol` kontratı | **Gerçek** (Monad Testnet, Chain ID `10143`) | Admin fonksiyonu yoktur. `seal(videoHash, startBlock)` ve `getSeal(videoHash)` gerçek testnet üzerinde çalışır; `MAX_WINDOW = 150` blok sınırını ve `blockhash(startBlock)` doğrulamasını zincirde zorlar. |
| `#/clock` blok akışı | **Gerçek** | Monad Testnet blok başlıklarını canlı izler (`watchHeads`) ve `#<blokNo> · <4 haneli kod>` biçiminde gösterir. Kod tek kaynaktan (`web/src/lib/code.ts`: `blockhash` hex'inin ilk 4 karakteri, büyük harf) üretilir. |
| `#/record` SHA-256 & mühürleme | **Gerçek** | Videonun SHA-256 özeti tarayıcıda (`crypto.subtle.digest`) hesaplanır; `/api/seal` üzerinden Monad Testnet'e gerçek işlem gönderilir ve gerçek makbuz süresi (ms) ile `txHash` döner. |
| `#/verify` doğrulama & kod listesi | **Gerçek** | Zincirdeki `getSeal(videoHash)` kaydını ve `[startBlock..endBlock]` aralığındaki **her bloğun** hash'ini RPC'den çekerek beklenen kod listesini üretir. |
| Sponsor relayer (`sealer`) | **Gerçek (tek relayer)** | Kullanıcıdan cüzdan/gas istenmez; mühürleme işlemini tek bir sponsor relayer cüzdanı ([`0xb38ea9Cec201f009D200954E5e2fe6CC012dDD66`](https://testnet.monadvision.com/address/0xb38ea9Cec201f009D200954E5e2fe6CC012dDD66)) imzalar. Bu nedenle kontrat kaydındaki `sealer` alanı tüm mühürler için **sponsor relayer adresidir**. Özel anahtar yalnız Vercel sunucu ortam değişkenindedir (`SPONSOR_PRIVATE_KEY`), repoda ve istemcide yer almaz. |
| Ethereum karşılaştırma kutusu | **Simülasyon (etiketli)** | `/verify` ekranında Monad blok hızını anlatmak için Ethereum (~12 sn/blok) eşdeğer pencere karşılaştırması **açıkça "Ethereum (Simülasyon)" etiketiyle** gösterilir. |
| `?mock=1` replay modu | **Simülasyon (etiketli)** | Çevrimdışı veya RPC erişimsiz inceleme için isteğe bağlı replay modudur; ekranda açıkça etiketlenir. |
| Kod eşleştirmesi (OCR yok) | **İnsan gözüyle yan yana** | OCR kapsam dışıdır. `/verify`, `[startBlock..endBlock]` aralığındaki beklenen blok numaralarını ve 4 karakterli kodları büyük biçimde listeler; doğrulayan kişi videoda görünen `/clock` kodunu bu listeyle gözle eşleştirir. |

## Kanıt Modeli (Nasıl Doğrulanır?)

Canlı Mühür üç ayrı doğrulamayı birleştirir:

1. **Alt sınır (önceden çekilmedi kanıtı — videodaki `/clock` kodu):**
   Kontrat `startBlock` değerini istemciden alır; tek başına kontrat bir videonun daha önce çekilip çekilmediğini bilemez. Alt sınırı **videonun içinde fiziksel olarak görünen `/clock` ekranındaki 4 karakterli blok kodu** (`#1234567 · 7F3A`) kanıtlar. `/verify` sayfası `[startBlock..endBlock]` aralığındaki her blok için beklenen kodu RPC'den çekip blok numarasıyla listeler. Önceden çekilmiş bir videoda görünen kod bu listede yer almayacağı için reddedilir.
2. **Üst sınır (kayıttan uzun süre sonra mühürlenmedi kanıtı — kontrat):**
   Kontrat, mühürleme anında `startBlock < block.number`, `block.number - startBlock <= 150` (`MAX_WINDOW`) ve `blockhash(startBlock) != 0` şartlarını zorlar. Kayıttan 150+ blok sonra mühürleme denemesi `WindowExpired` hatasıyla zincir üzerinde reddedilir.
3. **Bütünlük (sonradan değiştirildiği ortaya çıkar — SHA-256):**
   Video dosyasının SHA-256 özeti zincire mühürlenir. Dosyada 1 saniyelik kırpma veya tek baytlık değişiklik yapılırsa yeni SHA-256 zincirde bulunmaz ve `/verify` kırmızı uyarı verir.

> Kapsam sınırı: Bu sistem videonun "AI değildir" veya "fiziksel varlık kanıtı" olduğunu iddia etmez ve dosyanın değiştirilmesini teknik olarak engellemez; **sonradan yapılan değişikliğin doğrulama sırasında ortaya çıkmasını** ve videonun belirli Monad blok penceresinde çekildiğinin doğrulanabilmesini sağlar.

## Jüri İçin Hızlı Test (Kamerasız, <5 sn)

1. Canlı uygulamayı gizli sekmede açın ve `#/verify` sayfasına gidin.
2. **Hazır Örnek 1 (Geçerli mühür)** butonuna tıklayın → 5 saniye içinde yeşil doğrulama, blok aralığı (`startBlock..endBlock`), MonadVision linki ve beklenen kod listesi görünür.
3. **Hazır Örnek 2 (Değiştirilmiş kopya)** butonuna tıklayın → kırmızı `"Mühür bulunamadı / dosya değiştirilmiş"` sonucu görünür.

## Belgeler

- Kapsam ve görev planı: [`docs/SPEC.md`](docs/SPEC.md)
- Donmuş arayüz sözleşmesi: [`docs/INTERFACE.md`](docs/INTERFACE.md)
- Uçtan uca QA raporu: [`docs/QA-RAPORU.md`](docs/QA-RAPORU.md)
- Hazır doğrulama örnekleri: [`web/public/samples/README.md`](web/public/samples/README.md)
- OBS kayıt düzeni: [`docs/OBS-DUZENI.md`](docs/OBS-DUZENI.md)
- ≤90 sn demo video senaryosu: [`docs/VIDEO-SENARYOSU.md`](docs/VIDEO-SENARYOSU.md)
- Ajan kuralları: [`AGENTS.md`](AGENTS.md)
