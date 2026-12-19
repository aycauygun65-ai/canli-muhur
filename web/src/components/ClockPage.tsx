import { useEffect, useState } from "react";
import { watchHeads, type Head } from "../lib/blocks";
import { subscribeMockHeads } from "./mockHeads";

// #/clock — tam ekran blok saati: kod ekranın ~%40'ı, altında blok no,
// "Monad testnet · canlı" ve son güncelleme göstergesi.
// ?mock=1: ağsız sahte akış (mockHeads), "mock" etiketiyle.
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
            <p className="clock-code">{head.code}</p>
            <p className="clock-block">#{head.number.toString()}</p>
            <p className="clock-live">
              <span className="live-dot" aria-hidden="true" />
              Monad testnet · canlı{age !== null ? ` · son güncelleme ${age} sn önce` : ""}
            </p>
          </>
        ) : (
          <p className="clock-code">····</p>
        )}
        {mock && <p className="clock-live">mock · ağsız prova</p>}
      </div>
      <nav className="site-nav clock-links" aria-label="Sayfalar">
        <a href="#/record">Kayıt</a>
        <span aria-hidden="true">·</span>
        <a href="#/verify">Doğrula</a>
      </nav>
    </main>
  );
}
