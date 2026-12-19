// #/verify — dosya doğrulama (işlev #8 PR'ında). Aynı sade tasarım dili:
// kâğıt zemin, mürekkep metin, kesikli bırakma alanı.
export default function VerifyPage({ mock }: { mock: boolean }) {
  return (
    <main className="page">
      <h1>Doğrula</h1>
      {mock && <span className="mock-badge">mock · ağsız prova</span>}
      <p>Video dosyasını buraya bırakın; mühür ve blok kodları denetlenir.</p>
      <div className="drop">Dosyayı buraya bırakın</div>
    </main>
  );
}
