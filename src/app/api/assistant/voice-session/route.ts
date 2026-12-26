import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  PRIVATE_NO_STORE_HEADERS,
  checkSoftRateLimit,
  rejectCrossOrigin,
} from "@/lib/server/sarvam/security";

export const runtime = "nodejs";

/**
 * Fail-closed proxy boundary for optional Sarvam Voice Agents browser sessions.
 * Stays disabled (503) unless APNA_VOICE_AGENT_ENABLED=true AND all four
 * dedicated server-only identifiers/credentials are configured.
 * Never forwards user-controlled org, workspace, app, or URL destinations.
 */
function isVoiceAgentConfigured(): boolean {
  return (
    process.env.APNA_VOICE_AGENT_ENABLED === "true" &&
    Boolean(process.env.SARVAM_VOICE_AGENT_API_KEY?.trim()) &&
    Boolean(process.env.SARVAM_VOICE_ORG_ID?.trim()) &&
    Boolean(process.env.SARVAM_VOICE_WORKSPACE_ID?.trim()) &&
    Boolean(process.env.SARVAM_VOICE_APP_ID?.trim())
  );
}

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;

  const rateError = checkSoftRateLimit(request, "assistant-voice-session", 6, 60_000);
  if (rateError) return rateError;

  if (!isVoiceAgentConfigured()) {
    return NextResponse.json(
      {
        enabled: false,
        error: "Voice assistant is not configured on this server. Use the tap buttons below.",
        code: "CONFIG_MISSING",
        retryable: false,
      },
      { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const orgId = process.env.SARVAM_VOICE_ORG_ID!.trim();
  const workspaceId = process.env.SARVAM_VOICE_WORKSPACE_ID!.trim();
  const appId = process.env.SARVAM_VOICE_APP_ID!.trim();
  const apiKey = process.env.SARVAM_VOICE_AGENT_API_KEY!.trim();

  const upstreamUrl =
    `https://api.sarvam.ai/orgs/${encodeURIComponent(orgId)}` +
    `/workspaces/${encodeURIComponent(workspaceId)}` +
    `/apps/${encodeURIComponent(appId)}/url`;

  try {
    const res = await fetch(upstreamUrl, {
      method: "GET",
      headers: { "X-API-Key": apiKey },
      cache: "no-store",
    });
    if (!res.ok) {
      return NextResponse.json(
        {
          enabled: true,
          error: "Could not start voice session right now.",
          code: "UPSTREAM_ERROR",
          retryable: true,
        },
        { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const data = (await res.json()) as { url?: string; reference_id?: string };
    if (!data.url) {
      return NextResponse.json(
        { error: "Invalid voice session response.", code: "UPSTREAM_ERROR", retryable: true },
        { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(
      {
        enabled: true,
        referenceId: data.reference_id ?? crypto.randomUUID(),
        // Return only the minimum session URL required by the browser SDK
        sessionUrl: data.url,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Voice session service unavailable.", code: "UPSTREAM_ERROR", retryable: true },
      { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
