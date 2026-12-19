// İnce üst başlık: marka + sayfa linkleri (Saat · Kayıt · Doğrula).
// /clock tam ekran pano olduğu için başlık yalnız içerik sayfalarında görünür.
export default function SiteHeader({ current }: { current: "record" | "verify" }) {
  return (
    <header className="site-header">
      <a className="brand" href="#/clock">
        <svg className="brand-mark" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <rect x="7" y="7" width="3.4" height="3.4" fill="currentColor" />
          <rect x="13.6" y="7" width="3.4" height="3.4" fill="currentColor" opacity="0.65" />
          <rect x="7" y="13.6" width="3.4" height="3.4" fill="currentColor" opacity="0.65" />
          <rect x="13.6" y="13.6" width="3.4" height="3.4" fill="currentColor" />
        </svg>
        Canlı Mühür
      </a>
      <nav className="site-nav" aria-label="Sayfalar">
        <a href="#/clock">Saat</a>
        <a href="#/record" aria-current={current === "record" ? "page" : undefined}>
          Kayıt
        </a>
        <a href="#/verify" aria-current={current === "verify" ? "page" : undefined}>
          Doğrula
        </a>
      </nav>
    </header>
  );
}
