import { NextResponse } from "next/server";
import { z } from "zod";
import { CreateInvitationInputSchema } from "@/lib/family-contracts";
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
import {
  buildExpiryIso,
  generateInvitationToken,
} from "@/lib/server/supabase/invitations";

export const runtime = "nodejs";

const RevokeSchema = z.object({ invitationId: z.string().uuid() });

export async function POST(request: Request) {
  const flagError = requirePrivateFamilyEnabled();
  if (flagError) return flagError;
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const rateError = checkSoftRateLimit(request, "family-invite", 10, 60_000);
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

  const parsed = CreateInvitationInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid invitation details.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const { rawToken, tokenHash } = generateInvitationToken();
  const expiresAt = buildExpiryIso(parsed.data.expiresInHours);

  // RLS ensures only an active family owner can insert invitations.
  const res = await supabaseUserFetch("/rest/v1/family_invitations", jwt, {
    method: "POST",
    headers: { "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify({
      family_id: parsed.data.familyId,
      created_by: userId,
      token_hash: tokenHash,
      intended_label: parsed.data.intendedLabel ?? null,
      expires_at: expiresAt,
    }),
  });

  if (!res.ok) {
    return NextResponse.json(
      { error: "Only the family owner can create invitations.", code: "AUTH_ERROR", retryable: false },
      { status: res.status === 403 ? 403 : 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const rows = (await res.json()) as Array<{ id: string; expires_at: string }>;
  const invite = rows[0];
  const origin = new URL(request.url).origin;

  return NextResponse.json(
    {
      invitationId: invite?.id ?? null,
      expiresAt: invite?.expires_at ?? expiresAt,
      // Returned ONCE; only the SHA-256 hash is stored in PostgreSQL.
      token: rawToken,
      inviteUrl: `${origin}/?invite=${encodeURIComponent(rawToken)}`,
    },
    { status: 201, headers: PRIVATE_NO_STORE_HEADERS }
  );
}

export async function DELETE(request: Request) {
  const flagError = requirePrivateFamilyEnabled();
  if (flagError) return flagError;
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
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

  const parsed = RevokeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid invitation ID.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const res = await supabaseUserFetch(
    `/rest/v1/family_invitations?id=eq.${encodeURIComponent(parsed.data.invitationId)}&redeemed_at=is.null`,
    jwt,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ revoked_at: new Date().toISOString() }),
    }
  );

  if (!res.ok) {
    return NextResponse.json(
      { error: "Could not revoke invitation.", code: "UPSTREAM_ERROR", retryable: true },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    { revoked: true },
    { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
  );
}
