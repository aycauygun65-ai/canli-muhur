import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BaseError,
  ContractFunctionRevertedError,
  MethodNotFoundRpcError,
  MethodNotSupportedRpcError,
  TimeoutError,
  WaitForTransactionReceiptTimeoutError,
  createPublicClient,
  defineChain,
  encodeFunctionData,
  fallback,
  http,
  keccak256,
  parseAbi,
  type Address,
  type Hex,
  type TransactionReceipt,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";

type ApiRequest = {
  method?: string;
  body?: unknown;
};

type ApiResponse = {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
  setHeader?: (name: string, value: string) => void;
};

type SealErrorCode = "WindowExpired" | "AlreadySealed" | "EmptyHash" | "Network";

const MONAD_CHAIN_ID = 10143;
const DEFAULT_SEAL_RPC = "https://rpc-testnet.monadinfra.com";
const FALLBACK_SEAL_RPCS = [
  "https://monad-testnet.drpc.org",
  "https://testnet-rpc.monad.xyz",
] as const;

// AGENTS.md: Monad'da estimateGas yerine sabit gas limiti kullanılır.
const SEAL_GAS_LIMIT = 200_000n;
// Gerçek Monad Testnet mühür maliyeti ~0.0204 MON (QA ölçümü); dinamik gas maliyeti ile birlikte kontrol edilir.
const MIN_SPONSOR_BALANCE_WEI = 25_000_000_000_000_000n; // 0.025 MON
const LOW_SPONSOR_BALANCE_WARN_WEI = 100_000_000_000_000_000n; // 0.1 MON
// Toplam en kötü durum süresi Vercel varsayılan 10 sn maxDuration sınırının altında tutulur.
const HTTP_RPC_TIMEOUT_MS = 4_000;
const SYNC_TIMEOUT_MS = 3_000;
const RECEIPT_POLL_INTERVAL_MS = 250;
const RECEIPT_TIMEOUT_MS = 5_000;

// Solidity custom error 4-byte seçicileri (RPC revert adını çözemezse ham hex eşleştirmesi için)
const SELECTOR_EMPTY_HASH = "0x70df377c";
const SELECTOR_ALREADY_SEALED = "0x423311c0";
const SELECTOR_WINDOW_EXPIRED = "0x7bbfb6fe";

const BYTES32_RE = /^0x[0-9a-fA-F]{64}$/;
const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const PRIVATE_KEY_RE = /^0x[0-9a-fA-F]{64}$/;
const ZERO_HASH = "0x0000000000000000000000000000000000000000000000000000000000000000";

const ERROR_MESSAGES: Record<SealErrorCode, string> = {
  WindowExpired: "Kayıt penceresi doldu (150 blok sınırı aşıldı veya başlangıç bloğu geçersiz).",
  AlreadySealed: "Bu video özeti daha önce zincire mühürlenmiş.",
  EmptyHash: "Geçersiz video özeti (boş hash mühürlenemez).",
  Network: "Ağ veya sponsor servisi hatası; lütfen tekrar deneyin.",
};

// docs/INTERFACE.md donmuş kontrat arayüzü
const CANLI_MUHUR_ABI = parseAbi([
  "struct Seal { uint64 startBlock; uint64 endBlock; uint64 sealedAt; address sealer; bytes32 startHash; }",
  "error EmptyHash()",
  "error AlreadySealed()",
  "error WindowExpired()",
  "event Sealed(bytes32 indexed videoHash, uint256 startBlock, uint256 endBlock, bytes32 startHash, address sealer)",
  "function MAX_WINDOW() view returns (uint256)",
  "function seal(bytes32 videoHash, uint256 startBlock) external",
  "function getSeal(bytes32 videoHash) view returns (Seal)",
]);

const monadTestnet = defineChain({
  id: MONAD_CHAIN_ID,
  name: "Monad Testnet",
  nativeCurrency: { name: "Monad", symbol: "MON", decimals: 18 },
  rpcUrls: {
    default: {
      http: [DEFAULT_SEAL_RPC, ...FALLBACK_SEAL_RPCS],
    },
  },
  blockExplorers: {
    default: { name: "MonadVision", url: "https://testnet.monadvision.com" },
  },
  testnet: true,
});

// Tek sponsor cüzdan koruması: global dakika ve örnek başına toplam üst sınır.
const MAX_REQUESTS_PER_MINUTE = parsePositiveInt(process.env.SEAL_MAX_PER_MINUTE, 20);
const GLOBAL_SEAL_CAP = parsePositiveInt(process.env.SEAL_GLOBAL_MAX, 200);
const WINDOW_MS = 60_000;

const recentTimestamps: number[] = [];
let totalSealAttempts = 0;

// Aynı sıcak serverless örneğinde eşzamanlı isteklerin aynı nonce ile imzalamasını engeller.
let nonceLockTail: Promise<void> = Promise.resolve();
const nextLocalNonceBySender = new Map<string, number>();

async function withNonceLock<T>(fn: () => Promise<T>): Promise<T> {
  const previous = nonceLockTail;
  let release!: () => void;
  nonceLockTail = new Promise<void>((resolveLock) => {
    release = resolveLock;
  });
  await previous;
  try {
    return await fn();
  } finally {
    release();
  }
}

function parsePositiveInt(raw: string | undefined, fallbackValue: number): number {
  if (!raw) return fallbackValue;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallbackValue;
}

function checkGlobalRateLimit(now: number): { message: string; retryAfterSec?: number } | null {
  while (recentTimestamps.length > 0 && now - recentTimestamps[0] >= WINDOW_MS) {
    recentTimestamps.shift();
  }
  if (totalSealAttempts >= GLOBAL_SEAL_CAP) {
    return { message: "Sponsor relayer global mühür üst sınırına ulaştı." };
  }
  if (recentTimestamps.length >= MAX_REQUESTS_PER_MINUTE) {
    const retryAfterSec = Math.max(1, Math.ceil((WINDOW_MS - (now - recentTimestamps[0])) / 1_000));
    return {
      message: "Çok fazla istek gönderildi; lütfen kısa süre sonra tekrar deneyin.",
      retryAfterSec,
    };
  }
  recentTimestamps.push(now);
  totalSealAttempts += 1;
  return null;
}

function resolveContractAddress(): Address | null {
  const fromEnv = process.env.CANLI_MUHUR_ADDRESS?.trim();
  if (fromEnv && ADDRESS_RE.test(fromEnv)) {
    return fromEnv as Address;
  }

  const candidates = [
    fileURLToPath(new URL("../web/src/deployments.json", import.meta.url)),
    resolve(process.cwd(), "web/src/deployments.json"),
    resolve(process.cwd(), "src/deployments.json"),
  ];

  for (const filePath of candidates) {
    try {
      const raw = readFileSync(filePath, "utf8");
      const parsed = JSON.parse(raw) as {
        CanliMuhur?: { address?: string };
      };
      const addr = parsed?.CanliMuhur?.address?.trim();
      if (addr && ADDRESS_RE.test(addr)) {
        return addr as Address;
      }
    } catch {
      // Sonraki aday yolu dene
    }
  }

  return null;
}

function normalizePrivateKey(raw: string | undefined): Hex | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const prefixed = trimmed.startsWith("0x") ? trimmed : `0x${trimmed}`;
  return PRIVATE_KEY_RE.test(prefixed) ? (prefixed as Hex) : null;
}

function parseBody(body: unknown): { videoHash?: unknown; startBlock?: unknown } | null {
  if (body instanceof Uint8Array || Buffer.isBuffer(body)) {
    try {
      const parsed = JSON.parse(Buffer.from(body).toString("utf8")) as unknown;
      if (parsed && typeof parsed === "object") {
        return parsed as { videoHash?: unknown; startBlock?: unknown };
      }
    } catch {
      return null;
    }
  }
  if (body && typeof body === "object") {
    return body as { videoHash?: unknown; startBlock?: unknown };
  }
  if (typeof body === "string") {
    try {
      const parsed = JSON.parse(body) as unknown;
      if (parsed && typeof parsed === "object") {
        return parsed as { videoHash?: unknown; startBlock?: unknown };
      }
    } catch {
      return null;
    }
  }
  return null;
}

function parseStartBlock(raw: unknown): bigint | null {
  if (typeof raw === "number") {
    if (!Number.isSafeInteger(raw) || raw < 0) return null;
    return BigInt(raw);
  }
  if (typeof raw === "string" && /^\d+$/.test(raw.trim())) {
    return BigInt(raw.trim());
  }
  return null;
}

/**
 * RPC eth_sendRawTransactionSync yöntemini hiç desteklemiyorsa true döner.
 */
function isSyncMethodUnsupported(err: unknown): boolean {
  if (err instanceof BaseError) {
    const unsupported = err.walk(
      (e) => e instanceof MethodNotFoundRpcError || e instanceof MethodNotSupportedRpcError,
    );
    if (unsupported) return true;
  }

  const text = (err instanceof Error ? err.message : "").toLowerCase();
  return (
    text.includes("method not found") ||
    text.includes("method not supported") ||
    text.includes("does not exist/is not available") ||
    (text.includes("eth_sendrawtransactionsync") && text.includes("unsupported"))
  );
}

/**
 * eth_sendRawTransactionSync zaman aşımına uğradıysa (tx ağa gitmiş olabilir)
 * aynı txHash üzerinde 250 ms polling'e geçmek için true döner.
 */
function isSyncTimeout(err: unknown): boolean {
  if (err instanceof BaseError) {
    const timeout = err.walk(
      (e) => e instanceof TimeoutError || e instanceof WaitForTransactionReceiptTimeoutError,
    );
    if (timeout) return true;
  }

  const text = (err instanceof Error ? err.message : "").toLowerCase();
  return text.includes("timed out") || text.includes("timeout");
}

function mapContractError(err: unknown): { status: number; code: SealErrorCode; message: string } {
  if (err instanceof BaseError) {
    const revertErr = err.walk((e) => e instanceof ContractFunctionRevertedError);
    if (revertErr instanceof ContractFunctionRevertedError) {
      const errorName = revertErr.data?.errorName;
      if (errorName === "WindowExpired") {
        return { status: 400, code: "WindowExpired", message: ERROR_MESSAGES.WindowExpired };
      }
      if (errorName === "AlreadySealed") {
        return { status: 409, code: "AlreadySealed", message: ERROR_MESSAGES.AlreadySealed };
      }
      if (errorName === "EmptyHash") {
        return { status: 400, code: "EmptyHash", message: ERROR_MESSAGES.EmptyHash };
      }
    }
  }

  const text = err instanceof Error ? err.message : "";
  const lower = text.toLowerCase();
  if (text.includes("WindowExpired") || lower.includes(SELECTOR_WINDOW_EXPIRED)) {
    return { status: 400, code: "WindowExpired", message: ERROR_MESSAGES.WindowExpired };
  }
  if (text.includes("AlreadySealed") || lower.includes(SELECTOR_ALREADY_SEALED)) {
    return { status: 409, code: "AlreadySealed", message: ERROR_MESSAGES.AlreadySealed };
  }
  if (text.includes("EmptyHash") || lower.includes(SELECTOR_EMPTY_HASH)) {
    return { status: 400, code: "EmptyHash", message: ERROR_MESSAGES.EmptyHash };
  }
  if (lower.includes("insufficient funds") || lower.includes("insufficient balance")) {
    return { status: 503, code: "Network", message: "Sponsor cüzdan bakiyesi yetersiz." };
  }

  return { status: 502, code: "Network", message: ERROR_MESSAGES.Network };
}

function sendError(res: ApiResponse, status: number, error: SealErrorCode, message: string): void {
  res.status(status).json({ error, message });
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  res.setHeader?.("Cache-Control", "no-store");

  // INTERFACE.md: 4xx error kodu yalnız WindowExpired|AlreadySealed|EmptyHash; 5xx -> Network.
  // POST dışındaki yöntemler protokol düzeyi 405 döner (istemci seal.ts bilinmeyen/eksik error'ı Network'e düşürür).
  if (req.method !== "POST") {
    res.setHeader?.("Allow", "POST");
    res.status(405).json({ message: "Yalnız POST istekleri kabul edilir." });
    return;
  }

  // Global hız/kapasite üst sınırı: servis kapasitesi korunduğu için 503 + Network döner.
  const rateLimit = checkGlobalRateLimit(Date.now());
  if (rateLimit) {
    if (rateLimit.retryAfterSec !== undefined) {
      res.setHeader?.("Retry-After", String(rateLimit.retryAfterSec));
    }
    sendError(res, 503, "Network", rateLimit.message);
    return;
  }

  const body = parseBody(req.body);
  if (!body) {
    sendError(res, 400, "EmptyHash", "Geçersiz JSON gövdesi.");
    return;
  }

  const videoHash = typeof body.videoHash === "string" ? body.videoHash.trim() : "";
  if (!BYTES32_RE.test(videoHash) || videoHash.toLowerCase() === ZERO_HASH) {
    sendError(res, 400, "EmptyHash", ERROR_MESSAGES.EmptyHash);
    return;
  }

  const startBlock = parseStartBlock(body.startBlock);
  if (startBlock === null) {
    sendError(res, 400, "WindowExpired", "Geçersiz başlangıç bloğu (startBlock).");
    return;
  }

  const privateKey = normalizePrivateKey(process.env.SPONSOR_PRIVATE_KEY);
  if (!privateKey) {
    sendError(res, 503, "Network", "Sponsor cüzdan yapılandırılmamış.");
    return;
  }

  const contractAddress = resolveContractAddress();
  if (!contractAddress) {
    sendError(res, 503, "Network", "CanliMuhur kontrat adresi henüz yapılandırılmamış.");
    return;
  }

  const primaryRpc =
    process.env.SEAL_RPC_URL?.trim() || process.env.MONAD_RPC_URL?.trim() || DEFAULT_SEAL_RPC;
  const fallbackRpcEnv = process.env.SEAL_FALLBACK_RPC_URL;
  const fallbackList =
    fallbackRpcEnv !== undefined
      ? fallbackRpcEnv
          .split(",")
          .map((u) => u.trim())
          .filter(Boolean)
      : [DEFAULT_SEAL_RPC, ...FALLBACK_SEAL_RPCS];
  const transportUrls = Array.from(new Set([primaryRpc, ...fallbackList]));
  const transport = fallback(
    transportUrls.map((url) =>
      http(url, {
        batch: { batchSize: 10, wait: 0 },
        timeout: HTTP_RPC_TIMEOUT_MS,
      }),
    ),
  );

  const account = privateKeyToAccount(privateKey);
  const publicClient = createPublicClient({ chain: monadTestnet, transport });

  const startedAt = Date.now();

  try {
    // Tek paralel batch RTT: bakiye, sabit gas ön doğrulama (simulateContract), nonce ve gas ücretleri.
    const [balance, , pendingNonce, fees] = await Promise.all([
      publicClient.getBalance({ address: account.address }),
      publicClient.simulateContract({
        account,
        address: contractAddress,
        abi: CANLI_MUHUR_ABI,
        functionName: "seal",
        args: [videoHash as Hex, startBlock],
        gas: SEAL_GAS_LIMIT,
      }),
      publicClient.getTransactionCount({ address: account.address, blockTag: "pending" }),
      publicClient.estimateFeesPerGas(),
    ]);

    const estimatedMaxCostWei = SEAL_GAS_LIMIT * fees.maxFeePerGas;
    const requiredBalanceWei =
      estimatedMaxCostWei > MIN_SPONSOR_BALANCE_WEI ? estimatedMaxCostWei : MIN_SPONSOR_BALANCE_WEI;
    if (balance < requiredBalanceWei) {
      sendError(res, 503, "Network", "Sponsor cüzdan bakiyesi yetersiz.");
      return;
    }
    if (balance < LOW_SPONSOR_BALANCE_WARN_WEI) {
      res.setHeader?.("X-Sponsor-Balance-Low", "1");
    }

    const data = encodeFunctionData({
      abi: CANLI_MUHUR_ABI,
      functionName: "seal",
      args: [videoHash as Hex, startBlock],
    });

    // Nonce tahsisi + yerel imzalama + ilk gönderim kilit altında seri yürütülür (ekstra RTT olmadan nonce çakışması yok).
    const senderKey = account.address.toLowerCase();
    const submission = await withNonceLock(async (): Promise<
      | { kind: "receipt"; receipt: TransactionReceipt }
      | { kind: "poll"; txHash: Hex }
      | { kind: "error"; err: unknown }
    > => {
      const localNext = nextLocalNonceBySender.get(senderKey) ?? 0;
      const nonce = Math.max(pendingNonce, localNext);

      const serializedTransaction = await account.signTransaction({
        type: "eip1559",
        chainId: MONAD_CHAIN_ID,
        to: contractAddress,
        data,
        gas: SEAL_GAS_LIMIT,
        nonce,
        maxFeePerGas: fees.maxFeePerGas,
        maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
      });
      const txHash = keccak256(serializedTransaction);

      try {
        const receipt = await publicClient.sendRawTransactionSync({
          serializedTransaction,
          throwOnReceiptRevert: false,
          timeout: SYNC_TIMEOUT_MS,
        });
        nextLocalNonceBySender.set(senderKey, nonce + 1);
        return { kind: "receipt", receipt };
      } catch (syncErr) {
        if (isSyncMethodUnsupported(syncErr)) {
          // RPC eth_sendRawTransactionSync desteklemiyor: aynı imzalı işlemi yayınla ve 250ms polling yap.
          const hash = await publicClient.sendRawTransaction({ serializedTransaction });
          nextLocalNonceBySender.set(senderKey, nonce + 1);
          return { kind: "poll", txHash: hash };
        }
        if (isSyncTimeout(syncErr)) {
          // Sync zaman aşımında işlem ağa gitmiş olabilir: nonce'ı ilerlet ve aynı txHash üzerinde 250ms polling yap.
          nextLocalNonceBySender.set(senderKey, nonce + 1);
          return { kind: "poll", txHash };
        }
        return { kind: "error", err: syncErr };
      }
    });

    if (submission.kind === "error") {
      const mapped = mapContractError(submission.err);
      sendError(res, mapped.status, mapped.code, mapped.message);
      return;
    }

    const receipt: TransactionReceipt =
      submission.kind === "receipt"
        ? submission.receipt
        : await publicClient.waitForTransactionReceipt({
            hash: submission.txHash,
            pollingInterval: RECEIPT_POLL_INTERVAL_MS,
            timeout: RECEIPT_TIMEOUT_MS,
          });

    if (receipt.status === "reverted") {
      // Yarış durumunda revert nedenini zincirden ayırt et: zaten mühürlüyse AlreadySealed, aksi halde WindowExpired.
      try {
        const existing = await publicClient.readContract({
          address: contractAddress,
          abi: CANLI_MUHUR_ABI,
          functionName: "getSeal",
          args: [videoHash as Hex],
        });
        if (existing.endBlock > 0n) {
          sendError(res, 409, "AlreadySealed", ERROR_MESSAGES.AlreadySealed);
          return;
        }
      } catch {
        // getSeal okunamazsa pencere hatasına düş
      }
      sendError(res, 400, "WindowExpired", ERROR_MESSAGES.WindowExpired);
      return;
    }

    const ms = Date.now() - startedAt;
    res.status(200).json({
      txHash: receipt.transactionHash,
      endBlock: receipt.blockNumber.toString(),
      ms,
    });
  } catch (err) {
    const mapped = mapContractError(err);
    sendError(res, mapped.status, mapped.code, mapped.message);
  }
}
