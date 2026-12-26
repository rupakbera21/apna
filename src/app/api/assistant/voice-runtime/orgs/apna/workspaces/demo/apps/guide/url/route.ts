import { NextResponse } from "next/server";
import {
  PRIVATE_NO_STORE_HEADERS,
  checkSoftRateLimit,
  rejectCrossOrigin,
} from "@/lib/server/sarvam/security";
import {
  VOICE_RUNTIME_HEADER,
  VOICE_RUNTIME_HEADER_VALUE,
  VOICE_UPSTREAM_HOST,
  VoiceSignedUrlResponseSchema,
  getVoiceAgentConfig,
  isTrustedVoiceWsUrl,
} from "@/lib/server/sarvam/voice-agent-config";

export const runtime = "nodejs";

const MAX_RESPONSE_BYTES = 16_384;
const UPSTREAM_TIMEOUT_MS = 10_000;
let activeUpstreamMint = false;

/**
 * Exact single-route backend proxy for `@sarvam/voice-agents-sdk` browser mode.
 * Resolves real org/workspace/app IDs and API key strictly from server env.
 */
export async function GET(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;

  // Fetch Metadata check (when browser supplies it)
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return NextResponse.json(
      { error: "Cross-site voice request denied.", code: "FORBIDDEN" },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  // Require non-simple custom app header sent by our browser SDK adapter
  if (request.headers.get(VOICE_RUNTIME_HEADER) !== VOICE_RUNTIME_HEADER_VALUE) {
    return NextResponse.json(
      { error: "Missing required voice request header.", code: "FORBIDDEN" },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  // Reject nonempty client-supplied API keys
  const inboundKey = request.headers.get("x-api-key");
  if (inboundKey && inboundKey.trim().length > 0) {
    return NextResponse.json(
      { error: "Client API keys are not accepted.", code: "BAD_REQUEST" },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  // Strictly validate query parameters (no extra/duplicate keys)
  const url = new URL(request.url);
  const allowedKeys = new Set(["interaction_type", "version"]);
  for (const key of url.searchParams.keys()) {
    if (!allowedKeys.has(key) || url.searchParams.getAll(key).length !== 1) {
      return NextResponse.json(
        { error: "Unexpected query parameter.", code: "BAD_REQUEST" },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
  }
  const interactionType = url.searchParams.get("interaction_type") ?? "call";
  if (interactionType !== "call") {
    return NextResponse.json(
      { error: "Unsupported interaction type.", code: "BAD_REQUEST" },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
  const versionParam = url.searchParams.get("version");
  if (versionParam !== null && !/^\d+$/.test(versionParam)) {
    return NextResponse.json(
      { error: "Invalid version parameter.", code: "BAD_REQUEST" },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const rateError = checkSoftRateLimit(request, "assistant-voice-runtime", 4, 60_000);
  if (rateError) return rateError;

  const config = getVoiceAgentConfig(request);
  if (!config) {
    return NextResponse.json(
      { error: "Voice assistant is disabled on this server.", code: "CONFIG_MISSING" },
      { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  if (activeUpstreamMint) {
    return NextResponse.json(
      { error: "A voice session is already starting.", code: "BUSY" },
      { status: 429, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const upstream = new URL(
    `https://${VOICE_UPSTREAM_HOST}/api/app-runtime/orgs/${encodeURIComponent(config.orgId)}` +
      `/workspaces/${encodeURIComponent(config.workspaceId)}` +
      `/apps/${encodeURIComponent(config.appId)}/url`
  );
  upstream.searchParams.set("interaction_type", "call");
  if (config.version !== undefined) {
    upstream.searchParams.set("version", String(config.version));
  }

  activeUpstreamMint = true;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const res = await fetch(upstream.toString(), {
      method: "GET",
      headers: { "X-API-Key": config.apiKey },
      cache: "no-store",
      redirect: "manual",
      signal: controller.signal,
    });

    if (res.status >= 300 && res.status < 400) {
      return NextResponse.json(
        { error: "Unexpected redirect from voice service.", code: "UPSTREAM_ERROR" },
        { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    if (res.status === 429) {
      return NextResponse.json(
        { error: "Voice service is busy. Please try again shortly.", code: "RATE_LIMITED" },
        { status: 429, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (res.status === 401 || res.status === 403) {
      return NextResponse.json(
        { error: "Voice service authorization failed.", code: "UPSTREAM_DENIED" },
        { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (!res.ok) {
      return NextResponse.json(
        { error: "Could not start voice session.", code: "UPSTREAM_ERROR" },
        { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const rawText = await res.text();
    if (rawText.length > MAX_RESPONSE_BYTES) {
      return NextResponse.json(
        { error: "Invalid voice session payload size.", code: "UPSTREAM_ERROR" },
        { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const parsed = VoiceSignedUrlResponseSchema.safeParse(JSON.parse(rawText));
    if (!parsed.success || !isTrustedVoiceWsUrl(parsed.data.url)) {
      return NextResponse.json(
        { error: "Invalid voice session response.", code: "UPSTREAM_ERROR" },
        { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        url: parsed.data.url,
        reference_id: parsed.data.reference_id,
      },
      { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "AbortError";
    return NextResponse.json(
      {
        error: isTimeout ? "Voice service timed out." : "Voice service unavailable.",
        code: isTimeout ? "TIMEOUT" : "UPSTREAM_ERROR",
      },
      { status: isTimeout ? 504 : 502, headers: PRIVATE_NO_STORE_HEADERS }
    );
  } finally {
    clearTimeout(timer);
    activeUpstreamMint = false;
  }
}
