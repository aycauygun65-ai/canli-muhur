import { useRef, useState, type CSSProperties } from "react";
import { createPublicClient, fallback, http, parseAbiItem } from "viem";
import deployments from "../deployments.json";
import { sha256File } from "../lib/hash";
import { blockCode } from "../lib/code";
import { monadTestnet } from "../lib/chain";
import { mockHash } from "./mockHeads";
import { verifySeal } from "../lib/verify";
import SiteHeader from "./SiteHeader";
import SiteFooter from "./SiteFooter";
import "../verify.css";

// #/verify — sürükle-bırak dosya -> SHA-256 -> zincirde mühür ve blok kodu doğrulaması.
// ?mock=1 modunda ağsız önizleme için aşağıdaki mockVerifySeal kullanılır.
type Expected = { number: bigint; code: string };
type VerifyResult = {
  startBlock: bigint;
  endBlock: bigint;
  startHash: `0x${string}`;
  sealer: `0x${string}`;
  expected: Expected[];
};

const SEALED_EVENT = parseAbiItem(
  "event Sealed(bytes32 indexed videoHash, uint256 startBlock, uint256 endBlock, bytes32 startHash, address sealer)",
);
const CONTRACT_ADDRESS = deployments.CanliMuhur.address as `0x${string}`;
const EXPLORER_URL = "https://testnet.monadvision.com";

// Tek bloktaki Sealed olayından işlem hash'ini almak için salt HTTP istemcisi.
const logClient = createPublicClient({
  chain: monadTestnet,
  transport: fallback(
    monadTestnet.rpcUrls.default.http.map((url) =>
      http(url, { retryCount: 1, retryDelay: 150, timeout: 6_000 }),
    ),
  ),
});

async function fetchSealTxHash(
  videoHash: `0x${string}`,
  endBlock: bigint,
): Promise<`0x${string}` | null> {
  try {
    const logs = await logClient.getLogs({
      address: CONTRACT_ADDRESS,
      event: SEALED_EVENT,
      args: { videoHash },
      fromBlock: endBlock,
      toBlock: endBlock,
    });
    return logs[0]?.transactionHash ?? null;
  } catch {
    return null;
  }
}

async function mockVerifySeal(): Promise<VerifyResult> {
  const startBlock = 18_500_000n;
  const expected: Expected[] = Array.from({ length: 8 }, (_, i) => {
    const number = startBlock + BigInt(i);
    return { number, code: blockCode(mockHash(Number(number))) };
  });
  return {
    startBlock,
    endBlock: startBlock + 7n,
    startHash: mockHash(Number(startBlock)),
    sealer: "0x0000000000000000000000000000000000000000",
    expected,
  };
}

function shortHex(hex: string): string {
  return `${hex.slice(0, 8)}…${hex.slice(-6)}`;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Hazır örnek videolar (web/public/samples/).
const SAMPLE_FILES = {
  orijinal: "samples/orijinal.mp4",
  kirpik: "samples/kirpik.mp4",
} as const;

type State =
  | { kind: "idle" }
  | { kind: "checking"; name: string }
  | { kind: "green"; name: string; result: VerifyResult; txHash: `0x${string}` | null; txLoading: boolean }
  | { kind: "red"; name: string; message: string };

export default function VerifyPage({ mock }: { mock: boolean }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [dragging, setDragging] = useState(false);
  const [codeQuery, setCodeQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const checkSeqRef = useRef(0);

  async function checkFile(file: File) {
    const seq = ++checkSeqRef.current;
    setCodeQuery("");
    setState({ kind: "checking", name: file.name });
    try {
      const hash = await sha256File(file);
      const result = mock ? await mockVerifySeal() : await verifySeal(hash);
      if (seq !== checkSeqRef.current) return;
      if (result === null) {
        setState({ kind: "red", name: file.name, message: "Kayıt yok ya da dosya değiştirilmiş" });
      } else {
        setState({ kind: "green", name: file.name, result, txHash: null, txLoading: !mock });
        if (!mock) {
          void fetchSealTxHash(hash, result.endBlock).then((txHash) => {
            if (seq !== checkSeqRef.current) return;
            setState((prev) =>
              prev.kind === "green" ? { ...prev, txHash, txLoading: false } : prev,
            );
          });
        }
      }
    } catch {
      if (seq !== checkSeqRef.current) return;
      setState({ kind: "red", name: file.name, message: "Dosya okunamadı" });
    }
  }

  async function checkSample(kind: keyof typeof SAMPLE_FILES) {
    const seq = ++checkSeqRef.current;
    const name = kind === "orijinal" ? "Örnek: orijinal.mp4" : "Örnek: değiştirilmiş.mp4";
    setCodeQuery("");
    setState({ kind: "checking", name });
    try {
      if (mock) {
        await wait(500); // mock modda geçiş adımını göstermek için kısa bekleme
        if (seq !== checkSeqRef.current) return;
        if (kind === "kirpik") {
          setState({ kind: "red", name, message: "Kayıt yok ya da dosya değiştirilmiş" });
          return;
        }
        const result = await mockVerifySeal();
        if (seq !== checkSeqRef.current) return;
        if (result) {
          setState({ kind: "green", name, result, txHash: null, txLoading: false });
        }
        return;
      }
      const res = await fetch(SAMPLE_FILES[kind]);
      if (!res.ok) throw new Error("missing");
      const blob = await res.blob();
      await checkFile(new File([blob], name.replace("Örnek: ", ""), { type: blob.type }));
    } catch {
      if (seq !== checkSeqRef.current) return;
      setState({ kind: "red", name, message: "Örnek dosya henüz yok" });
    }
  }

  const normalizedQuery = codeQuery.replace(/[^0-9a-fA-F]/g, "").toUpperCase().slice(0, 4);
  const matchedCells =
    state.kind === "green" && normalizedQuery.length > 0
      ? state.result.expected.filter((e) =>
          normalizedQuery.length === 4
            ? e.code === normalizedQuery
            : e.code.startsWith(normalizedQuery),
        )
      : [];
  const hasQuery = normalizedQuery.length > 0;
  const matchedNumbers = new Set(matchedCells.map((c) => c.number.toString()));

  return (
    <main className="page">
      <SiteHeader current="verify" />
      <h1>Doğrula</h1>
      <p className="claim">
        önceden hazırlanmadı, bu blok aralığında çekildi, sonradan değiştirilmediği doğrulanabilir
      </p>
      {mock && <span className="mock-badge">mock · ağsız prova</span>}
      <p>Video dosyasını bırakın; özet hesaplanır, mühür ve blok kodları denetlenir.</p>
      {mock && (
        <p className="mono" style={{ color: "var(--ink-2)" }}>
          Not: ?mock=1 demosunda sonuç mock veriyle gösteriliyor.
        </p>
      )}

      <div className="sample-row">
        <button className="btn btn-secondary" onClick={() => void checkSample("orijinal")}>
          Orijinal örnek
        </button>
        <button className="btn btn-secondary" onClick={() => void checkSample("kirpik")}>
          Değiştirilmiş örnek
        </button>
      </div>

      <div
        className={`drop${dragging ? " dragging" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files[0];
          if (file) void checkFile(file);
        }}
      >
        <p>Dosyayı buraya bırakın</p>
        <button className="btn" onClick={() => inputRef.current?.click()}>
          Dosya seç
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="video/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void checkFile(file);
            e.target.value = "";
          }}
        />
      </div>

      {state.kind === "checking" && (
        <p className="verify-checking" role="status">
          <span className="verify-spinner" aria-hidden="true" />
          Denetleniyor: {state.name}
        </p>
      )}

      {state.kind === "red" && (
        <section key={`red-${state.name}`} className="result-card bad verify-stage" role="alert">
          <div className="verify-verdict">
            <span className="verify-badge bad" aria-hidden="true">
              ✕
            </span>
            <div className="verify-verdict-body">
              <p className="result-title">{state.message}</p>
              <p className="verify-file mono">{state.name}</p>
              <p className="verify-bad-hint">
                Bu dosyanın SHA-256 özeti zincirde kayıtlı değil; video hiç mühürlenmemiş ya da
                mühürlendikten sonra değiştirilmiş olabilir.
              </p>
            </div>
          </div>
        </section>
      )}

      {state.kind === "green" && (
        <section
          key={`green-${state.result.startBlock.toString()}-${state.result.endBlock.toString()}`}
          className="result-card ok verify-stage"
        >
          <div className="verify-verdict">
            <span className="verify-badge ok" aria-hidden="true">
              ✓
            </span>
            <div className="verify-verdict-body">
              <p className="result-title">
                Bu dosya #{state.result.startBlock.toString()}–#{state.result.endBlock.toString()}{" "}
                blokları arasında mühürlendi
              </p>
              <p className="verify-file mono">
                {state.name} · {state.result.expected.length} blok penceresi
              </p>
            </div>
          </div>

          <div className="verify-meta-row mono">
            {mock ? (
              <span>Tx: mock önizleme (zincir işlemi yok)</span>
            ) : state.txHash ? (
              <a
                className="verify-tx-link"
                href={`${EXPLORER_URL}/tx/${state.txHash}`}
                target="_blank"
                rel="noreferrer"
              >
                MonadVision Tx: {shortHex(state.txHash)} ↗
              </a>
            ) : (
              <a
                className="verify-tx-link"
                href={`${EXPLORER_URL}/block/${state.result.endBlock.toString()}`}
                target="_blank"
                rel="noreferrer"
              >
                {state.txLoading
                  ? "Tx aranıyor…"
                  : `MonadVision Blok #${state.result.endBlock.toString()} ↗`}
              </a>
            )}
            {!mock && <span>Relayer: {shortHex(state.result.sealer)}</span>}
          </div>

          <div className="verify-matcher">
            <label className="verify-matcher-label" htmlFor="verify-code-input">
              Videoda gördüğün kodu yaz
            </label>
            <div className="verify-matcher-input-wrap">
              <input
                id="verify-code-input"
                className="verify-code-input mono"
                type="text"
                inputMode="text"
                autoComplete="off"
                spellCheck={false}
                maxLength={4}
                placeholder="7F3A"
                value={codeQuery}
                onChange={(e) =>
                  setCodeQuery(e.target.value.replace(/[^0-9a-fA-F]/g, "").toUpperCase().slice(0, 4))
                }
              />
              {hasQuery && (
                <button
                  type="button"
                  className="verify-clear-btn"
                  aria-label="Kodu temizle"
                  onClick={() => setCodeQuery("")}
                >
                  ×
                </button>
              )}
            </div>
            {hasQuery ? (
              matchedCells.length > 0 ? (
                <p className="verify-match-note hit" role="status">
                  {normalizedQuery.length === 4
                    ? `✓ ${matchedCells.map((c) => `#${c.number.toString()}`).join(", ")} bloğunda eşleşti`
                    : `${matchedCells.length} aday blok bulundu — 4 haneyi tamamla`}
                </p>
              ) : (
                <p className="verify-match-note miss" role="status">
                  ✕ &ldquo;{normalizedQuery}&rdquo; bu blok penceresinde yok
                </p>
              )
            ) : (
              <p className="verify-match-note">
                {mock
                  ? "Vurgulu kod: videodaki kod (mock sahne)."
                  : "Videoda gördüğün 4 haneli kod bu şeritte olmalı."}
              </p>
            )}
          </div>

          <div
            className={`strip verify-strip${hasQuery ? " has-query" : ""}`}
            aria-label="Pencere blok kodları"
          >
            {state.result.expected.map((e, i) => {
              const isMatch = hasQuery && matchedNumbers.has(e.number.toString());
              const isMockHl = !hasQuery && mock && i === 3;
              const cellClass = [
                "strip-cell",
                "mono",
                isMatch || isMockHl ? "hl" : "",
                isMatch ? "verify-cell-match" : "",
              ]
                .filter(Boolean)
                .join(" ");
              return (
                <span
                  key={e.number.toString()}
                  className={cellClass}
                  style={{ "--i": Math.min(i, 24) } as CSSProperties}
                >
                  {e.code}
                  <span className="strip-num">#{e.number.toString()}</span>
                </span>
              );
            })}
          </div>
        </section>
      )}

      <p className="eth-line">
        <strong>Ethereum (Simülasyon):</strong> 12 sn blokla kod 12 sn sabit kalır; Monad'da 0.4
        sn'de akar.
      </p>
      <SiteFooter />
    </main>
  );
}
