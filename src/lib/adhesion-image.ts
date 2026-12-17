export async function photoToJpegDataUrl(file: File, maxSide = 700, quality = 0.86): Promise<string> {
  if (!file || !file.type.startsWith("image/")) throw new Error("Sélectionnez une photo au format image.");
  if (file.size > 10 * 1024 * 1024) throw new Error("La photo dépasse la limite de 10 Mo.");
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Préparation de la photo impossible.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", quality);
  } catch (error) {
    throw new Error(error instanceof Error ? "Photo non lisible sur cet appareil : " + error.message : "Photo non lisible sur cet appareil. Choisissez un fichier JPEG ou PNG.");
  } finally {
    bitmap?.close();
  }
}
