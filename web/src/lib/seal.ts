export type SealErrorCode = "WindowExpired" | "AlreadySealed" | "EmptyHash" | "Network";

const DEFAULT_MESSAGES: Record<SealErrorCode, string> = {
  WindowExpired: "Kayıt penceresi doldu (150 blok sınırı aşıldı veya başlangıç bloğu geçersiz).",
  AlreadySealed: "Bu video özeti daha önce zincire mühürlenmiş.",
  EmptyHash: "Geçersiz video özeti (boş hash mühürlenemez).",
  Network: "Ağ veya sponsor servisi hatası; lütfen tekrar deneyin.",
};

const VALID_ERROR_CODES = new Set<SealErrorCode>([
  "WindowExpired",
  "AlreadySealed",
  "EmptyHash",
  "Network",
]);

const BYTES32_RE = /^0x[0-9a-fA-F]{64}$/;
const ZERO_HASH = "0x0000000000000000000000000000000000000000000000000000000000000000";
const CLIENT_SEAL_TIMEOUT_MS = 12_000;

export class SealError extends Error {
  readonly code: SealErrorCode;

  constructor(code: SealErrorCode, message?: string) {
    super(message || DEFAULT_MESSAGES[code]);
    this.name = "SealError";
    this.code = code;
  }
}

type SealApiSuccess = {
  txHash: `0x${string}`;
  endBlock: string;
  ms: number;
};

type SealApiError = {
  error?: string;
  message?: string;
};

function toSealErrorCode(raw?: string): SealErrorCode {
  if (raw && VALID_ERROR_CODES.has(raw as SealErrorCode)) {
    return raw as SealErrorCode;
  }
  return "Network";
}

/**
 * Video SHA-256 özetini ve başlangıç bloğunu sponsor relayer (/api/seal) üzerinden mühürler.
 */
export async function sealVideo(
  videoHash: `0x${string}`,
  startBlock: bigint,
): Promise<{ txHash: `0x${string}`; startBlock: bigint; endBlock: bigint; ms: number }> {
  if (!BYTES32_RE.test(videoHash) || videoHash.toLowerCase() === ZERO_HASH) {
    throw new SealError("EmptyHash");
  }
  if (startBlock < 0n) {
    throw new SealError("WindowExpired");
  }

  const startedAt = performance.now();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), CLIENT_SEAL_TIMEOUT_MS);
  let response: Response;

  try {
    response = await fetch("/api/seal", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        videoHash,
        startBlock: startBlock.toString(),
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new SealError("Network", "Sponsor servisi zaman aşımına uğradı; lütfen tekrar deneyin.");
    }
    throw new SealError("Network", "Sponsor servisine ulaşılamadı.");
  } finally {
    clearTimeout(timeoutId);
  }

  let payload: SealApiSuccess | SealApiError;
  try {
    payload = (await response.json()) as SealApiSuccess | SealApiError;
  } catch {
    throw new SealError("Network", `Sunucudan geçersiz yanıt alındı (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    const errPayload = payload as SealApiError;
    const code = toSealErrorCode(errPayload.error);
    const message =
      typeof errPayload.message === "string" && errPayload.message.trim().length > 0
        ? errPayload.message.trim()
        : DEFAULT_MESSAGES[code];
    throw new SealError(code, message);
  }

  const okPayload = payload as SealApiSuccess;
  if (!okPayload.txHash || !okPayload.endBlock) {
    throw new SealError("Network", "Sunucu yanıtında işlem makbuzu eksik.");
  }

  const elapsedMs = Math.round(performance.now() - startedAt);
  return {
    txHash: okPayload.txHash,
    startBlock,
    endBlock: BigInt(okPayload.endBlock),
    ms: typeof okPayload.ms === "number" ? okPayload.ms : elapsedMs,
  };
}
