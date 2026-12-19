import { useEffect, useRef, useState } from "react";
import { watchHeads, type Head } from "../lib/blocks";
import { sha256File } from "../lib/hash";
import { sealVideo, SealError } from "../lib/seal";
import { subscribeMockHeads } from "./mockHeads";
import SiteHeader from "./SiteHeader";
import SiteFooter from "./SiteFooter";

// #/record — kamera kaydı (masaüstü Chrome, MediaRecorder). Kayıt başında son
// Head.number = startBlock; bitişte sha256File -> sealVideo -> makbuz + indirme.
// ?mock=1: kamera/ağ yok; sahte akış + yerel mock makbuz (etiketli simülasyon).
// Adımlar: Kayıt -> Özet (SHA-256) -> Mühür; her biri bekliyor/sürüyor/tamam.
type Receipt = {
  txHash: string;
  startBlock: bigint;
  endBlock: bigint;
  ms: number;
  url: string;
  filename: string;
  mock: boolean;
};

type Phase = "idle" | "recording" | "hashing" | "sealing" | "done";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function RecordPage({ mock }: { mock: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const latestRef = useRef<Head | null>(null);
  const startBlockRef = useRef<bigint | null>(null);
  const urlRef = useRef<string | null>(null);
  const startedAtRef = useRef(0);

  const [latest, setLatest] = useState<Head | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  useEffect(() => {
    const onHead = (h: Head) => {
      latestRef.current = h;
      setLatest(h);
    };
    const unsubscribe = mock ? subscribeMockHeads(onHead) : watchHeads(onHead);
    return () => {
      unsubscribe();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, [mock]);

  async function start() {
    setError(null);
    setReceipt(null);
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    if (latestRef.current === null) {
      setError("Blok akışı henüz hazır değil; canlı blok bekleniyor.");
      return;
    }
    startBlockRef.current = latestRef.current.number;
    startedAtRef.current = performance.now();

    if (mock) {
      setPhase("recording");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;

      const mime = ["video/webm;codecs=vp9", "video/webm", "video/mp4"].find((m) =>
        MediaRecorder.isTypeSupported(m),
      );
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        void finish(new Blob(chunksRef.current, { type: recorder.mimeType || "video/webm" }));
      };
      recorderRef.current = recorder;
      recorder.start();
      setPhase("recording");
    } catch {
      setError("Kamera açılamdı; tarayıcı kamera iznini kontrol edin.");
    }
  }

  async function finish(blob: Blob) {
    const startBlock = startBlockRef.current;
    if (startBlock === null) return;
    setBusy(true);
    setError(null);
    try {
      setPhase("hashing");
      const hash = await sha256File(blob);
      setPhase("sealing");
      if (mock) {
        await wait(600); // mock modda geçiş adımını göstermek için kısa bekleme
        const url = URL.createObjectURL(blob);
        urlRef.current = url;
        setReceipt({
          txHash: hash,
          startBlock,
          endBlock: latestRef.current?.number ?? startBlock,
          ms: Math.round(performance.now() - startedAtRef.current),
          url,
          filename: `canli-muhur-mock-${startBlock.toString()}.txt`,
          mock: true,
        });
        setPhase("done");
        return;
      }
      const res = await sealVideo(hash, startBlock);
      const url = URL.createObjectURL(blob);
      urlRef.current = url;
      const ext = blob.type.includes("mp4") ? "mp4" : "webm";
      setReceipt({
        ...res,
        url,
        filename: `canli-muhur-${startBlock.toString()}.${ext}`,
        mock: false,
      });
      setPhase("done");
    } catch (e) {
      setError(e instanceof SealError ? e.message : "Mühürleme başarısız oldu; lütfen tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  }

  function stop() {
    if (mock) {
      void finish(new Blob(["mock kayıt (ağsız prova)"], { type: "text/plain" }));
      return;
    }
    recorderRef.current?.stop();
  }

  const recording = phase === "recording";
  const stepState = (step: 1 | 2 | 3): "waiting" | "active" | "done" => {
    if (step === 1) return phase === "recording" ? "active" : phase === "idle" ? "waiting" : "done";
    if (step === 2) return phase === "hashing" ? "active" : phase === "sealing" || phase === "done" ? "done" : "waiting";
    return phase === "sealing" ? "active" : phase === "done" ? "done" : "waiting";
  };
  const stepText = (s: "waiting" | "active" | "done") =>
    s === "active" ? "sürüyor" : s === "done" ? "tamam" : "bekliyor";

  return (
    <main className="page">
      <SiteHeader current="record" />
      <h1>Kayıt</h1>
      <p className="claim">
        önceden hazırlanmadı, bu blok aralığında çekildi, sonradan değiştirilmediği doğrulanabilir
      </p>
      {mock && <span className="mock-badge">mock · ağsız prova</span>}

      <div className="record-stage">
        {mock ? (
          <div className="preview-placeholder">Kamera önizlemesi (mock)</div>
        ) : (
          <video ref={videoRef} className="preview" autoPlay muted playsInline />
        )}
        {latest && (
          <span className="live-chip mono">
            #{latest.number.toString()} · {latest.code}
          </span>
        )}
      </div>

      <ol className="steps">
        {(
          [
            ["1 · Kayıt", 1],
            ["2 · Özet (SHA-256)", 2],
            ["3 · Mühür", 3],
          ] as const
        ).map(([name, step]) => (
          <li key={step} data-state={stepState(step)}>
            <span className="step-name">{name}</span>
            <span className="step-status">{stepText(stepState(step))}</span>
          </li>
        ))}
      </ol>

      <p>
        {!recording ? (
          <button className="btn" onClick={() => void start()} disabled={busy || phase === "hashing" || phase === "sealing"}>
            Kaydı başlat
          </button>
        ) : (
          <button className="btn" onClick={stop}>
            Kaydı durdur ve mühürle
          </button>
        )}
      </p>
      {recording && startBlockRef.current !== null && (
        <p>
          Kaydediliyor… başlangıç bloğu{" "}
          <span className="mono">#{startBlockRef.current.toString()}</span>
        </p>
      )}
      {error && (
        <p className="alert-error" role="alert">
          {error}
        </p>
      )}
      {receipt && (
        <section className="result-card ok">
          {receipt.mock ? (
            <>
              <p className="result-title">Mock makbuz (simülasyon, zincire yazılmadı)</p>
              <p className="mono">Özet: {receipt.txHash}</p>
            </>
          ) : (
            <p className="result-title">✓ Mühürlendi</p>
          )}
          <p className="mono">Süre: {receipt.ms} ms</p>
          <p className="mono">
            Blok aralığı: #{receipt.startBlock.toString()} – #{receipt.endBlock.toString()}
          </p>
          {!receipt.mock && (
            <p>
              Tx:{" "}
              <a
                href={`https://testnet.monadvision.com/tx/${receipt.txHash}`}
                target="_blank"
                rel="noreferrer"
              >
                {receipt.txHash}
              </a>
            </p>
          )}
          <a href={receipt.url} download={receipt.filename}>
            Kaydı indir
          </a>
        </section>
      )}
      <SiteFooter />
    </main>
  );
}
