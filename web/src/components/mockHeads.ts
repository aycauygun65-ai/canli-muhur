import { blockCode } from "../lib/code";
import type { Head } from "../lib/blocks";

// Ağsız prova (?mock=1): sahte blok başlıkları üretir. Gerçek blok değildir;
// arayüzde "mock" etiketiyle gösterilir. Kod yine tek kaynaktan (blockCode).
const MOCK_BASE = 18_500_000;

export function mockHash(n: number): `0x${string}` {
  let v = (n * 2654435761) >>> 0;
  let hex = "0x";
  for (let i = 0; i < 16; i++) {
    v = (v * 1103515245 + 12345) >>> 0;
    hex += (v >>> 16).toString(16).padStart(4, "0");
  }
  return hex.slice(0, 66) as `0x${string}`;
}

function mockHead(n: number): Head {
  const hash = mockHash(n);
  return { number: BigInt(n), hash, code: blockCode(hash), receivedAt: Date.now() };
}

export function subscribeMockHeads(onHead: (h: Head) => void): () => void {
  let n = MOCK_BASE;
  onHead(mockHead(n));
  const id = setInterval(() => {
    n += 1;
    onHead(mockHead(n));
  }, 1500);
  return () => clearInterval(id);
}
