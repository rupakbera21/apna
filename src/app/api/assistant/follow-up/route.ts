import { NextResponse } from "next/server";
import { FollowUpApiRequestSchema } from "@/lib/assistant-contracts";
import {
  PRIVATE_NO_STORE_HEADERS,
  checkSoftRateLimit,
  rejectCrossOrigin,
} from "@/lib/server/sarvam/security";
import { SarvamApiError, isSarvamConfigured } from "@/lib/server/sarvam/client";
import { analyzeFollowUpWithPrism } from "@/lib/server/sarvam/follow-up";

export const runtime = "nodejs";
export const maxDuration = 35;

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;

  const rateError = checkSoftRateLimit(request, "assistant-follow-up", 15, 60_000);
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

  const parsed = FollowUpApiRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid follow-up request.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  if (!isSarvamConfigured()) {
    return NextResponse.json(
      {
        error: "Assistant analysis is not configured on this server.",
        code: "CONFIG_MISSING",
        retryable: false,
      },
      { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  try {
    const result = await analyzeFollowUpWithPrism(parsed.data);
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
        error: "Could not analyse this update right now.",
        code: "UPSTREAM_ERROR",
        retryable: true,
      },
      { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
