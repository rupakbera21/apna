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
  const host = hostHeader.split(":")[0].toLowerCase();
  return host === "127.0.0.1" || host === "localhost" || host === "::1" || host === "[::1]";
}

/**
 * Checks whether the current build and environment allow Voice Agents.
 * - Never falls back to SARVAM_API_KEY.
 * - Always disabled when private family or private Yaadein flags are ON.
 * - Fails closed on hosted environments (production & preview) for Day 2.4B.1;
 *   only allows explicitly opted-in loopback QA bound to 127.0.0.1 / localhost.
 */
export function getVoiceAgentConfig(request?: Request): VoiceServerConfig | null {
  if (process.env.APNA_VOICE_AGENT_ENABLED !== "true") return null;
  if (process.env.NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED === "true") return null;
  if (process.env.APNA_PRIVATE_YAADEIN_ENABLED === "true") return null;

  // Fail closed on all hosted Vercel environments for this milestone.
  if (process.env.VERCEL_ENV === "production" || process.env.VERCEL_ENV === "preview") {
    return null;
  }

  // Require loopback host when inspecting a live HTTP request.
  if (request) {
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
