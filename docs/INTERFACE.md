# Arayüz sözleşmesi (DONMUŞ — 13:10)

Değişiklik yalnız planlayıcı onayıyla (KernelPanic yorumu → kp-dispatch → planlayıcı). Herkes yalnız kendi dosyasını yazar; başkasının dosyasına ihtiyaç varsa bu imzalara göre çağırır.

## Yığın
- `web/`: Vite + React + TypeScript, tek zincir kütüphanesi **viem** (≥2.40). Paket yöneticisi npm. Rotalar hash tabanlı: `#/clock`, `#/record`, `#/verify`; `?mock=1` replay modu.
- `api/seal.ts`: Vercel serverless fonksiyonu (repo kökünde `api/`).
- `contracts/`: Foundry.
- **web iskeleti sahibi: K3** (`web/package.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, router, boş sayfa bileşenleri). İlk PR hedefi 13:25; K2 ve K1 kendi `src/lib/` dosyalarını bu iskeletin üstüne ekler (iskelet merge olmadan önce kendi dallarında yalnız kendi dosyalarını yazabilirler).

## Kontrat (K1) — `contracts/src/CanliMuhur.sol`
```solidity
struct Seal { uint64 startBlock; uint64 endBlock; uint64 sealedAt; address sealer; bytes32 startHash; }
error EmptyHash(); error AlreadySealed(); error WindowExpired();
event Sealed(bytes32 indexed videoHash, uint256 startBlock, uint256 endBlock, bytes32 startHash, address sealer);
uint256 public constant MAX_WINDOW = 150;
function seal(bytes32 videoHash, uint256 startBlock) external;
function getSeal(bytes32 videoHash) external view returns (Seal memory); // yoksa endBlock == 0
```
- Deploy çıktısı: `web/src/deployments.json` → `{"chainId":10143,"CanliMuhur":{"address":"0x…","deployBlock":123}}`
- ABI: `web/src/abi/CanliMuhur.json` (forge `out/` içinden yalnız `abi` dizisi).

## web/src/lib (K2, `verify.ts` hariç)
```ts
// chain.ts
export const monadTestnet: Chain;            // viem defineChain, id 10143
export const publicClient: PublicClient;     // http + webSocket, testnet-rpc.monad.xyz

// code.ts — /clock ve /verify'ın TEK kaynağı
export function blockCode(hash: `0x${string}`): string; // hash.slice(2, 6).toUpperCase()

// blocks.ts
export type Head = { number: bigint; hash: `0x${string}`; code: string; receivedAt: number };
export function watchHeads(onHead: (h: Head) => void): () => void; // dönüş: unsubscribe

// hash.ts
export function sha256File(file: Blob): Promise<`0x${string}`>;   // crypto.subtle.digest

// seal.ts
export type SealErrorCode = 'WindowExpired' | 'AlreadySealed' | 'EmptyHash' | 'Network';
export class SealError extends Error { code: SealErrorCode }
export function sealVideo(videoHash: `0x${string}`, startBlock: bigint):
  Promise<{ txHash: `0x${string}`; startBlock: bigint; endBlock: bigint; ms: number }>;
```

## api/seal.ts (K2)
- `POST /api/seal` gövde `{"videoHash":"0x…","startBlock":"123"}`
- 200 → `{"txHash":"0x…","endBlock":"130","ms":512}` · 4xx → `{"error":"WindowExpired|AlreadySealed|EmptyHash","message":"…"}` · 5xx → `{"error":"Network"}`
- Env: `SPONSOR_PRIVATE_KEY`, `SEAL_RPC_URL` (yalnız Vercel env; Hazar girer).

## web/src/lib/verify.ts (K1)
```ts
export type Expected = { number: bigint; code: string };
export function verifySeal(videoHash: `0x${string}`): Promise<null | {
  startBlock: bigint; endBlock: bigint; startHash: `0x${string}`; sealer: `0x${string}`;
  expected: Expected[];   // [startBlock..endBlock] her blok, blockCode() ile
}>;
```

## Sayfalar (K3)
- `#/clock`: `watchHeads` → tam ekran `#<number> · <code>`.
- `#/record`: kayıt başında son `Head.number` = startBlock; bitişte `sha256File` → `sealVideo` → makbuz (ms, blok aralığı, MonadVision linki `https://testnet.monadvision.com/tx/<txHash>`), dosyayı indir.
- `#/verify`: dosya → `sha256File` → `verifySeal` → yeşil (aralık + `expected` listesi) / kırmızı ("Mühür bulunamadı / dosya değiştirilmiş"). 2 örnek: `web/public/samples/` (K4 sağlar).
