import crypto from "node:crypto";
import type { SupportedLocale } from "@/lib/contracts";
import { SarvamApiError, sarvamFetch } from "./client";
import { sanitizePlainText } from "@/lib/yaadein-selectors";
import type {
  DocumentJobStartResponse,
  DocumentJobStatusResponse,
} from "@/lib/yaadein-contracts";

export const DOCUMENT_AI_RETENTION_DAYS = 45;
const HANDLE_TTL_MS = 15 * 60 * 1000; // 15 minutes

interface JobHandlePayload {
  jobId: string;
  languageCode: SupportedLocale;
  scopeId: string;
  exp: number;
}

function getHandleSecret(): string {
  // Derive a dedicated HMAC key from APNA_JOB_HANDLE_SECRET or SARVAM_API_KEY
  // (server-only). Refuse a fixed fallback secret outside test environments.
  const seed =
    process.env.APNA_JOB_HANDLE_SECRET?.trim() ||
    process.env.SARVAM_API_KEY?.trim() ||
    (process.env.NODE_ENV === "test" ? "apna-vitest-handle-secret" : "");
  if (!seed) {
    throw new SarvamApiError({
      message: "Server handle secret is not configured.",
      status: 503,
      code: "CONFIG_MISSING",
      retryable: false,
    });
  }
  return crypto.createHash("sha256").update(`apna-doc-ai-v1:${seed}`).digest("hex");
}

export function createDocumentJobHandle(
  jobId: string,
  languageCode: SupportedLocale,
  scopeId: string
): string {
  const payload: JobHandlePayload = {
    jobId,
    languageCode,
    scopeId,
    exp: Date.now() + HANDLE_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getHandleSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyDocumentJobHandle(
  handle: string,
  expectedScopeId: string
): JobHandlePayload | null {
  const parts = handle.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getHandleSecret())
    .update(encoded)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as Partial<JobHandlePayload>;
    if (
      !parsed.jobId ||
      (parsed.languageCode !== "en-IN" && parsed.languageCode !== "hi-IN") ||
      !parsed.scopeId ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    if (parsed.scopeId !== expectedScopeId) return null;
    return parsed as JobHandlePayload;
  } catch {
    return null;
  }
}

/**
 * Starts an async Sarvam Document AI Parse job (`POST /doc-ai/v1/job/parse`).
 * Uses `language` (NOT `language_code`) per official API contract.
 */
export async function startDocumentAiJob(options: {
  imageBytes: Uint8Array;
  mimeType: "image/jpeg" | "image/png";
  fileName: string;
  languageCode: SupportedLocale;
  contentType?: "handwritten" | "mixed";
  scopeId: string;
}): Promise<DocumentJobStartResponse> {
  const { imageBytes, mimeType, fileName, languageCode, scopeId } = options;
  const contentType = options.contentType ?? "handwritten";

  const form = new FormData();
  const blob = new Blob([Buffer.from(imageBytes)], { type: mimeType });
  form.append("file", blob, fileName || (mimeType === "image/png" ? "page.png" : "page.jpg"));
  form.append("language", languageCode);
  form.append("content_type", contentType);
  form.append("output_format", "md");

  const res = await sarvamFetch(
    "/doc-ai/v1/job/parse",
    {
      method: "POST",
      body: form,
    },
    { timeoutMs: 25_000, maxRetries: 0 }
  );

  const data = (await res.json()) as {
    job_id?: string;
    status?: string;
    error?: string;
  };

  if (!data.job_id) {
    throw new SarvamApiError({
      message: data.error
        ? sanitizePlainText(data.error, 200)
        : "Document reading could not start. Please try again or type the text manually.",
      status: 502,
      code: "UPSTREAM_ERROR",
      retryable: true,
    });
  }

  const handle = createDocumentJobHandle(data.job_id, languageCode, scopeId);
  const rawStatus = (data.status ?? "pending").toLowerCase();
  const status: DocumentJobStartResponse["status"] =
    rawStatus === "completed"
      ? "completed"
      : rawStatus === "partially_completed"
        ? "partially_completed"
        : rawStatus === "processing" || rawStatus === "running"
          ? "processing"
          : "pending";

  return {
    handle,
    status,
    languageCode,
    retentionDays: DOCUMENT_AI_RETENTION_DAYS,
    isLive: true,
  };
}

interface DocAiBlock {
  text?: string;
  content?: string;
  markdown?: string;
  reading_order?: number;
}

interface DocAiPage {
  page_number?: number;
  markdown?: string;
  text?: string;
  blocks?: DocAiBlock[];
}

interface DocAiResultsPayload {
  error?: string;
  markdown?: string;
  text?: string;
  documents?: Array<{
    pages?: DocAiPage[];
  }>;
  pages?: DocAiPage[];
}

function extractTextFromResults(payload: DocAiResultsPayload): {
  text: string;
  pageCount: number;
} {
  const allPages: DocAiPage[] = [];
  if (Array.isArray(payload.documents)) {
    for (const doc of payload.documents) {
      if (Array.isArray(doc.pages)) allPages.push(...doc.pages);
    }
  } else if (Array.isArray(payload.pages)) {
    allPages.push(...payload.pages);
  }

  if (allPages.length > 0) {
    const sortedPages = [...allPages].sort(
      (a, b) => (a.page_number ?? 0) - (b.page_number ?? 0)
    );
    const pageTexts = sortedPages
      .map((page) => {
        if (Array.isArray(page.blocks) && page.blocks.length > 0) {
          const ordered = [...page.blocks].sort(
            (a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0)
          );
          return ordered
            .map((b) => b.text ?? b.markdown ?? b.content ?? "")
            .filter(Boolean)
            .join("\n");
        }
        return page.markdown ?? page.text ?? "";
      })
      .map((t) => sanitizePlainText(t, 4000))
      .filter(Boolean);

    return {
      text: pageTexts.join("\n\n").trim(),
      pageCount: sortedPages.length,
    };
  }

  const fallback = sanitizePlainText(payload.markdown ?? payload.text ?? "", 4000);
  return { text: fallback, pageCount: fallback ? 1 : 0 };
}

/**
 * Polls an existing Document AI job status and, when `completed` or
 * `partially_completed`, fetches the JSON results and extracts ordered text.
 */
export async function pollDocumentAiJob(
  payload: JobHandlePayload
): Promise<DocumentJobStatusResponse> {
  const statusRes = await sarvamFetch(
    `/doc-ai/v1/job/${encodeURIComponent(payload.jobId)}/status`,
    { method: "GET" },
    { timeoutMs: 15_000, maxRetries: 1 }
  );

  const statusData = (await statusRes.json()) as {
    status?: string;
    state?: string;
    error?: string;
    message?: string;
  };

  const raw = (statusData.status ?? statusData.state ?? "pending").toLowerCase();

  if (raw === "failed" || raw === "rejected" || raw === "error") {
    return {
      status: raw === "rejected" ? "rejected" : "failed",
      error: statusData.error
        ? sanitizePlainText(statusData.error, 200)
        : "Could not read this page. Try a clearer photo or type it manually.",
      languageCode: payload.languageCode,
      isLive: true,
    };
  }

  if (raw !== "completed" && raw !== "partially_completed") {
    return {
      status: raw === "processing" || raw === "running" ? "processing" : "pending",
      languageCode: payload.languageCode,
      isLive: true,
    };
  }

  const resultsRes = await sarvamFetch(
    `/doc-ai/v1/job/${encodeURIComponent(payload.jobId)}/results`,
    { method: "GET" },
    { timeoutMs: 20_000, maxRetries: 1 }
  );

  const resultsData = (await resultsRes.json()) as DocAiResultsPayload;
  if (resultsData.error) {
    return {
      status: "failed",
      error: sanitizePlainText(resultsData.error, 200),
      languageCode: payload.languageCode,
      isLive: true,
    };
  }

  const { text, pageCount } = extractTextFromResults(resultsData);
  const isPartial = raw === "partially_completed";

  return {
    status: isPartial ? "partially_completed" : "completed",
    extractedText: text,
    pageCount,
    partialWarning: isPartial
      ? payload.languageCode === "hi-IN"
        ? "कुछ हिस्से साफ़ नहीं पढ़े जा सके। कृपया लिखावट से मिला लें।"
        : "Some parts could not be read clearly. Please check against the original page."
      : undefined,
    languageCode: payload.languageCode,
    isLive: true,
  };
}
