import { NextResponse } from "next/server";
import {
  PRIVATE_NO_STORE_HEADERS,
  checkSoftRateLimit,
  rejectCrossOrigin,
} from "@/lib/server/sarvam/security";
import { getVoiceAgentConfig } from "@/lib/server/sarvam/voice-agent-config";

export const runtime = "nodejs";

/**
 * Readiness-only check for Voice Agents.
 * NEVER fetches upstream, NEVER requests the microphone, and NEVER mints a
 * session URL or spends credits. Returns only `{ enabled: boolean }`.
 */
export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;

  const rateError = checkSoftRateLimit(request, "assistant-voice-readiness", 20, 60_000);
  if (rateError) return rateError;

  const configured = Boolean(getVoiceAgentConfig(request));
  return NextResponse.json(
    { enabled: configured },
    {
      status: configured ? 200 : 503,
      headers: PRIVATE_NO_STORE_HEADERS,
    }
  );
}
