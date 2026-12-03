// The banner picture on a restaurant's public page: one size rule for the demo and live screens.

export const BANNER_MAX_BYTES = 1024 * 1024;
export const BANNER_UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const BANNER_UPLOAD_MAX_BYTES = 8 * 1024 * 1024;
const LONGEST_SIDE = 1600;

export type BannerMime = "image/webp" | "image/jpeg";

/** What kind of picture these bytes really are, by their first bytes. Null for anything else. */
export function bannerMime(bytes: Uint8Array): BannerMime | null {
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (bytes.length > 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

export type BannerCheck = { ok: true; mime: BannerMime } | { ok: false; message: string };

/** Server check before a banner is stored. */
export function checkBannerFile(bytes: Uint8Array): BannerCheck {
  if (bytes.length === 0) return { ok: false, message: "Choose a picture and try again." };
  if (bytes.length > BANNER_MAX_BYTES) {
    return { ok: false, message: "That picture is too large after resizing. Try a smaller photo." };
  }
  const mime = bannerMime(bytes);
  if (!mime) return { ok: false, message: "The banner must be a real JPG or WebP picture." };
  return { ok: true, mime };
}

/** A problem with the chosen file before it is resized, or null. */
export function bannerUploadProblem(file: File): string | null {
  if (!BANNER_UPLOAD_TYPES.includes(file.type) || file.size > BANNER_UPLOAD_MAX_BYTES) {
    return "Choose a JPG, PNG or WebP photo no larger than 8 MB.";
  }
  return null;
}

/** Shrink a photo in the browser to at most 1600 pixels wide or tall, as WebP (or JPEG where WebP is not available). */
export async function shrinkBanner(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, LONGEST_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot resize pictures. Try another browser.");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const encode = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  for (const quality of [0.82, 0.7, 0.55]) {
    let blob = await encode("image/webp", quality);
    if (!blob || blob.type !== "image/webp") blob = await encode("image/jpeg", quality);
    if (blob && blob.size <= BANNER_MAX_BYTES) return blob;
  }
  throw new Error("That picture is too large after resizing. Try a smaller photo.");
}

/** A blob as a data link, for the demo and for previews. */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read this picture."));
    reader.onerror = () => reject(new Error("Could not read this picture."));
    reader.readAsDataURL(blob);
  });
}
