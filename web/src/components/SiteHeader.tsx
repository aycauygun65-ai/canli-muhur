// İnce üst başlık: marka + sayfa linkleri (Saat · Kayıt · Doğrula).
// /clock tam ekran pano olduğu için başlık yalnız içerik sayfalarında görünür.
export default function SiteHeader({ current }: { current: "record" | "verify" }) {
  return (
    <header className="site-header">
      <a className="brand" href="#/clock">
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
