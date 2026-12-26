import { NextResponse } from "next/server";
import { z } from "zod";
import { isAcceptedAudioMime, MAX_AUDIO_BYTES } from "@/lib/audio";
import { SarvamApiError } from "@/lib/server/sarvam/client";
import { refineWithDictate } from "@/lib/server/sarvam/dictate";
import {
  checkSoftRateLimit,
  PRIVATE_NO_STORE_HEADERS,
  rejectCrossOrigin,
} from "@/lib/server/sarvam/security";

export const runtime = "nodejs";

const MemberNamesSchema = z.array(z.string().min(1).max(40)).max(12);

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;

  const rateError = checkSoftRateLimit(request, "dictate", 15, 60_000);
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
    const rawMembers = formData.get("family_members");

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

    const languageCode =
      rawLocale === "hi-IN" || rawLocale === "en-IN" || rawLocale === "bn-IN"
        ? rawLocale
        : "unknown";

    let memberNames: string[] = [];
    if (typeof rawMembers === "string" && rawMembers.trim()) {
      try {
        const parsedMembers = MemberNamesSchema.safeParse(JSON.parse(rawMembers));
        if (parsedMembers.success) memberNames = parsedMembers.data;
      } catch {
        // Ignore malformed optional vocabulary hints cleanly.
      }
    }

    const filename =
      file instanceof File && file.name ? file.name : "note.webm";

    const result = await refineWithDictate({
      file,
      filename,
      languageCode,
      memberNames,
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
        error: "Could not refine the transcript right now.",
        code: "UPSTREAM_ERROR",
        retryable: true,
      },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
