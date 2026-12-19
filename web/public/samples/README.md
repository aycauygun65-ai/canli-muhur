# Hazır Doğrulama Örnekleri (`web/public/samples/`)

Bu klasör, jüri üyelerinin gizli sekmede ve kamerasız olarak `#/verify` sayfasını 5 saniye içinde test edebilmesi için iki hazır örnek video barındırır:

1. **Geçerli mühürlü örnek** (gerçek Monad Testnet mührüyle — `#/verify` yeşil onay + `[startBlock..endBlock]` beklenen kod listesi)
2. **Değiştirilmiş kopya** (aynı videonun 1 sn kırpılmış hali — `#/verify` kırmızı `"Mühür bulunamadı / dosya değiştirilmiş"` uyarısı)

> Gerçek örnek video dosyaları ilk uçtan uca yeşil mühürden sonra Issue #12 kapsamında üretilip bu klasöre eklenecektir.
