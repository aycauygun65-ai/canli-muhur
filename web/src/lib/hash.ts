/**
 * Verilen Blob/File içeriğinin SHA-256 özetini 0x önekli 32-byte hex olarak döner.
 */
export async function sha256File(file: Blob): Promise<`0x${string}`> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  const bytes = new Uint8Array(digest);
  let hex = "0x";
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex as `0x${string}`;
}
