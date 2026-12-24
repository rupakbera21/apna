import { NextResponse } from "next/server";
import { NarrateRequestSchema } from "@/lib/contracts";
import { SarvamApiError } from "@/lib/server/sarvam/client";
import { narrateWithBulbul } from "@/lib/server/sarvam/narrate";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const parsed = NarrateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid narration request payload.",
          code: "BAD_REQUEST",
          retryable: false,
        },
        { status: 400 }
      );
    }

    const result = await narrateWithBulbul({
      text: parsed.data.text,
      languageCode: parsed.data.languageCode,
      speaker: parsed.data.speaker,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof SarvamApiError) {
      return NextResponse.json(error.toResponseBody(), {
        status: error.status,
      });
    }
    return NextResponse.json(
      {
        error: "Could not generate narration audio right now.",
        code: "UPSTREAM_ERROR",
        retryable: true,
      },
      { status: 500 }
    );
  }
}
