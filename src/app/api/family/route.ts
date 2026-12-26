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
  supabaseServiceFetch,
  supabaseUserFetch,
} from "@/lib/server/supabase/config";

export const runtime = "nodejs";

export async function GET(request: Request) {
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
    supabaseUserFetch(`/rest/v1/families?id=eq.${encodeURIComponent(familyId)}&select=id,name,created_by,created_at`, jwt),
    supabaseUserFetch(`/rest/v1/family_members?family_id=eq.${encodeURIComponent(familyId)}&status=eq.active&select=id,family_id,user_id,role,status,display_name,relationship,preferred_locale,simple_view,avatar_key,joined_at`, jwt),
  ]);

  const families = familyRes.ok ? ((await familyRes.json()) as unknown[]) : [];
  const members = membersRes.ok ? ((await membersRes.json()) as unknown[]) : [];

  return NextResponse.json(
    { family: families[0] ?? null, members },
    { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
  );
}

export async function POST(request: Request) {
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

  // Create family under authenticated user's JWT (RLS enforces created_by = auth.uid())
  const famRes = await supabaseUserFetch("/rest/v1/families", jwt, {
    method: "POST",
    headers: { "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify({ name: parsed.data.familyName, created_by: userId }),
  });

  if (!famRes.ok) {
    return NextResponse.json(
      { error: "Could not create your family right now.", code: "UPSTREAM_ERROR", retryable: true },
      { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const created = (await famRes.json()) as Array<{ id: string; name: string; created_by: string; created_at: string }>;
  const family = created[0];
  if (!family?.id) {
    return NextResponse.json(
      { error: "Could not create your family right now.", code: "UPSTREAM_ERROR", retryable: true },
      { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  // Insert owner membership server-side; roll back family if membership insert fails
  const memRes = await supabaseServiceFetch("/rest/v1/family_members", {
    method: "POST",
    headers: { "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify({
      family_id: family.id,
      user_id: userId,
      role: "owner",
      status: "active",
      display_name: parsed.data.displayName,
      relationship: parsed.data.relationship,
      preferred_locale: parsed.data.preferredLocale,
      simple_view: parsed.data.simpleView,
      avatar_key: parsed.data.avatarKey,
    }),
  });

  if (!memRes.ok) {
    await supabaseServiceFetch(`/rest/v1/families?id=eq.${encodeURIComponent(family.id)}`, {
      method: "DELETE",
    });
    return NextResponse.json(
      { error: "Could not initialize family membership.", code: "UPSTREAM_ERROR", retryable: true },
      { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const members = (await memRes.json()) as unknown[];
  return NextResponse.json(
    { family, member: members[0] ?? null },
    { status: 201, headers: PRIVATE_NO_STORE_HEADERS }
  );
}
