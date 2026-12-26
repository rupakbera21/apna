import { NextResponse } from "next/server";
import { z } from "zod";
import {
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

const NoteIdSchema = z.string().uuid();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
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

  const { id } = await context.params;
  if (!NoteIdSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: "Invalid note ID.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const res = await supabaseUserFetch("/rest/v1/rpc/mark_voice_note_read", jwt, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ p_note_id: id }),
  });

  if (!res.ok) {
    return NextResponse.json(
      { error: "Could not mark note as read.", code: "UPSTREAM_ERROR", retryable: true },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    { read: Boolean(await res.json()) },
    { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
  );
}
