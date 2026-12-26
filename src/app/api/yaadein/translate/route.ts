import { NextResponse } from "next/server";
import { z } from "zod";
import { SupportedLocaleSchema } from "@/lib/contracts";
import {
  PRIVATE_NO_STORE_HEADERS,
  checkSoftRateLimit,
  rejectCrossOrigin,
} from "@/lib/server/sarvam/security";
import { SarvamApiError, isSarvamConfigured } from "@/lib/server/sarvam/client";
import {
  detectScriptLocale,
  translateWithMayura,
} from "@/lib/server/sarvam/translate";

export const runtime = "nodejs";
export const maxDuration = 30;

const YaadeinTranslateSchema = z.object({
  text: z.string().min(1).max(4000),
  sourceLanguage: SupportedLocaleSchema.optional(),
  targetLanguage: SupportedLocaleSchema,
});

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;

  const rateError = checkSoftRateLimit(request, "yaadein-translate", 20, 60_000);
  if (rateError) return rateError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const parsed = YaadeinTranslateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide valid text and language.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const trimmed = parsed.data.text.trim();
  const detected = detectScriptLocale(trimmed);
  const sourceLanguage =
    parsed.data.sourceLanguage ??
    (detected === "unknown" ? parsed.data.targetLanguage : detected);

  if (sourceLanguage === parsed.data.targetLanguage) {
    return NextResponse.json(
      {
        translatedText: trimmed,
        sourceLanguage,
        targetLanguage: parsed.data.targetLanguage,
        modelId: "mayura:v1",
        skipped: true,
        chunkCount: 0,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  if (!isSarvamConfigured()) {
    return NextResponse.json(
      {
        error: "Translation is not configured on this server.",
        code: "CONFIG_MISSING",
        retryable: false,
      },
      { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  try {
    const result = await translateWithMayura({
      text: trimmed,
      sourceLanguage,
      targetLanguage: parsed.data.targetLanguage,
      maxChunks: 6,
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
        error: "Could not translate this memory right now.",
        code: "UPSTREAM_ERROR",
        retryable: true,
      },
      { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
