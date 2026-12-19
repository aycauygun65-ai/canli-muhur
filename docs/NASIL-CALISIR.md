# Nasıl çalışır

Canlı Mühür, bir videonun önceden hazırlanmadığını, Monad Testnet'in belirli bir blok aralığında çekildiğini ve sonradan değiştirilmediğini üç parçayla doğrular.

## Kontrat (`contracts/src/CanliMuhur.sol`)

- `seal(bytes32 videoHash, uint256 startBlock)` videonun SHA-256 özetini ve başlangıç bloğunu kaydeder; aynı özet iki kez mühürlenemez (`AlreadySealed`), boş özet reddedilir (`EmptyHash`).
- Kayıt penceresi en fazla 150 bloktur (`MAX_WINDOW = 150`); `startBlock` güncel bloktan küçük değilse, fark 150 bloğu aştıysa veya `blockhash(startBlock)` sıfırsa `WindowExpired` döner.
- `getSeal(bytes32 videoHash)` kaydın başlangıç/bitiş bloğunu, `startHash` değerini, zaman damgasını ve mühürleyen adresi döner; kayıt yoksa `endBlock` sıfırdır. Kontratta admin fonksiyonu yoktur.

## Sponsor uç noktası (`api/seal.ts`)

- `POST /api/seal` isteği `{ videoHash, startBlock }` gövdesini alır, işlemi sunucu tarafındaki tek sponsor cüzdanla Monad Testnet'e (chain ID 10143) gönderir ve `{ txHash, endBlock, ms }` döner.
- Özel anahtar yalnız sunucu ortam değişkeninde (`SPONSOR_PRIVATE_KEY`) tutulur; bu nedenle kontrat kaydındaki `sealer` alanı tüm mühürlerde sponsor relayer adresidir (`0xb38ea9Cec201f009D200954E5e2fe6CC012dDD66`).

## Web arayüzü (`web/`)

- `#/clock`: Canlı Monad blok başlıklarını izler ve her blok için `blockhash` değerinin ilk 4 hex karakterini büyük harfle (`#1234567 · 7F3A`) tam ekranda gösterir.
- `#/record`: Kayıt başındaki blok numarasını alır, kayıt bittiğinde tarayıcıda SHA-256 hesaplayıp `/api/seal` üzerinden mühürler ve dosyayı indirir.
- `#/verify`: Bırakılan dosyanın SHA-256 özetini `getSeal` ile sorgular; mühür varsa `[startBlock..endBlock]` aralığındaki her bloğun beklenen 4 karakterli kodunu RPC'den çekip listeler. Videodaki kod bu şeritte gözle eşleştirilir; dosya değiştirildiyse kayıt bulunamaz.
