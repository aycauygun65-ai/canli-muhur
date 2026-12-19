/**
 * Tek kaynak blok kodu üreticisi (/clock ve /verify aynı fonksiyonu kullanır).
 * Format: blockhash(N) hex değerinin ilk 4 karakteri, büyük harf (ör. "7F3A").
 */
export function blockCode(hash: `0x${string}`): string {
  const clean = hash.startsWith("0x") || hash.startsWith("0X") ? hash.slice(2) : hash;
  if (clean.length < 4) {
    throw new Error(`Geçersiz blok hash değeri: ${hash}`);
  }
  return clean.slice(0, 4).toUpperCase();
}
