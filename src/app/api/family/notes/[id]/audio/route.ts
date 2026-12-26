import { NextResponse } from "next/server";
import { z } from "zod";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/server/sarvam/security";
import {
  extractBearerToken,
  getAuthenticatedUserId,
  isSupabaseConfigured,
  requirePrivateFamilyEnabled,
  supabaseServiceFetch,
  supabaseUserFetch,
} from "@/lib/server/supabase/config";

export const runtime = "nodejs";

const NoteIdSchema = z.string().uuid();

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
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

  const { id } = await context.params;
  if (!NoteIdSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: "Invalid note ID.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  // First verify caller can read this note under RLS (sender or intended recipient ONLY).
  const noteRes = await supabaseUserFetch(
    `/rest/v1/voice_notes?id=eq.${encodeURIComponent(id)}&withdrawn_at=is.null&select=id,audio_object_path,audio_mime_type`,
    jwt
  );
  if (!noteRes.ok) {
    return NextResponse.json(
      { error: "Could not verify access.", code: "UPSTREAM_ERROR", retryable: true },
      { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const rows = (await noteRes.json()) as Array<{
    audio_object_path: string | null;
    audio_mime_type: string | null;
  }>;
  const note = rows[0];
  if (!note) {
    return NextResponse.json(
      { error: "Note not found or access denied.", code: "AUTH_ERROR", retryable: false },
      { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
  if (!note.audio_object_path) {
    return NextResponse.json(
      { error: "This note has no original recording.", code: "BAD_REQUEST", retryable: false },
      { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  // Short-lived 120-second signed URL (never permanent public link).
  const signRes = await supabaseServiceFetch(
    `/storage/v1/object/sign/family-audio/${note.audio_object_path}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ expiresIn: 120 }),
    }
  );
  if (!signRes.ok) {
    return NextResponse.json(
      { error: "Could not prepare audio link.", code: "UPSTREAM_ERROR", retryable: true },
      { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const signed = (await signRes.json()) as { signedURL?: string };
  if (!signed.signedURL) {
    return NextResponse.json(
      { error: "Could not prepare audio link.", code: "UPSTREAM_ERROR", retryable: true },
      { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "") ?? "";
  return NextResponse.json(
    {
      signedUrl: `${base}/storage/v1${signed.signedURL}`,
      mimeType: note.audio_mime_type ?? "audio/webm",
      expiresInSec: 120,
    },
    { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
  );
}
