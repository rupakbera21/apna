import { NextResponse } from "next/server";
import { EditionRequestSchema } from "@/lib/contracts";
import { SarvamApiError } from "@/lib/server/sarvam/client";
import { generateEditionWithSarvam105B } from "@/lib/server/sarvam/edition";
import {
  checkSoftRateLimit,
  PRIVATE_NO_STORE_HEADERS,
  rejectCrossOrigin,
} from "@/lib/server/sarvam/security";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;

  const rateError = checkSoftRateLimit(request, "edition", 20, 60_000);
  if (rateError) return rateError;

  try {
    const body: unknown = await request.json();
    const parsed = EditionRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid edition request payload.",
          code: "BAD_REQUEST",
          retryable: false,
        },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const {
      summary,
      modelId,
      usedModels,
      translatedCount,
      speakerId,
      sourceLocales,
      retryCount,
    } = await generateEditionWithSarvam105B(parsed.data);

    return NextResponse.json(
      {
        id: `edition-${Date.now()}`,
        familyId: parsed.data.familyId,
        ...summary,
        sourceRevisions: parsed.data.notes.map((n) => n.id),
        createdAt: new Date().toISOString(),
        isLiveModel: true,
        modelId,
        speakerId,
        usedModels,
        translatedCount,
        sourceLocales,
        retryCount,
        isLiveAudio: false,
      },
      { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (error) {
    if (error instanceof SarvamApiError) {
      return NextResponse.json(error.toResponseBody(), {
        status: error.status,
        headers: PRIVATE_NO_STORE_HEADERS,
      });
    }
    return NextResponse.json(
      {
        error: "Could not build the radio edition right now.",
        code: "UPSTREAM_ERROR",
        retryable: true,
      },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
