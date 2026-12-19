import { useRef, useState } from "react";
import { sha256File } from "../lib/hash";
import { blockCode } from "../lib/code";
import { mockHash } from "./mockHeads";
import SiteHeader from "./SiteHeader";

// #/verify — sürükle-bırak dosya -> sha256File -> verifySeal (INTERFACE.md).
// K1 lib/verify.ts henüz yok: aşağıdaki mock, aynı imzayı kullanır. Dosya
// gelince mockVerifySeal silinip import { verifySeal } from "../lib/verify"
// yapılacak; bileşen mantığı değişmez. ?mock=1de örnek butonları dosyasız çalışır.
type Expected = { number: bigint; code: string };
type VerifyResult = {
  startBlock: bigint;
  endBlock: bigint;
  startHash: `0x${string}`;
  sealer: `0x${string}`;
  expected: Expected[];
};

async function mockVerifySeal(mock: boolean): Promise<VerifyResult | null> {
  if (!mock) return null; // zincir bağlantısı deploy sonrası (verify.ts)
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

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// K4 örnek dosyaları bu adlarla geldiğinde gerçek modda da çalışır.
const SAMPLE_FILES = {
  orijinal: "samples/orijinal.mp4",
  kirpik: "samples/kirpik.mp4",
} as const;

type State =
  | { kind: "idle" }
  | { kind: "checking"; name: string }
  | { kind: "green"; name: string; result: VerifyResult }
  | { kind: "red"; name: string; message: string };

export default function VerifyPage({ mock }: { mock: boolean }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function checkFile(file: File) {
    setState({ kind: "checking", name: file.name });
    try {
      const hash = await sha256File(file);
      void hash;
      const result = await mockVerifySeal(mock);
      if (result === null) {
        setState({ kind: "red", name: file.name, message: "Kayıt yok ya da dosya değiştirilmiş" });
      } else {
        setState({ kind: "green", name: file.name, result });
      }
    } catch {
      setState({ kind: "red", name: file.name, message: "Dosya okunamadı" });
    }
  }

  async function checkSample(kind: keyof typeof SAMPLE_FILES) {
    const name = kind === "orijinal" ? "Örnek: orijinal.mp4" : "Örnek: değiştirilmiş.mp4";
    setState({ kind: "checking", name });
    try {
      if (mock) {
        await wait(500); // prova videosunda sonuç görünsün diye kısa bekleme
        if (kind === "kirpik") {
          setState({ kind: "red", name, message: "Kayıt yok ya da dosya değiştirilmiş" });
          return;
        }
        const result = await mockVerifySeal(true);
        if (result) setState({ kind: "green", name, result });
        return;
      }
      const res = await fetch(SAMPLE_FILES[kind]);
      if (!res.ok) throw new Error("missing");
      const blob = await res.blob();
      await checkFile(new File([blob], name.replace("Örnek: ", ""), { type: blob.type }));
    } catch {
      setState({ kind: "red", name, message: "Örnek dosya henüz yok" });
    }
  }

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
          Not: doğrulama şu an mock veriyle çalışıyor; zincir bağlantısı deploy sonrası.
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

      {state.kind === "checking" && <p>Denetleniyor: {state.name}</p>}
      {state.kind === "red" && (
        <section className="result-card bad" role="alert">
          <p className="result-title">✕ {state.message}</p>
          <p className="mono">{state.name}</p>
        </section>
      )}
      {state.kind === "green" && (
        <section className="result-card ok">
          <p className="result-title">
            ✓ Bu dosya #{state.result.startBlock.toString()}–#{state.result.endBlock.toString()}{" "}
            blokları arasında mühürlendi
          </p>
          <p className="mono">{state.name}</p>
          <div className="strip" aria-label="Pencere blok kodları">
            {state.result.expected.map((e, i) => (
              <span key={e.number.toString()} className={`strip-cell mono${i === 3 ? " hl" : ""}`}>
                {e.code}
                <span className="strip-num">#{e.number.toString()}</span>
              </span>
            ))}
          </div>
          <p>{mock ? "Vurgulu kod: videodaki kod (mock sahne)." : "Videoda gördüğün kod bu şeritte olmalı."}</p>
        </section>
      )}

      <p className="eth-line">
        <strong>Ethereum (Simülasyon):</strong> 12 sn blokla kod 12 sn sabit kalır; Monad'da 0.4
        sn'de akar.
      </p>
    </main>
  );
}
