/**
 * Browser-side image compression before upload.
 * Resizes so the longest side is at most `maxPx`, fixes phone-camera
 * rotation, and re-encodes as JPEG. Runs only in the browser.
 */
export async function compressImage(file: File, maxPx: number, quality = 0.82): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This image format can't be read here. Use a JPG or PNG (iPhone: Settings → Camera → Formats → Most Compatible).");
  }

  const scale = Math.min(1, maxPx / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image compression isn't supported in this browser.");
  ctx.fillStyle = "#ffffff"; // transparent PNGs get a white background in JPEG
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) throw new Error("Couldn't compress the image.");
  // If the original was already a small JPEG, keep whichever is smaller.
  return file.type === "image/jpeg" && file.size <= blob.size ? file : blob;
}
