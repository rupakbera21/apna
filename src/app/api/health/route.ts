import { NextResponse } from "next/server";
import { isSarvamConfigured, SARVAM_MODELS } from "@/lib/server/sarvam/client";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    ok: true,
    sarvamConfigured: isSarvamConfigured(),
    models: SARVAM_MODELS,
  });
}
