import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  PRIVATE_NO_STORE_HEADERS,
  checkSoftRateLimit,
  rejectCrossOrigin,
} from "@/lib/server/sarvam/security";
import { SarvamApiError, isSarvamConfigured } from "@/lib/server/sarvam/client";
import { startDocumentAiJob } from "@/lib/server/sarvam/document-ai";
import { MAX_IMAGE_BYTES } from "@/lib/yaadein-contracts";
import { validateImageSignature } from "@/lib/yaadein-selectors";

export const runtime = "nodejs";
export const maxDuration = 45;

const SCOPE_COOKIE = "apna_doc_scope";

function getOrCreateScopeId(request: Request): { scopeId: string; isNew: boolean } {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const match = cookieHeader.match(/(?:^|;\s*)apna_doc_scope=([a-f0-9-]{16,64})/i);
  if (match?.[1]) {
    return { scopeId: match[1], isNew: false };
  }
  return { scopeId: crypto.randomUUID(), isNew: true };
}

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;

  const rateError = checkSoftRateLimit(request, "yaadein-doc-start", 8, 60_000);
  if (rateError) return rateError;

  if (!isSarvamConfigured()) {
    return NextResponse.json(
      {
        error: "Handwriting reading is not configured on this server. You can type the page manually.",
        code: "CONFIG_MISSING",
        retryable: false,
      },
      { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart upload.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const file = form.get("file");
  const rawLang = form.get("language");
  const normalizedLang = typeof rawLang === "string" ? rawLang.trim() : "";
  if (normalizedLang && normalizedLang !== "en-IN" && normalizedLang !== "hi-IN") {
    return NextResponse.json(
      {
        error: "Handwriting reading currently supports English and Hindi pages only. You can type the page manually.",
        code: "BAD_REQUEST",
        retryable: false,
      },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
  const languageCode: "en-IN" | "hi-IN" = normalizedLang === "en-IN" ? "en-IN" : "hi-IN";
  const rawContentType = form.get("contentType");
  const contentType: "handwritten" | "mixed" =
    rawContentType === "mixed" ? "mixed" : "handwritten";

  if (!(file instanceof File) || file.size <= 0) {
    return NextResponse.json(
      { error: "Please attach a JPEG or PNG image of the page.", code: "BAD_REQUEST", retryable: false },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      {
        error: "Page image is too large (max 3 MB after resizing). Please try a smaller photo.",
        code: "BAD_REQUEST",
        retryable: false,
      },
      { status: 413, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const verifiedMime = validateImageSignature(bytes);
  if (!verifiedMime) {
    return NextResponse.json(
      {
        error: "Only static JPEG or PNG images are supported.",
        code: "BAD_REQUEST",
        retryable: false,
      },
      { status: 415, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const { scopeId, isNew } = getOrCreateScopeId(request);

  try {
    const result = await startDocumentAiJob({
      imageBytes: bytes,
      mimeType: verifiedMime,
      fileName: file.name,
      languageCode,
      contentType,
      scopeId,
    });
    const res = NextResponse.json(result, { headers: PRIVATE_NO_STORE_HEADERS });
    if (isNew) {
      const isHttps =
        request.url.startsWith("https://") ||
        request.headers.get("x-forwarded-proto") === "https";
      res.cookies.set(SCOPE_COOKIE, scopeId, {
        httpOnly: true,
        sameSite: "lax",
        secure: isHttps,
        path: "/api/yaadein/document",
        maxAge: 3600,
      });
    }
    return res;
  } catch (err) {
    if (err instanceof SarvamApiError) {
      return NextResponse.json(err.toResponseBody(), {
        status: err.status,
        headers: PRIVATE_NO_STORE_HEADERS,
      });
    }
    return NextResponse.json(
      {
        error: "Could not start reading this page right now. You can type it manually.",
        code: "UPSTREAM_ERROR",
        retryable: true,
      },
      { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
