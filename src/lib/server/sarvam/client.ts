import type { ApiError } from "@/lib/contracts";

export const SARVAM_BASE_URL = "https://api.sarvam.ai";

export const SARVAM_MODELS = {
  stt: "saaras:v4",
  dictate: "dictate-v1",
  llm: "sarvam-105b",
  tts: "bulbul:v4-flash",
  translate: "mayura:v1",
} as const;

export const SARVAM_DEFAULT_SPEAKERS: Record<"en-IN" | "hi-IN", string> = {
  "en-IN": "simran_en_customer",
  "hi-IN": "kavya_hi_conversational",
};

export class SarvamApiError extends Error {
  public readonly status: number;
  public readonly code: ApiError["code"];
  public readonly retryable: boolean;
  public readonly retryAfterSec?: number;

  constructor(options: {
    message: string;
    status: number;
    code: ApiError["code"];
    retryable: boolean;
    retryAfterSec?: number;
  }) {
    super(options.message);
    this.name = "SarvamApiError";
    this.status = options.status;
    this.code = options.code;
    this.retryable = options.retryable;
    this.retryAfterSec = options.retryAfterSec;
  }

  toResponseBody(): ApiError {
    return {
      error: this.message,
      code: this.code,
      retryable: this.retryable,
      ...(this.retryAfterSec !== undefined ? { retryAfterSec: this.retryAfterSec } : {}),
    };
  }
}

export function getSarvamApiKey(): string {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key || key === "your_sarvam_api_key_here") {
    throw new SarvamApiError({
      message: "SARVAM_API_KEY is not configured in the server environment.",
      status: 503,
      code: "CONFIG_MISSING",
      retryable: false,
    });
  }
  return key;
}

export function isSarvamConfigured(): boolean {
  const key = process.env.SARVAM_API_KEY?.trim();
  return Boolean(key && key !== "your_sarvam_api_key_here");
}

function parseRetryAfter(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const numeric = Number(headerValue);
  if (Number.isFinite(numeric) && numeric >= 0) {
    return Math.min(Math.ceil(numeric), 10);
  }
  return undefined;
}

export async function sarvamFetch(
  path: string,
  init: RequestInit,
  options: { timeoutMs?: number; maxRetries?: number; onRetry?: () => void } = {}
): Promise<Response> {
  const apiKey = getSarvamApiKey();
  const timeoutMs = options.timeoutMs ?? 25_000;
  const maxRetries = options.maxRetries ?? 1;

  let attempt = 0;
  while (true) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const headers = new Headers(init.headers);
      headers.set("api-subscription-key", apiKey);

      const res = await fetch(`${SARVAM_BASE_URL}${path}`, {
        ...init,
        headers,
        signal: init.signal ? AbortSignal.any([controller.signal, init.signal]) : controller.signal,
        cache: "no-store",
      });

      clearTimeout(timeoutId);

      if (res.ok) {
        return res;
      }

      if (res.status === 401 || res.status === 403) {
        throw new SarvamApiError({
          message: "Sarvam API authentication failed. Check SARVAM_API_KEY.",
          status: res.status,
          code: "AUTH_ERROR",
          retryable: false,
        });
      }

      if (res.status === 402) {
        throw new SarvamApiError({
          message: "Sarvam API credits appear exhausted.",
          status: 402,
          code: "INSUFFICIENT_CREDITS",
          retryable: false,
        });
      }

      if (res.status === 429) {
        const retryAfterSec = parseRetryAfter(res.headers.get("retry-after"));
        if (attempt < maxRetries) {
          options.onRetry?.();
          attempt += 1;
          await new Promise((resolve) =>
            setTimeout(resolve, (retryAfterSec ?? 1.5) * 1000)
          );
          continue;
        }
        throw new SarvamApiError({
          message: "Sarvam API rate limit reached. Please retry shortly.",
          status: 429,
          code: "RATE_LIMITED",
          retryable: true,
          retryAfterSec,
        });
      }

      if (res.status >= 500) {
        if (attempt < maxRetries) {
          options.onRetry?.();
          attempt += 1;
          await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
          continue;
        }
        throw new SarvamApiError({
          message: `Sarvam API temporary error (${res.status}).`,
          status: 502,
          code: "UPSTREAM_ERROR",
          retryable: true,
        });
      }

      throw new SarvamApiError({
        message: `Sarvam API rejected the request (${res.status}).`,
        status: res.status >= 400 && res.status < 500 ? res.status : 502,
        code: "BAD_REQUEST",
        retryable: false,
      });
    } catch (error) {
      clearTimeout(timeoutId);
      if (error instanceof SarvamApiError) {
        throw error;
      }
      if (error instanceof Error && error.name === "AbortError") {
        throw new SarvamApiError({
          message: "Sarvam API request timed out. Your draft is safe to retry.",
          status: 504,
          code: "TIMEOUT",
          retryable: true,
        });
      }
      throw new SarvamApiError({
        message: "Could not reach Sarvam API. Check your connection and retry.",
        status: 502,
        code: "UPSTREAM_ERROR",
        retryable: true,
      });
    }
  }
}
