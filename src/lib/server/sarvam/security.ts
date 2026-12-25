import { NextResponse } from "next/server";

export const PRIVATE_NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
} as const;

export const ALLOWED_BULBUL_SPEAKERS = new Set([
  "kavya_hi_conversational",
  "simran_en_customer",
  "ishita_hi_devotional",
  "shubh_enhi_ads",
]);

/**
 * Lightweight same-origin guard for mutating API routes.
 * Allows server-to-server calls without an Origin header (e.g. local smoke
 * tests) and rejects explicit cross-origin browser requests.
 */
export function rejectCrossOrigin(request: Request): NextResponse | null {
  const origin = request.headers.get("origin");
  if (!origin) return null;

  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return null;

  try {
    const originHost = new URL(origin).host;
    if (originHost.toLowerCase() !== host.toLowerCase()) {
      return NextResponse.json(
        {
          error: "Cross-origin requests are not allowed.",
          code: "BAD_REQUEST",
          retryable: false,
        },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
  } catch {
    return NextResponse.json(
      {
        error: "Invalid request origin.",
        code: "BAD_REQUEST",
        retryable: false,
      },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  return null;
}

/**
 * Validates that a decoded audio buffer starts with a valid RIFF/WAVE header.
 */
export function isValidWavBuffer(bytes: Buffer): boolean {
  return (
    bytes.length > 44 &&
    bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
    bytes.subarray(8, 12).toString("ascii") === "WAVE"
  );
}

// Best-effort in-process limiter (defense-in-depth only; production serverless
// rate limits should also be enforced via Vercel Firewall rules).
const buckets = new Map<string, { count: number; resetAt: number }>();

export function checkSoftRateLimit(
  request: Request,
  routeKey: string,
  maxRequests: number = 25,
  windowMs: number = 60_000
): NextResponse | null {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || "local";
  const key = `${routeKey}:${ip}`;
  const now = Date.now();

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }

  if (existing.count >= maxRequests) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((existing.resetAt - now) / 1000)
    );
    return NextResponse.json(
      {
        error: "Too many requests. Please wait a moment and try again.",
        code: "RATE_LIMITED",
        retryable: true,
        retryAfterSec,
      },
      {
        status: 429,
        headers: {
          ...PRIVATE_NO_STORE_HEADERS,
          "Retry-After": String(retryAfterSec),
        },
      }
    );
  }

  existing.count += 1;
  return null;
}
