import { NextResponse } from "next/server";
import {
  PRIVATE_NO_STORE_HEADERS,
  checkSoftRateLimit,
  rejectCrossOrigin,
} from "@/lib/server/sarvam/security";
import { SarvamApiError, isSarvamConfigured } from "@/lib/server/sarvam/client";
import { analyzePhotoWithGemma4 } from "@/lib/server/sarvam/vision";
import { MAX_IMAGE_BYTES } from "@/lib/yaadein-contracts";
import { validateImageSignature } from "@/lib/yaadein-selectors";

export const runtime = "nodejs";
export const maxDuration = 45;

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;

  const rateError = checkSoftRateLimit(request, "yaadein-photo", 12, 60_000);
  if (rateError) return rateError;

  if (!isSarvamConfigured()) {
    return NextResponse.json(
      {
        error: "Photo analysis is not configured on this server. You can enter your own description.",
        code: "CONFIG_MISSING",
        retryable: false,
      },
      { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart upload.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const file = form.get("file");
  const rawLang = form.get("languageCode");
  const languageCode: "en-IN" | "hi-IN" = rawLang === "hi-IN" ? "hi-IN" : "en-IN";

  if (!(file instanceof File) || file.size <= 0) {
    return NextResponse.json(
      { error: "Please attach a JPEG or PNG photo.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      {
        error: "Photo is too large (max 3 MB after resizing). Please choose a smaller image.",
        code: "BAD_REQUEST",
        retryable: false,
      },
      { status: 413, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const verifiedMime = validateImageSignature(bytes);
  if (!verifiedMime) {
    return NextResponse.json(
      {
        error: "Only static JPEG or PNG images are supported.",
        code: "BAD_REQUEST",
        retryable: false,
      },
      { status: 415, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  try {
    const result = await analyzePhotoWithGemma4({
      imageBytes: bytes,
      mimeType: verifiedMime,
      languageCode,
    });
    return NextResponse.json(result, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    if (err instanceof SarvamApiError) {
      return NextResponse.json(err.toResponseBody(), {
        status: err.status,
        headers: PRIVATE_NO_STORE_HEADERS,
      });
    }
    return NextResponse.json(
      {
        error: "Could not analyze the photo right now. You can enter your own description.",
        code: "UPSTREAM_ERROR",
        retryable: true,
      },
      { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
