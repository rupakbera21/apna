import { NextResponse } from "next/server";
import { z } from "zod";
import {
  checkSoftRateLimit,
  PRIVATE_NO_STORE_HEADERS,
  rejectCrossOrigin,
} from "@/lib/server/sarvam/security";
import {
  getSupabaseConfig,
  requirePrivateFamilyEnabled,
} from "@/lib/server/supabase/config";

export const runtime = "nodejs";

const RefreshSchema = z.object({
  refreshToken: z.string().trim().min(10).max(512),
});

export async function POST(request: Request) {
  const flagError = requirePrivateFamilyEnabled();
  if (flagError) return flagError;
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const rateError = checkSoftRateLimit(request, "family-refresh", 15, 60_000);
  if (rateError) return rateError;

  const cfg = getSupabaseConfig();
  if (!cfg) {
    return NextResponse.json(
      { error: "Private family sign-in is not configured yet.", code: "CONFIG_MISSING", retryable: false },
      { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const parsed = RefreshSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid session refresh request.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: cfg.publishableKey,
    },
    body: JSON.stringify({ refresh_token: parsed.data.refreshToken }),
    cache: "no-store",
  });

  if (!res.ok) {
    return NextResponse.json(
      { error: "Your session expired. Please sign in again.", code: "AUTH_ERROR", retryable: false },
      { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    user?: { id?: string; email?: string };
  };

  if (!data.access_token || !data.user?.id) {
    return NextResponse.json(
      { error: "Unexpected refresh response.", code: "UPSTREAM_ERROR", retryable: true },
      { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? parsed.data.refreshToken,
      expiresIn: data.expires_in ?? 3600,
      user: { id: data.user.id, email: data.user.email ?? null },
    },
    { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
  );
}
