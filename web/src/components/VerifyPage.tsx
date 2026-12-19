import { useRef, useState } from "react";
import { sha256File } from "../lib/hash";
import { blockCode } from "../lib/code";
import { mockHash } from "./mockHeads";

// #/verify — sürükle-bırak dosya -> sha256File -> verifySeal (INTERFACE.md).
// K1 lib/verify.ts henüz yok: aşağıdaki mock, aynı imzayı kullanır. Dosya
// gelince mockVerifySeal silinip import { verifySeal } from "../lib/verify"
// yapılacak; bileşen mantığı değişmez.
type Expected = { number: bigint; code: string };
type VerifyResult = {
  startBlock: bigint;
  endBlock: bigint;
  startHash: `0x${string}`;
  sealer: `0x${string}`;
  expected: Expected[];
};

async function mockVerifySeal(videoHash: `0x${string}`, mock: boolean): Promise<VerifyResult | null> {
  void videoHash;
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

type State =
  | { kind: "idle" }
  | { kind: "checking"; name: string }
  | { kind: "green"; name: string; result: VerifyResult }
  | { kind: "red"; name: string; message: string };

export default function VerifyPage({ mock }: { mock: boolean }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function check(file: File) {
    setState({ kind: "checking", name: file.name });
    try {
      const hash = await sha256File(file);
      const result = await mockVerifySeal(hash, mock);
      if (result === null) {
        setState({
          kind: "red",
          name: file.name,
          message: "Mühür bulunamadı / dosya değiştirilmiş",
        });
      } else {
        setState({ kind: "green", name: file.name, result });
      }
    } catch {
      setState({ kind: "red", name: file.name, message: "Dosya okunamadı" });
    }
  }

  return (
    <main className="page">
      <h1>Doğrula</h1>
      {mock && <span className="mock-badge">mock · ağsız prova</span>}
      <p>Video dosyasını bırakın; özet hesaplanır, mühür ve blok kodları denetlenir.</p>
      <p className="mono" style={{ color: "var(--ink-2)" }}>
        Not: doğrulama şu an mock veriyle çalışıyor; zincir bağlantısı deploy sonrası.
      </p>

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
          if (file) void check(file);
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
            if (file) void check(file);
            e.target.value = "";
          }}
        />
      </div>

      {state.kind === "checking" && <p>Denetleniyor: {state.name}</p>}
      {state.kind === "red" && (
        <p className="alert-error" role="alert">
          Kırmızı: {state.message} ({state.name})
        </p>
      )}
      {state.kind === "green" && (
        <section className="receipt">
          <p className="alert-ok">Yeşil: mühür bulundu ({state.name})</p>
          <p className="mono">
            Aralık: #{state.result.startBlock.toString()} – #{state.result.endBlock.toString()}
          </p>
          <p>Videodaki `/clock` kodu bu listede olmalı:</p>
          <ol className="expected">
            {state.result.expected.map((e) => (
              <li key={e.number.toString()} className="mono">
                #{e.number.toString()} · {e.code}
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}
