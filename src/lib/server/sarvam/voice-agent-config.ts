import { z } from "zod";

export const VOICE_RUNTIME_HEADER = "x-apna-voice-request";
export const VOICE_RUNTIME_HEADER_VALUE = "1";
export const VOICE_UPSTREAM_HOST = "apps.sarvam.ai";

export const VoiceSignedUrlResponseSchema = z.object({
  url: z.string().min(1).max(4096),
  reference_id: z.string().min(1).max(200),
});

export interface VoiceServerConfig {
  orgId: string;
  workspaceId: string;
  appId: string;
  apiKey: string;
  version?: number;
}

export function isLoopbackHost(hostHeader: string | null): boolean {
  if (!hostHeader) return false;
  const host = hostHeader.toLowerCase().replace(/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/, "$1");
  return host === "127.0.0.1" || host === "localhost" || host === "::1" || host === "[::1]";
}

/**
 * Checks whether the current build and environment allow Voice Agents.
 * - Never falls back to SARVAM_API_KEY.
 * - Always disabled when private family or private Yaadein flags are ON.
 * - Hosted demos need a separate, exact host opt-in and a pinned agent version.
 */
export function getVoiceAgentConfig(request?: Request): VoiceServerConfig | null {
  if (process.env.APNA_VOICE_AGENT_ENABLED !== "true") return null;
  if (process.env.NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED === "true") return null;
  if (process.env.APNA_PRIVATE_YAADEIN_ENABLED === "true") return null;

  const hosted = process.env.VERCEL_ENV === "production" || process.env.VERCEL_ENV === "preview";
  if (hosted) {
    const host = process.env.APNA_VOICE_HOST?.trim().toLowerCase();
    if (!request || !host || !/^[a-z0-9.-]+$/.test(host) || isLoopbackHost(host)) return null;
    const url = new URL(request.url);
    const origin = request.headers.get("origin");
    // Browser GETs to the signing proxy may omit Origin. Require fetch metadata there too.
    if (url.protocol !== "https:" || url.host !== host || request.headers.get("host")?.toLowerCase() !== host ||
        request.headers.get("sec-fetch-site") !== "same-origin" ||
        (origin !== null && origin !== url.origin) || (request.method === "POST" && !origin)) return null;
  } else if (request) {
    const headerHost = request.headers.get("host");
    let urlHost: string | null = null;
    try {
      urlHost = new URL(request.url).hostname;
    } catch {
      urlHost = null;
    }
    if (!isLoopbackHost(headerHost ?? urlHost)) {
      return null;
    }
  }

  const orgId = process.env.SARVAM_VOICE_ORG_ID?.trim() ?? "";
  const workspaceId = process.env.SARVAM_VOICE_WORKSPACE_ID?.trim() ?? "";
  const appId = process.env.SARVAM_VOICE_APP_ID?.trim() ?? "";
  const apiKey = process.env.SARVAM_VOICE_AGENT_API_KEY?.trim() ?? "";

  if (!orgId || !workspaceId || !appId || !apiKey) return null;

  const rawVersion = process.env.SARVAM_VOICE_AGENT_VERSION?.trim();
  const parsedVersion = rawVersion && /^\d+$/.test(rawVersion) ? Number(rawVersion) : undefined;

  if ((hosted || rawVersion) && (!parsedVersion || !Number.isSafeInteger(parsedVersion))) return null;

  return {
    orgId,
    workspaceId,
    appId,
    apiKey,
    ...(parsedVersion ? { version: parsedVersion } : {}),
  };
}

/**
 * Validates that an upstream signed WebSocket URL uses wss: and points to a
 * trusted Sarvam host.
 */
export function isTrustedVoiceWsUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "wss:") return false;
    const host = u.hostname.toLowerCase();
    return host === "sarvam.ai" || host.endsWith(".sarvam.ai");
  } catch {
    return false;
  }
}
