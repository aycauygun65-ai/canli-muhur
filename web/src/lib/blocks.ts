import { publicClient } from "./chain";
import { blockCode } from "./code";

export type Head = {
  number: bigint;
  hash: `0x${string}`;
  code: string;
  receivedAt: number;
};

const WS_STALL_FALLBACK_MS = 2_500;
const HTTP_POLL_INTERVAL_MS = 500;

/**
 * Monad Testnet blok başlıklarını tek WebSocket aboneliği (newHeads) üzerinden izler;
 * WebSocket hata verirse veya takılırsa otomatik olarak HTTP polling'e düşer.
 * Dönüş değeri aboneliği kapatan unsubscribe fonksiyonudur.
 */
export function watchHeads(onHead: (h: Head) => void): () => void {
  let stopped = false;
  let lastNumber: bigint | null = null;
  let receivedFromStream = false;
  let pollingActive = false;
  let activeUnwatch: (() => void) | null = null;
  let stallTimer: ReturnType<typeof setTimeout> | null = null;

  const emit = (number: bigint | null, hash: `0x${string}` | null) => {
    if (stopped || number === null || hash === null) return;
    if (lastNumber !== null && number <= lastNumber) return;
    lastNumber = number;
    onHead({
      number,
      hash,
      code: blockCode(hash),
      receivedAt: Date.now(),
    });
  };

  const clearStallTimer = () => {
    if (stallTimer !== null) {
      clearTimeout(stallTimer);
      stallTimer = null;
    }
  };

  const startPollingFallback = () => {
    if (stopped || pollingActive) return;
    pollingActive = true;
    clearStallTimer();
    activeUnwatch?.();
    activeUnwatch = publicClient.watchBlocks({
      poll: true,
      pollingInterval: HTTP_POLL_INTERVAL_MS,
      includeTransactions: false,
      onBlock: (block) => {
        emit(block.number, block.hash);
      },
      onError: () => {
        // Geçici ağ hatalarında sonraki polling döngüsünü bekle
      },
    });
  };

  // İlk bloğu beklemeden hemen getir
  void publicClient
    .getBlock({ blockTag: "latest" })
    .then((block) => emit(block.number, block.hash))
    .catch(() => {
      // İlk istek başarısız olursa akış devralır
    });

  // Önce tek WebSocket newHeads aboneliği dene
  activeUnwatch = publicClient.watchBlocks({
    includeTransactions: false,
    onBlock: (block) => {
      receivedFromStream = true;
      clearStallTimer();
      emit(block.number, block.hash);
    },
    onError: () => {
      startPollingFallback();
    },
  });

  stallTimer = setTimeout(() => {
    if (!receivedFromStream) {
      startPollingFallback();
    }
  }, WS_STALL_FALLBACK_MS);

  return () => {
    stopped = true;
    clearStallTimer();
    activeUnwatch?.();
    activeUnwatch = null;
  };
}
