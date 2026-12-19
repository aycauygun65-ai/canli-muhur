import { useEffect, useState } from "react";
import { watchHeads, type Head } from "../lib/blocks";

// #/clock — tam ekran blok saati: lib/blocks.ts watchHeads akışından
// "#<number> · <code>" basar; renk koddan türetilir (her blokta değişir).
export default function ClockPage({ mock }: { mock: boolean }) {
  const [head, setHead] = useState<Head | null>(null);

  useEffect(() => {
    return watchHeads(setHead);
  }, []);

  const hue = head ? parseInt(head.code, 16) % 360 : 0;

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: `hsl(${hue} 70% 14%)`,
        color: "#fff",
        fontFamily: "ui-monospace, monospace",
        transition: "background 300ms",
      }}
    >
      <div style={{ textAlign: "center" }}>
        {head ? (
          <p style={{ fontSize: "clamp(2rem, 8vw, 6rem)", margin: 0 }}>
            #{head.number.toString()} · {head.code}
          </p>
        ) : (
          <p style={{ fontSize: "2rem", margin: 0 }}>Blok bekleniyor…</p>
        )}
        {mock && <p>(mock)</p>}
      </div>
    </main>
  );
}
