import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { extensionForMimeType, isAcceptedAudioMime, MAX_AUDIO_BYTES } from "@/lib/audio";
import { SharePrivateNoteMetaSchema } from "@/lib/family-contracts";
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
  supabaseServiceFetch,
  supabaseUserFetch,
} from "@/lib/server/supabase/config";

export const runtime = "nodejs";

const DeleteNoteSchema = z.object({ noteId: z.string().uuid() });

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

  // RLS guarantees only non-withdrawn notes where caller is sender OR recipient are returned.
  const res = await supabaseUserFetch(
    "/rest/v1/voice_notes?withdrawn_at=is.null&order=created_at.desc&limit=50",
    jwt
  );
  if (!res.ok) {
    return NextResponse.json(
      { error: "Could not load your family notes.", code: "UPSTREAM_ERROR", retryable: true },
      { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    { notes: await res.json() },
    { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
  );
}

export async function POST(request: Request) {
  const flagError = requirePrivateFamilyEnabled();
  if (flagError) return flagError;
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const rateError = checkSoftRateLimit(request, "family-notes", 20, 60_000);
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

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("multipart/form-data")) {
    return NextResponse.json(
      { error: "Expected multipart/form-data.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const formData = await request.formData();
  const rawMeta = formData.get("meta");
  const file = formData.get("file");

  if (typeof rawMeta !== "string") {
    return NextResponse.json(
      { error: "Missing note metadata.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  let parsedMeta;
  try {
    parsedMeta = SharePrivateNoteMetaSchema.safeParse(JSON.parse(rawMeta));
  } catch {
    return NextResponse.json(
      { error: "Malformed note metadata.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
  if (!parsedMeta.success) {
    return NextResponse.json(
      { error: "Invalid note details.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const meta = parsedMeta.data;
  if (meta.recipientId === userId) {
    return NextResponse.json(
      { error: "Cannot send a private note to yourself.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  // Idempotency check BEFORE uploading audio so retries never create duplicate storage objects.
  const existingCheck = await supabaseUserFetch(
    `/rest/v1/voice_notes?sender_id=eq.${encodeURIComponent(userId)}&client_request_id=eq.${encodeURIComponent(meta.clientRequestId)}&limit=1`,
    jwt
  );
  if (existingCheck.ok) {
    const existingRows = (await existingCheck.json()) as unknown[];
    if (existingRows.length > 0) {
      return NextResponse.json(
        { note: existingRows[0], idempotentDuplicate: true },
        { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
  }

  const noteId = randomUUID();
  let audioObjectPath: string | null = null;
  let audioMimeType: string | null = null;

  if (file instanceof Blob && file.size > 0) {
    if (file.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "Audio clip exceeds the 10 MB limit.", code: "BAD_REQUEST", retryable: false },
        { status: 413, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (!isAcceptedAudioMime(file.type)) {
      return NextResponse.json(
        { error: "Unsupported audio format.", code: "BAD_REQUEST", retryable: false },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const baseType = (file.type.split(";")[0] || "audio/webm").trim().toLowerCase();
    const ext = extensionForMimeType(baseType);
    audioObjectPath = `${meta.familyId}/${noteId}.${ext}`;
    audioMimeType = baseType;

    const uploadRes = await supabaseUserFetch(
      `/storage/v1/object/family-audio/${audioObjectPath}`,
      jwt,
      {
        method: "POST",
        headers: { "Content-Type": baseType },
        body: file,
      }
    );

    if (!uploadRes.ok) {
      return NextResponse.json(
        { error: "Couldn’t upload your recording. Try again.", code: "UPSTREAM_ERROR", retryable: true },
        { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
  }

  // Idempotent insert scoped to caller (RLS enforces sender_id = auth.uid())
  const dbRes = await supabaseUserFetch("/rest/v1/voice_notes", jwt, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "return=representation,resolution=ignore-duplicates",
    },
    body: JSON.stringify({
      id: noteId,
      family_id: meta.familyId,
      sender_id: userId,
      recipient_id: meta.recipientId,
      transcript: meta.transcript,
      original_transcript: meta.originalTranscript ?? null,
      edited: meta.edited,
      refined: meta.refined,
      source_locale: meta.sourceLocale,
      source_type: meta.sourceType,
      duration_sec: meta.durationSec,
      audio_object_path: audioObjectPath,
      audio_mime_type: audioMimeType,
      parent_note_id: meta.parentNoteId ?? null,
      client_request_id: meta.clientRequestId,
    }),
  });

  if (!dbRes.ok) {
    // Clean up orphaned audio upload immediately if DB insert fails
    if (audioObjectPath) {
      await supabaseServiceFetch(`/storage/v1/object/family-audio/${audioObjectPath}`, {
        method: "DELETE",
      });
    }
    return NextResponse.json(
      { error: "Couldn’t send. Try again.", code: "UPSTREAM_ERROR", retryable: true },
      { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const rows = (await dbRes.json()) as unknown[];
  if (rows.length === 0) {
    // Concurrent duplicate insert lost the race: clean up the orphan upload and return existing note.
    if (audioObjectPath) {
      await supabaseServiceFetch(`/storage/v1/object/family-audio/${audioObjectPath}`, {
        method: "DELETE",
      });
    }
    const fetchExisting = await supabaseUserFetch(
      `/rest/v1/voice_notes?sender_id=eq.${encodeURIComponent(userId)}&client_request_id=eq.${encodeURIComponent(meta.clientRequestId)}&limit=1`,
      jwt
    );
    const existing = fetchExisting.ok ? ((await fetchExisting.json()) as unknown[]) : [];
    return NextResponse.json(
      { note: existing[0] ?? null, idempotentDuplicate: true },
      { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    { note: rows[0], idempotentDuplicate: false },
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
  const parsed = DeleteNoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid note ID.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  // Soft-withdraw under RLS (sender only) and fetch audio path for cleanup
  const withdrawRes = await supabaseUserFetch(
    `/rest/v1/voice_notes?id=eq.${encodeURIComponent(parsed.data.noteId)}&sender_id=eq.${encodeURIComponent(userId)}`,
    jwt,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ withdrawn_at: new Date().toISOString() }),
    }
  );
  if (!withdrawRes.ok) {
    return NextResponse.json(
      { error: "Could not withdraw note.", code: "UPSTREAM_ERROR", retryable: true },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
  const rows = (await withdrawRes.json()) as Array<{ audio_object_path?: string | null }>;
  const path = rows[0]?.audio_object_path;
  if (path) {
    await supabaseServiceFetch(`/storage/v1/object/family-audio/${path}`, {
      method: "DELETE",
    });
  }
  return NextResponse.json(
    { withdrawn: rows.length > 0 },
    { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
  );
}
