# CanliMuhur — Foundry Gas Raporu (Monad EVM `osaka`)

Komut: `cd contracts && forge test --gas-report` (Foundry `1.11.0`, `network = "monad"`, `evm_version = "osaka"`).

## Kontrat Dağıtım Maliyeti

| Kontrat | Deployment Gas | Bytecode Boyutu | Monad Testnet Adresi |
| --- | ---: | ---: | --- |
| `CanliMuhur` | `482,533` | `2,022 B` | `0xD6A45886Cdb003002F5C70b21ADd76B59F4B4c8b` |

- **Canlı Deploy Tx (`10143`):** `0xa0a37afb3e6972d4336246aa5bf6b672902fcf77ba7359bff785de87dfd98d3a` (Blok `89490573`)
- **Sourcify / MonadVision Durumu:** `exact_match` (`perfect`)

## Fonksiyon Gas Ölçümleri (21 Test + 256 Fuzz Run)

| Fonksiyon | Min | Ortalama | Medyan | Maks (Başarılı Cold SSTORE) | Çağrı Sayısı |
| --- | ---: | ---: | ---: | ---: | ---: |
| `seal(bytes32,uint256)` | `21,960` *(revert)* | `59,795` | `51,301` | `99,731` | `530` |
| `getSeal(bytes32)` | `10,245` | `10,366` | `10,245` | `18,245` | `263` |
| `MAX_WINDOW()` | `334` | `334` | `334` | `334` | `2` |

> Not: Monad'da işlem ücreti `gas_limit` üzerinden kesildiği için başarılı bir `seal` işleminin ~`99,731` gas tüketmesi, sponsor relayer'ın `200,000` sabit gas limiti içinde güvenli marjla kalmasını sağlar.
