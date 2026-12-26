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

function isLoopbackHost(hostHeader: string | null): boolean {
  if (!hostHeader) return false;
  const host = hostHeader.split(":")[0].toLowerCase();
  return host === "127.0.0.1" || host === "localhost" || host === "::1" || host === "[::1]";
}

/**
 * Checks whether the current build and environment allow Voice Agents.
 * - Never falls back to SARVAM_API_KEY.
 * - Always disabled when private family or private Yaadein flags are ON.
 * - Fails closed in production for Day 2.4B.
 */
export function getVoiceAgentConfig(request?: Request): VoiceServerConfig | null {
  if (process.env.APNA_VOICE_AGENT_ENABLED !== "true") return null;
  if (process.env.NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED === "true") return null;
  if (process.env.APNA_PRIVATE_YAADEIN_ENABLED === "true") return null;

  // Fail closed on Vercel production for this milestone.
  if (process.env.VERCEL_ENV === "production") return null;

  // In non-loopback runtime, require an explicit non-production Vercel Preview.
  if (process.env.NODE_ENV === "production" && request) {
    const host = request.headers.get("host");
    const isPreview = process.env.VERCEL_ENV === "preview";
    if (!isPreview && !isLoopbackHost(host)) {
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
