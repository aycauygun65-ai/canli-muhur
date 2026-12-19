# Hazır Doğrulama Örnekleri (`web/public/samples/`)

Bu klasör, jüri üyelerinin gizli sekmede ve kamerasız olarak `#/verify` sayfasını **gerçek Monad Testnet modunda** 5 saniye içinde test edebilmesi için iki küçük (`<50 KB`) MP4 örnek video barındırır. `VerifyPage.tsx` bu iki dosyayı doğrudan `samples/orijinal.mp4` ve `samples/kirpik.mp4` adlarıyla okur.

| Dosya | Boyut | SHA-256 | Zincir Durumu | `#/verify` Sonucu |
| :--- | :--- | :--- | :--- | :--- |
| `orijinal.mp4` | `43,344` bayt (`42.3 KB`) | `0xd4b84871a8b49e4e129d5647d6cc23b19fbaf073bdc8769d87d4827237dfe0cf` | Mühürlü (`#89494969–#89494989`) | **Yeşil onay** + 21 blokluk beklenen kod şeridi |
| `kirpik.mp4` | `17,044` bayt (`16.6 KB`) | `0x0867011229456ef8da06449c46511bfca123283800383c9a9267ca30b4aa91c9` | Mühürsüz (`endBlock == 0`, 1 sn kırpılmış kopya) | **Kırmızı uyarı** (`Kayıt yok ya da dosya değiştirilmiş`) |

## Gerçek Mühür Kanıtı (`orijinal.mp4`)

- **Ağ:** Monad Testnet (Chain ID `10143`)
- **Kontrat:** [`0xD6A45886Cdb003002F5C70b21ADd76B59F4B4c8b`](https://testnet.monadvision.com/address/0xD6A45886Cdb003002F5C70b21ADd76B59F4B4c8b)
- **Mühür İşlemi (`txHash`):** [`0x3383b30f82bcc7b8241ce7aef97fc64515990aca01c47e9d23bba35b0f19da45`](https://testnet.monadvision.com/tx/0x3383b30f82bcc7b8241ce7aef97fc64515990aca01c47e9d23bba35b0f19da45)
- **Blok Penceresi:** `#89494969` – `#89494989` (`startHash: 0x27c7a72e902f665ca2de0c3f1431e5ec63b42d11a0c1679ab3b1b8a2ec1b45a7`)
- **Mühürleyen (`sealer`, sponsor relayer):** [`0xb38ea9Cec201f009D200954E5e2fe6CC012dDD66`](https://testnet.monadvision.com/address/0xb38ea9Cec201f009D200954E5e2fe6CC012dDD66)
- **Makbuz Gecikmesi:** `514 ms` (sunucu `/api/seal`) · `1361 ms` (istemci RTT)

### `orijinal.mp4` İçinde Görünen Canlı Blok Kodları (Gözle Eşleştirme)

Video karesinde sırasıyla aşağıdaki canlı Monad Testnet blok kodları görünür ve tamamı `#/verify` beklenen kod şeridinde (`#89494969–#89494989`) yer alır:

- `#89494969 · 27C7`
- `#89494973 · D42A`
- `#89494977 · 24A0`
- `#89494984 · 7636`

### `kirpik.mp4` Nasıl Üretildi?

`orijinal.mp4` dosyasından 1 saniye kırpılarak üretildi (`ffmpeg -ss 1 -i orijinal.mp4 ... kirpik.mp4`). Tek bir değişiklik bile SHA-256 özetini tamamen değiştirdiği için `#/verify` bu dosyayı kırmızı uyarıyla reddeder.
