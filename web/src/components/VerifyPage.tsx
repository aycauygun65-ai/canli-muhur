// #/verify — dosya doğrulama. Sonraki adım: lib/hash.ts sha256File ->
// lib/verify.ts verifySeal ile yeşil (aralık + expected listesi) / kırmızı (INTERFACE.md).
export default function VerifyPage({ mock }: { mock: boolean }) {
  return (
    <main>
      <h1>Doğrula</h1>
      {mock && <p>(mock)</p>}
    </main>
  );
}
