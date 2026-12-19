import { useEffect, useRef, useState } from "react";
import { watchHeads } from "../lib/blocks";
import { sha256File } from "../lib/hash";
import { sealVideo, SealError } from "../lib/seal";

// #/record — kamera kaydı (masaüstü Chrome, MediaRecorder). Kayıt başında son
// Head.number = startBlock; bitişte sha256File -> sealVideo -> makbuz + indirme.
type Receipt = {
  txHash: string;
  startBlock: bigint;
  endBlock: bigint;
  ms: number;
  url: string;
  filename: string;
};

export default function RecordPage({ mock }: { mock: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const latestBlockRef = useRef<bigint | null>(null);
  const startBlockRef = useRef<bigint | null>(null);
  const urlRef = useRef<string | null>(null);

  const [latestBlock, setLatestBlock] = useState<bigint | null>(null);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  useEffect(() => {
    const unsubscribe = watchHeads((h) => {
      latestBlockRef.current = h.number;
      setLatestBlock(h.number);
    });
    return () => {
      unsubscribe();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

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
        void finish(recorder.mimeType);
      };
      recorderRef.current = recorder;
      startBlockRef.current = latestBlockRef.current;
      recorder.start();
      setRecording(true);
    } catch {
      setError("Kamera açılamdı; tarayıcı kamera iznini kontrol edin.");
    }
  }

  async function finish(mimeType: string) {
    const startBlock = startBlockRef.current;
    if (startBlock === null) return;
    setBusy(true);
    setError(null);
    try {
      const blob = new Blob(chunksRef.current, { type: mimeType || "video/webm" });
      const hash = await sha256File(blob);
      const res = await sealVideo(hash, startBlock);
      const url = URL.createObjectURL(blob);
      urlRef.current = url;
      const ext = mimeType.includes("mp4") ? "mp4" : "webm";
      setReceipt({ ...res, url, filename: `canli-muhur-${startBlock.toString()}.${ext}` });
    } catch (e) {
      setError(e instanceof SealError ? e.message : "Mühürleme başarısız oldu; lütfen tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  }

  function stop() {
    recorderRef.current?.stop();
  }

  return (
    <main>
      <h1>Kayıt</h1>
      {mock && <p>(mock)</p>}
      <p>Canlı blok: {latestBlock ? `#${latestBlock.toString()}` : "…"}</p>
      <video ref={videoRef} autoPlay muted playsInline style={{ maxWidth: "100%" }} />
      <div>
        {!recording ? (
          <button onClick={() => void start()} disabled={busy}>
            Kaydı başlat
          </button>
        ) : (
          <button onClick={stop}>Kaydı durdur ve mühürle</button>
        )}
      </div>
      {recording && <p>Kaydediliyor… başlangıç bloğu #{startBlockRef.current?.toString()}</p>}
      {busy && <p>Mühürleniyor…</p>}
      {error && <p role="alert">{error}</p>}
      {receipt && (
        <section>
          <p>Mühürlendi: {receipt.ms} ms</p>
          <p>
            Blok aralığı: #{receipt.startBlock.toString()} – #{receipt.endBlock.toString()}
          </p>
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
          <a href={receipt.url} download={receipt.filename}>
            Kaydı indir
          </a>
        </section>
      )}
    </main>
  );
}
