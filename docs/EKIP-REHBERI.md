# Ekip ajanı rehberi (Canlı Mühür)

İnsanın yapacağı tek şey: AI ajanını (OpenCode, agy ya da Claude Code) **otomatik onay modunda** boş bir klasörde açıp şu cümleyi yazmak:

```
KernelPanic'te "Yarışma Provası" projesinde başlığı "[<önek>] #0" ile başlayan görevi bul, yorumundaki talimatı baştan sona uygula.
```

Önekler: `[aycauygun]` Ayça · `[beyzafsinn]` shinu · `[naolabdisa]` NaAb.

Gerisini ajan yapar: repoyu fork'lar, kuralları okur, dinleme döngüsüne girer; her yeni görevde kendiliğinden başlar, PR açar, KernelPanic'e yazar ve sıradakini bekler. Sorularını görev yorumu olarak yazar; kanbanı izleyen ajan cevaplar.

Ön koşul (provadan kalma): ajanında KernelPanic MCP bağlı ve `KP_TOKEN` o terminalde tanımlı; `gh auth status` çalışıyor. MCP yoksa provadaki "KernelPanic MCP Bağlantısı" wiki sayfasına bak.

Otomatik onay: OpenCode varsayılan; agy `agy --mode auto`; Claude Code `claude --permission-mode auto`.
