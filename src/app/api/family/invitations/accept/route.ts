import { NextResponse } from "next/server";
import { JoinFamilyInputSchema } from "@/lib/family-contracts";
import {
  checkSoftRateLimit,
  PRIVATE_NO_STORE_HEADERS,
  rejectCrossOrigin,
} from "@/lib/server/sarvam/security";
import {
  extractBearerToken,
  getAuthenticatedUserId,
  isSupabaseConfigured,
  requirePrivateFamilyEnabled,
  supabaseUserFetch,
} from "@/lib/server/supabase/config";
import { hashInvitationToken } from "@/lib/server/supabase/invitations";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const flagError = requirePrivateFamilyEnabled();
  if (flagError) return flagError;
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const rateError = checkSoftRateLimit(request, "family-join", 8, 60_000);
  if (rateError) return rateError;

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Private family mode is not configured yet.", code: "CONFIG_MISSING", retryable: false },
      { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const jwt = extractBearerToken(request);
  const userId = await getAuthenticatedUserId(request);
  if (!jwt || !userId) {
    return NextResponse.json(
      { error: "Authentication required.", code: "AUTH_ERROR", retryable: false },
      { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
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

  const parsed = JoinFamilyInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check your invitation link and profile details.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const tokenHash = hashInvitationToken(parsed.data.token);
  const res = await supabaseUserFetch("/rest/v1/rpc/redeem_family_invitation", jwt, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      p_token_hash: tokenHash,
      p_display_name: parsed.data.displayName,
      p_relationship: parsed.data.relationship,
      p_preferred_locale: parsed.data.preferredLocale,
      p_simple_view: parsed.data.simpleView,
      p_avatar_key: parsed.data.avatarKey,
    }),
  });

  if (!res.ok) {
    return NextResponse.json(
      { error: "This invitation is expired, revoked, or already used.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const familyId = (await res.json()) as string;
  return NextResponse.json(
    { joined: true, familyId },
    { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
  );
}
