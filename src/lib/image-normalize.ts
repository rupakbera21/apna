import { MAX_IMAGE_BYTES } from "./yaadein-contracts";
import { validateIncomingImageFile } from "./yaadein-selectors";

export interface NormalizedImageResult {
  blob: Blob;
  previewUrl: string;
  mimeType: "image/jpeg" | "image/png";
  width: number;
  height: number;
}

/**
 * Safely decodes, strips EXIF/GPS metadata (via clean canvas redraw),
 * downscales the longest edge to 1600px, and returns a normalized JPEG/PNG
 * blob under 3 MiB.
 */
export async function normalizeImageForUpload(
  file: File,
  maxEdge: number = 1600
): Promise<{ ok: true; data: NormalizedImageResult } | { ok: false; error: string }> {
  const check = validateIncomingImageFile(file);
  if (!check.ok) {
    return { ok: false, error: check.error ?? "Unsupported image file." };
  }

  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return {
      ok: false,
      error: "We couldn’t open that image. Please try another JPEG or PNG photo.",
    };
  }

  try {
    const srcW = bitmap.width;
    const srcH = bitmap.height;
    if (srcW <= 0 || srcH <= 0 || srcW * srcH > 40_000_000) {
      return {
        ok: false,
        error: "That image’s dimensions are too large. Please choose a smaller photo.",
      };
    }

    const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { ok: false, error: "Could not prepare the image in this browser." };
    }
    // White fill ensures transparent PNGs stay legible when re-encoded as JPEG
    ctx.fillStyle = "#FFFAF1";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);

    let quality = 0.86;
    let blob: Blob | null = null;
    while (quality >= 0.55) {
      blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", quality)
      );
      if (blob && blob.size <= MAX_IMAGE_BYTES) break;
      quality -= 0.12;
    }

    if (!blob || blob.size > MAX_IMAGE_BYTES) {
      return {
        ok: false,
        error: "Could not compress this image below 3 MB. Try cropping closer or choosing a smaller photo.",
      };
    }

    const previewUrl = URL.createObjectURL(blob);
    return {
      ok: true,
      data: {
        blob,
        previewUrl,
        mimeType: "image/jpeg",
        width,
        height,
      },
    };
  } finally {
    bitmap.close();
  }
}
