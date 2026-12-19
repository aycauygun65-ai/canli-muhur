// #/clock — tam ekran blok saati. Sonraki adım: lib/blocks.ts watchHeads(onHead)
// ile Head{number,hash,code} akışını "#<number> · <code>" olarak basmak (INTERFACE.md).
export default function ClockPage({ mock }: { mock: boolean }) {
  return (
    <main>
      <h1>Blok Saati</h1>
      {mock && <p>(mock)</p>}
    </main>
  );
}
