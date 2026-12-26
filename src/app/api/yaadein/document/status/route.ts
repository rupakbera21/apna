import { NextResponse } from "next/server";
import {
  PRIVATE_NO_STORE_HEADERS,
  checkSoftRateLimit,
  rejectCrossOrigin,
} from "@/lib/server/sarvam/security";
import { SarvamApiError } from "@/lib/server/sarvam/client";
import {
  pollDocumentAiJob,
  verifyDocumentJobHandle,
} from "@/lib/server/sarvam/document-ai";

export const runtime = "nodejs";
export const maxDuration = 30;

function readScopeCookie(request: Request): string | null {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const match = cookieHeader.match(/(?:^|;\s*)apna_doc_scope=([a-f0-9-]{16,64})/i);
  return match?.[1] ?? null;
}

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;

  const rateError = checkSoftRateLimit(request, "yaadein-doc-poll", 60, 60_000);
  if (rateError) return rateError;

  const scopeId = readScopeCookie(request);
  if (!scopeId) {
    return NextResponse.json(
      { error: "Session expired. Please start reading the page again.", code: "AUTH_ERROR", retryable: false },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  let body: { handle?: string };
  try {
    body = (await request.json()) as { handle?: string };
  } catch {
    return NextResponse.json(
      { error: "Invalid request body.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  if (!body.handle || typeof body.handle !== "string") {
    return NextResponse.json(
      { error: "Missing document job handle.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const verified = verifyDocumentJobHandle(body.handle, scopeId);
  if (!verified) {
    return NextResponse.json(
      {
        error: "This reading session is invalid or expired. Please upload the page again.",
        code: "AUTH_ERROR",
        retryable: false,
      },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  try {
    const status = await pollDocumentAiJob(verified);
    return NextResponse.json(status, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    if (err instanceof SarvamApiError) {
      return NextResponse.json(err.toResponseBody(), {
        status: err.status,
        headers: PRIVATE_NO_STORE_HEADERS,
      });
    }
    return NextResponse.json(
      {
        error: "Could not check reading progress right now. Please try again.",
        code: "UPSTREAM_ERROR",
        retryable: true,
      },
      { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
