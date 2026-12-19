// #/record — kamera kaydı. Sonraki adım: kayıt başında son Head.number=startBlock;
// bitişte lib/hash.ts sha256File -> lib/seal.ts sealVideo makbuzu (INTERFACE.md).
export default function RecordPage({ mock }: { mock: boolean }) {
  return (
    <main>
      <h1>Kayıt</h1>
      {mock && <p>(mock)</p>}
    </main>
  );
}
