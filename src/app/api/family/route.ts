import { NextResponse } from "next/server";
import { CreateFamilyInputSchema } from "@/lib/family-contracts";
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

export async function GET(request: Request) {
  const flagError = requirePrivateFamilyEnabled();
  if (flagError) return flagError;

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

  const membershipsRes = await supabaseUserFetch(
    `/rest/v1/family_members?user_id=eq.${encodeURIComponent(userId)}&status=eq.active&select=family_id,role,display_name,relationship,preferred_locale,simple_view,avatar_key`,
    jwt
  );
  if (!membershipsRes.ok) {
    return NextResponse.json(
      { error: "Could not load family membership.", code: "UPSTREAM_ERROR", retryable: true },
      { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const memberships = (await membershipsRes.json()) as Array<{ family_id: string }>;
  if (memberships.length === 0) {
    return NextResponse.json(
      { family: null, members: [] },
      { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const familyId = memberships[0].family_id;
  const [familyRes, membersRes] = await Promise.all([
    supabaseUserFetch(
      `/rest/v1/families?id=eq.${encodeURIComponent(familyId)}&select=id,name,created_by,created_at`,
      jwt
    ),
    supabaseUserFetch(
      `/rest/v1/family_members?family_id=eq.${encodeURIComponent(familyId)}&status=eq.active&select=id,family_id,user_id,role,status,display_name,relationship,preferred_locale,simple_view,avatar_key,joined_at`,
      jwt
    ),
  ]);

  const families = familyRes.ok ? ((await familyRes.json()) as unknown[]) : [];
  const members = membersRes.ok ? ((await membersRes.json()) as unknown[]) : [];

  return NextResponse.json(
    { family: families[0] ?? null, members },
    { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
  );
}

export async function POST(request: Request) {
  const flagError = requirePrivateFamilyEnabled();
  if (flagError) return flagError;
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const rateError = checkSoftRateLimit(request, "family-create", 6, 60_000);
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

  const parsed = CreateFamilyInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check family name and profile details.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  // Atomic transaction via RPC: creates family + owner membership together (zero orphans).
  const rpcRes = await supabaseUserFetch("/rest/v1/rpc/create_family_with_owner", jwt, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      p_family_name: parsed.data.familyName,
      p_display_name: parsed.data.displayName,
      p_relationship: parsed.data.relationship,
      p_preferred_locale: parsed.data.preferredLocale,
      p_simple_view: parsed.data.simpleView,
      p_avatar_key: parsed.data.avatarKey,
    }),
  });

  if (!rpcRes.ok) {
    return NextResponse.json(
      { error: "Could not create your family right now.", code: "UPSTREAM_ERROR", retryable: true },
      { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const rows = (await rpcRes.json()) as Array<{
    family_id: string;
    family_name: string;
    created_by: string;
    created_at: string;
    member_id: string;
  }>;
  const created = rows[0];
  if (!created?.family_id) {
    return NextResponse.json(
      { error: "Could not create your family right now.", code: "UPSTREAM_ERROR", retryable: true },
      { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    {
      family: {
        id: created.family_id,
        name: created.family_name,
        created_by: created.created_by,
        created_at: created.created_at,
      },
      memberId: created.member_id,
    },
    { status: 201, headers: PRIVATE_NO_STORE_HEADERS }
  );
}
