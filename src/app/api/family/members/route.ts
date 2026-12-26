import { NextResponse } from "next/server";
import { z } from "zod";
import { ActorIdSchema, SupportedLocaleSchema } from "@/lib/contracts";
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

export const runtime = "nodejs";

const RemoveMemberSchema = z.object({
  familyId: z.string().uuid(),
  targetUserId: z.string().uuid(),
});

const UpdateSelfPrefsSchema = z.object({
  familyId: z.string().uuid(),
  displayName: z.string().trim().min(1).max(60).optional(),
  relationship: z.string().trim().min(1).max(40).optional(),
  preferredLocale: SupportedLocaleSchema.optional(),
  simpleView: z.boolean().optional(),
  avatarKey: ActorIdSchema.optional(),
});

export async function PATCH(request: Request) {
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

  const parsed = UpdateSelfPrefsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid profile preferences.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  // Only legitimate personal preferences are forwarded; admin fields stay protected by trigger + RLS.
  const patch: Record<string, unknown> = {};
  if (parsed.data.displayName !== undefined) patch.display_name = parsed.data.displayName;
  if (parsed.data.relationship !== undefined) patch.relationship = parsed.data.relationship;
  if (parsed.data.preferredLocale !== undefined) patch.preferred_locale = parsed.data.preferredLocale;
  if (parsed.data.simpleView !== undefined) patch.simple_view = parsed.data.simpleView;
  if (parsed.data.avatarKey !== undefined) patch.avatar_key = parsed.data.avatarKey;

  const res = await supabaseUserFetch(
    `/rest/v1/family_members?family_id=eq.${encodeURIComponent(parsed.data.familyId)}&user_id=eq.${encodeURIComponent(userId)}&status=eq.active`,
    jwt,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify(patch),
    }
  );
  if (!res.ok) {
    return NextResponse.json(
      { error: "Could not update profile preferences.", code: "UPSTREAM_ERROR", retryable: true },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
  return NextResponse.json(
    { updated: true },
    { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
  );
}

export async function DELETE(request: Request) {
  const flagError = requirePrivateFamilyEnabled();
  if (flagError) return flagError;
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const rateError = checkSoftRateLimit(request, "family-member-remove", 10, 60_000);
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

  const parsed = RemoveMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid membership removal request.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const res = await supabaseUserFetch("/rest/v1/rpc/remove_family_member", jwt, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      p_family_id: parsed.data.familyId,
      p_target_user_id: parsed.data.targetUserId,
    }),
  });

  if (!res.ok) {
    return NextResponse.json(
      { error: "Not authorised to remove this member.", code: "AUTH_ERROR", retryable: false },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    { removed: Boolean(await res.json()) },
    { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
  );
}
