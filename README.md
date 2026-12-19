# Canlı Mühür

Bir videonun önceden hazırlanmadığını, Monad'ın birkaç saniyelik belirli bir blok aralığında çekildiğini ve sonradan değiştirilmediğini doğrulayan blok saati ve mühür aracı.

- Canlı uygulama: https://canli-muhur-bound-pay.vercel.app
- Kontrat (Monad Testnet, 10143): [0xD6A45886Cdb003002F5C70b21ADd76B59F4B4c8b](https://testnet.monadvision.com/address/0xD6A45886Cdb003002F5C70b21ADd76B59F4B4c8b) · [Sourcify kaydı](https://repo.sourcify.dev/10143/0xD6A45886Cdb003002F5C70b21ADd76B59F4B4c8b)
- Hızlı deneme: [Doğrulama sayfasında](https://canli-muhur-bound-pay.vercel.app/#/verify) kamera açmadan iki hazır örnek butonuyla geçerli mührü ve değiştirilmiş kopyayı deneyebilirsiniz.

## Nasıl çalışır

1. Saat ekranı (`#/clock`) her yeni Monad bloğunun hash değerinden türetilen dört karakterli kodu blok numarasıyla birlikte canlı gösterir.
2. Kayıt ekranı (`#/record`) çekim başındaki blok numarasını alır, bitişte videonun SHA-256 özetini tarayıcıda hesaplayıp zincire mühürler; kontrat en fazla 150 blokluk pencereyi kabul eder.
3. Doğrulama ekranı (`#/verify`) dosyanın özetini zincirde sorgular ve o blok aralığındaki beklenen kodları listeler; videoda görünen kod listede yer alır, dosya değiştiyse kayıt bulunamaz.

## Sınırlar

- Monad Testnet üzerinde çalışır; arayüzdeki Ethereum süre kıyaslaması simülasyondur ve videodaki kod eşleştirmesi gözle yapılır.
- Kullanıcıdan cüzdan istememek için mühür işlemlerini tek bir sponsor cüzdan (`0xb38ea9Cec201f009D200954E5e2fe6CC012dDD66`) gönderir; zincirdeki mühürleyen alanı herkes için bu adrestir.

## Yerelde çalıştır

```bash
cd contracts && forge test
cd ../web && npm install
npm run dev
```

## Ekip

Muhammed Hazar Kasap, Ayça Uygun, Beyza Afşin, Naol Abdisa — Monad Blitz Kayseri v2.
