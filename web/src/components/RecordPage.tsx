import { useEffect, useRef, useState } from "react";
import { watchHeads } from "../lib/blocks";
import { sha256File } from "../lib/hash";
import { sealVideo, SealError } from "../lib/seal";
import { subscribeMockHeads } from "./mockHeads";

// #/record — kamera kaydı (masaüstü Chrome, MediaRecorder). Kayıt başında son
// Head.number = startBlock; bitişte sha256File -> sealVideo -> makbuz + indirme.
// ?mock=1: kamera/ağ yok; sahte akış + yerel mock makbuz (etiketli simülasyon).
type Receipt = {
  txHash: string;
  startBlock: bigint;
  endBlock: bigint;
  ms: number;
  url: string;
  filename: string;
  mock: boolean;
};

export default function RecordPage({ mock }: { mock: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const latestBlockRef = useRef<bigint | null>(null);
  const startBlockRef = useRef<bigint | null>(null);
  const urlRef = useRef<string | null>(null);
  const startedAtRef = useRef(0);

  const [latestBlock, setLatestBlock] = useState<bigint | null>(null);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  useEffect(() => {
    const onHead = (h: { number: bigint }) => {
      latestBlockRef.current = h.number;
      setLatestBlock(h.number);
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
    if (latestBlockRef.current === null) {
      setError("Blok akışı henüz hazır değil; canlı blok bekleniyor.");
      return;
    }
    startBlockRef.current = latestBlockRef.current;
    startedAtRef.current = performance.now();

    if (mock) {
      setRecording(true);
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
        setRecording(false);
        void finish(new Blob(chunksRef.current, { type: recorder.mimeType || "video/webm" }));
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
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
      const hash = await sha256File(blob);
      if (mock) {
        const url = URL.createObjectURL(blob);
        urlRef.current = url;
        setReceipt({
          txHash: hash,
          startBlock,
          endBlock: latestBlockRef.current ?? startBlock,
          ms: Math.round(performance.now() - startedAtRef.current),
          url,
          filename: `canli-muhur-mock-${startBlock.toString()}.txt`,
          mock: true,
        });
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
    } catch (e) {
      setError(e instanceof SealError ? e.message : "Mühürleme başarısız oldu; lütfen tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  }

  function stop() {
    if (mock) {
      setRecording(false);
      void finish(new Blob(["mock kayıt (ağsız prova)"], { type: "text/plain" }));
      return;
    }
    recorderRef.current?.stop();
  }

  return (
    <main className="page">
      <h1>Kayıt</h1>
      {mock && <span className="mock-badge">mock · ağsız prova</span>}
      <p className="mono">Canlı blok: {latestBlock ? `#${latestBlock.toString()}` : "…"}</p>
      {!mock && (
        <video ref={videoRef} className="preview" autoPlay muted playsInline />
      )}
      <p>
        {!recording ? (
          <button className="btn" onClick={() => void start()} disabled={busy}>
            Kaydı başlat
          </button>
        ) : (
          <button className="btn" onClick={stop}>
            Kaydı durdur ve mühürle
          </button>
        )}
      </p>
      {recording && (
        <p>Kaydediliyor… başlangıç bloğu <span className="mono">#{startBlockRef.current?.toString()}</span></p>
      )}
      {busy && <p>Mühürleniyor…</p>}
      {error && (
        <p className="alert-error" role="alert">
          {error}
        </p>
      )}
      {receipt && (
        <section className="receipt">
          {receipt.mock ? (
            <>
              <p className="alert-ok">Mock makbuz (simülasyon, zincire yazılmadı)</p>
              <p className="mono">Özet: {receipt.txHash}</p>
            </>
          ) : (
            <p className="alert-ok">Mühürlendi</p>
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
    </main>
  );
}
