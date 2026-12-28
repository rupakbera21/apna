import { NextResponse } from "next/server";
import { NarrateRequestSchema } from "@/lib/contracts";
import { SarvamApiError } from "@/lib/server/sarvam/client";
import { narrateWithBulbul } from "@/lib/server/sarvam/narrate";
import {
  checkSoftRateLimit,
  PRIVATE_NO_STORE_HEADERS,
  rejectCrossOrigin,
} from "@/lib/server/sarvam/security";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;

  const rateError = checkSoftRateLimit(request, "narrate", 20, 60_000);
  if (rateError) return rateError;

  try {
    const body: unknown = await request.json();
    const parsed = NarrateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid narration request payload.",
          code: "BAD_REQUEST",
          retryable: false,
        },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const result = await narrateWithBulbul({
      text: parsed.data.text,
      languageCode: parsed.data.languageCode,
      actorId: parsed.data.actorId,
      voiceFamily: parsed.data.voiceFamily,
      deliveryTone: parsed.data.deliveryTone,
      isMixedSource: parsed.data.isMixedSource,
      speaker: parsed.data.speaker,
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
        error: "Could not generate narration audio right now.",
        code: "UPSTREAM_ERROR",
        retryable: true,
      },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
