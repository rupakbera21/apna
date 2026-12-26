import { NextResponse } from "next/server";
import {
  PRIVATE_NO_STORE_HEADERS,
  rejectCrossOrigin,
} from "@/lib/server/sarvam/security";
import {
  extractBearerToken,
  getSupabaseConfig,
  requirePrivateFamilyEnabled,
} from "@/lib/server/supabase/config";

export const runtime = "nodejs";

/**
 * Signs out the caller's actual authenticated Supabase session server-side,
 * including sessions created via custom REST OTP verification.
 */
export async function POST(request: Request) {
  const flagError = requirePrivateFamilyEnabled();
  if (flagError) return flagError;
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;

  const cfg = getSupabaseConfig();
  if (!cfg) {
    return NextResponse.json(
      { error: "Private family sign-in is not configured yet.", code: "CONFIG_MISSING", retryable: false },
      { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const jwt = extractBearerToken(request);
  if (!jwt) {
    return NextResponse.json(
      { signedOut: true, remoteRevoked: false },
      { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  try {
    const res = await fetch(`${cfg.url}/auth/v1/logout`, {
      method: "POST",
      headers: {
        apikey: cfg.publishableKey,
        Authorization: `Bearer ${jwt}`,
      },
      cache: "no-store",
    });

    return NextResponse.json(
      { signedOut: true, remoteRevoked: res.ok },
      { status: res.ok ? 200 : 207, headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      {
        signedOut: false,
        remoteRevoked: false,
        error: "Could not reach authentication server to revoke session.",
      },
      { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
