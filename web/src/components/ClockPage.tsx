import { useEffect, useState } from "react";
import { watchHeads, type Head } from "../lib/blocks";
import { subscribeMockHeads } from "./mockHeads";
import "../clock.css";

// Tam ekran blok saati: kod ekranın ~%40'ı, altında blok no,
// canlı durum satırı ve blok ritmi göstergesi.
export default function ClockPage({ mock }: { mock: boolean }) {
  const [head, setHead] = useState<Head | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    return mock ? subscribeMockHeads(setHead) : watchHeads(setHead);
  }, [mock]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const age = head ? Math.max(0, Math.round((now - head.receivedAt) / 1000)) : null;

  return (
    <main className="clock">
      <div className="clock-main">
        {head ? (
          <>
            <p key={`code-${head.code}`} className="clock-code clock-code-enter">
              {head.code}
            </p>
            <p key={`blk-${head.number.toString()}`} className="clock-block clock-block-enter">
              #{head.number.toString()}
            </p>
            <p className="clock-live">
              <span className="live-dot" aria-hidden="true" />
              Monad testnet · canlı{age !== null ? ` · son güncelleme ${age} sn önce` : ""}
            </p>
          </>
        ) : (
          <p className="clock-code">····</p>
        )}
        {mock && <p className="clock-live">mock · ağsız prova</p>}
        <p className="clock-cadence">≈0.4 sn/blok</p>
      </div>
      <nav className="site-nav clock-links" aria-label="Sayfalar">
        <a href="#/record">Kayıt</a>
        <span aria-hidden="true">·</span>
        <a href="#/verify">Doğrula</a>
      </nav>
    </main>
  );
}
