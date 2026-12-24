/** Resize an image file in the browser to a square JPEG (no EXIF/location data survives the canvas). */
export async function resizeToJpeg(file: File, size = 256): Promise<{ blob: Blob; dataUrl: string }> {
  if (!file.type.startsWith("image/")) throw new Error("Lütfen bir görsel dosyası seç.");
  if (file.size > 8 * 1024 * 1024) throw new Error("Görsel 8 MB'tan küçük olmalı.");
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Görsel işlenemedi."))), "image/jpeg", 0.85));
  return { blob, dataUrl };
}
