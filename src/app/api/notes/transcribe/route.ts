import { NextResponse } from "next/server";
import { isAcceptedAudioMime, MAX_AUDIO_BYTES } from "@/lib/audio";
import { normalizeLocaleTag } from "@/lib/languages";
import { SarvamApiError } from "@/lib/server/sarvam/client";
import { transcribeWithSaaras } from "@/lib/server/sarvam/transcribe";
import {
  checkSoftRateLimit,
  PRIVATE_NO_STORE_HEADERS,
  rejectCrossOrigin,
} from "@/lib/server/sarvam/security";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;

  const rateError = checkSoftRateLimit(request, "transcribe", 15, 60_000);
  if (rateError) return rateError;

  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("multipart/form-data")) {
      return NextResponse.json(
        {
          error: "Expected multipart/form-data with an audio file.",
          code: "BAD_REQUEST",
          retryable: false,
        },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const rawLocale = formData.get("language_code");

    if (!(file instanceof Blob) || file.size === 0) {
      return NextResponse.json(
        {
          error: "Please record or attach a non-empty audio clip.",
          code: "BAD_REQUEST",
          retryable: false,
        },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    if (file.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        {
          error: "Audio clip is too large. Please keep it under 30 seconds.",
          code: "BAD_REQUEST",
          retryable: false,
        },
        { status: 413, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    if (!isAcceptedAudioMime(file.type)) {
      return NextResponse.json(
        {
          error: `Unsupported audio format (${file.type || "unknown"}).`,
          code: "BAD_REQUEST",
          retryable: false,
        },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const languageCode = normalizeLocaleTag(rawLocale) ?? "unknown";

    const filename =
      file instanceof File && file.name ? file.name : "note.webm";

    const result = await transcribeWithSaaras({
      file,
      filename,
      languageCode,
    });

    return NextResponse.json(result, {
      status: 200,
      headers: PRIVATE_NO_STORE_HEADERS,
    });
  } catch (error) {
    if (error instanceof SarvamApiError) {
      return NextResponse.json(error.toResponseBody(), {
        status: error.status,
        headers: PRIVATE_NO_STORE_HEADERS,
      });
    }
    return NextResponse.json(
      {
        error: "Could not transcribe the recording right now.",
        code: "UPSTREAM_ERROR",
        retryable: true,
      },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
