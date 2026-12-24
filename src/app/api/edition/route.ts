import { NextResponse } from "next/server";
import { EditionRequestSchema } from "@/lib/contracts";
import { SarvamApiError } from "@/lib/server/sarvam/client";
import { generateEditionWithSarvam105B } from "@/lib/server/sarvam/edition";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const parsed = EditionRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid edition request payload.",
          code: "BAD_REQUEST",
          retryable: false,
        },
        { status: 400 }
      );
    }

    const { summary, modelId } = await generateEditionWithSarvam105B(
      parsed.data
    );

    return NextResponse.json(
      {
        id: `edition-${Date.now()}`,
        familyId: parsed.data.familyId,
        ...summary,
        sourceRevisions: parsed.data.notes.map((n) => n.id),
        createdAt: new Date().toISOString(),
        isLiveModel: true,
        modelId,
        isLiveAudio: false,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof SarvamApiError) {
      return NextResponse.json(error.toResponseBody(), {
        status: error.status,
      });
    }
    return NextResponse.json(
      {
        error: "Could not build the radio edition right now.",
        code: "UPSTREAM_ERROR",
        retryable: true,
      },
      { status: 500 }
    );
  }
}
