import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { analyzePhotoWithGemma4 } from "@/lib/server/sarvam/vision";
import {
  createDocumentJobHandle,
  pollDocumentAiJob,
  startDocumentAiJob,
  verifyDocumentJobHandle,
} from "@/lib/server/sarvam/document-ai";
import { POST as translatePost } from "@/app/api/yaadein/translate/route";

describe("Yaadein provider adapters & route tests (mocked upstream fetch)", () => {
  const originalEnvKey = process.env.SARVAM_API_KEY;

  beforeEach(() => {
    process.env.SARVAM_API_KEY = "test-key-for-vitest-only";
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalEnvKey === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = originalEnvKey;
  });

  it("sends gemma4 vision payload with matching data URI and parses observation", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              finish_reason: "stop",
              message: { content: "A glass jar sits on a cloth beside a brass bowl." },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const out = await analyzePhotoWithGemma4({
      imageBytes: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]),
      mimeType: "image/jpeg",
      languageCode: "en-IN",
    });

    expect(out.modelId).toBe("gemma4");
    expect(out.observation).toBe("A glass jar sits on a cloth beside a brass bowl.");
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("/v2/chat/completions");
    const body = JSON.parse(String(init?.body));
    expect(body.model).toBe("gemma4");
    expect(body.messages[0].content[1].image_url.url).toMatch(/^data:image\/jpeg;base64,/);
  });

  it("rejects truncated gemma4 vision responses (finish_reason=length)", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [{ finish_reason: "length", message: { content: "A glass jar..." } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    await expect(
      analyzePhotoWithGemma4({
        imageBytes: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]),
        mimeType: "image/jpeg",
        languageCode: "en-IN",
      })
    ).rejects.toThrow(/truncated/i);
  });

  it("starts Document AI job using `language` (not `language_code`) and returns opaque handle", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ job_id: "job-xyz", status: "pending" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const start = await startDocumentAiJob({
      imageBytes: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]),
      mimeType: "image/jpeg",
      fileName: "page.jpg",
      languageCode: "hi-IN",
      contentType: "handwritten",
      scopeId: "scope-123",
    });

    expect(start.status).toBe("pending");
    expect(start.handle).not.toContain("job-xyz");
    const verified = verifyDocumentJobHandle(start.handle, "scope-123");
    expect(verified?.jobId).toBe("job-xyz");
    expect(verifyDocumentJobHandle(start.handle, "wrong-scope")).toBeNull();

    const [, init] = fetchMock.mock.calls[0];
    const form = init?.body as FormData;
    expect(form.get("language")).toBe("hi-IN");
    expect(form.get("language_code")).toBeNull();
    expect(form.get("content_type")).toBe("handwritten");
    expect(form.get("output_format")).toBe("md");
  });

  it("polls pending -> completed and extracts blocks in reading_order", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: "partially_completed" }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            documents: [
              {
                pages: [
                  {
                    page_number: 1,
                    blocks: [
                      { reading_order: 2, text: "नमक — ४ चम्मच" },
                      { reading_order: 1, text: "कच्चे आम — २ किलो" },
                    ],
                  },
                ],
              },
            ],
          }),
          { status: 200 }
        )
      );

    const handle = createDocumentJobHandle("job-abc", "hi-IN", "scope-123");
    const payload = verifyDocumentJobHandle(handle, "scope-123")!;
    const res = await pollDocumentAiJob(payload);
    expect(res.status).toBe("partially_completed");
    expect(res.partialWarning).toBeTruthy();
    expect(res.extractedText).toBe("कच्चे आम — २ किलो\nनमक — ४ चम्मच");
  });

  it("handles Document AI failed/rejected states cleanly", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ status: "rejected", error: "Unreadable page" }), {
        status: 200,
      })
    );

    const handle = createDocumentJobHandle("job-fail", "en-IN", "scope-123");
    const res = await pollDocumentAiJob(verifyDocumentJobHandle(handle, "scope-123")!);
    expect(res.status).toBe("rejected");
    expect(res.error).toContain("Unreadable");
  });

  it("POST /api/yaadein/translate skips same-language and calls Mayura when translating", async () => {
    const sameRes = await translatePost(
      new Request("http://127.0.0.1/api/yaadein/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "I took my red bicycle to school.",
          sourceLanguage: "en-IN",
          targetLanguage: "en-IN",
        }),
      })
    );
    const sameJson = await sameRes.json();
    expect(sameRes.status).toBe(200);
    expect(sameJson.skipped).toBe(true);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          translated_text: "मैं अपनी लाल साइकिल से स्कूल गया था।",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const diffRes = await translatePost(
      new Request("http://127.0.0.1/api/yaadein/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "I took my red bicycle to school.",
          sourceLanguage: "en-IN",
          targetLanguage: "hi-IN",
        }),
      })
    );
    const diffJson = await diffRes.json();
    expect(diffRes.status).toBe(200);
    expect(diffJson.skipped).toBe(false);
    expect(diffJson.translatedText).toBe("मैं अपनी लाल साइकिल से स्कूल गया था।");
  });

  it("POST /api/yaadein/translate supports a full 4,000-character page without 413", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      new Response(JSON.stringify({ translated_text: "आम धोकर सुखा लें।" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const longText = "Wash the mangoes and dry them well. ".repeat(115).slice(0, 4000);
    const res = await translatePost(
      new Request("http://127.0.0.1/api/yaadein/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: longText,
          sourceLanguage: "en-IN",
          targetLanguage: "hi-IN",
        }),
      })
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.chunkCount).toBeGreaterThanOrEqual(4);
    expect(json.chunkCount).toBeLessThanOrEqual(6);
    expect(fetchMock.mock.calls.length).toBe(json.chunkCount);
  });

  it("POST /api/yaadein/translate packs the exact 8-line 4,000-char recipe fixture within 6 chunks and rejects 4,001", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      new Response(JSON.stringify({ translated_text: "आम धोकर सुखा लें।" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const eightLines = Array.from(
      { length: 8 },
      (_, i) =>
        ("Step " + (i + 1) + " " + "wash the mangoes and let them dry before adding the spices ".repeat(10)).slice(
          0,
          499
        ) + "\n"
    ).join("");
    expect(eightLines.length).toBe(4000);

    const resNewline = await translatePost(
      new Request("http://127.0.0.1/api/yaadein/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: eightLines,
          sourceLanguage: "en-IN",
          targetLanguage: "hi-IN",
        }),
      })
    );
    const jsonNewline = await resNewline.json();
    expect(resNewline.status).toBe(200);
    expect(jsonNewline.chunkCount).toBeLessThanOrEqual(6);

    const exact4000 = eightLines.slice(0, -1) + ".";
    expect(exact4000.trim().length).toBe(4000);
    fetchMock.mockClear();
    const resPeriod = await translatePost(
      new Request("http://127.0.0.1/api/yaadein/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: exact4000,
          sourceLanguage: "en-IN",
          targetLanguage: "hi-IN",
        }),
      })
    );
    const jsonPeriod = await resPeriod.json();
    expect(resPeriod.status).toBe(200);
    expect(jsonPeriod.chunkCount).toBeLessThanOrEqual(6);

    const res4001 = await translatePost(
      new Request("http://127.0.0.1/api/yaadein/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: exact4000 + "x",
          sourceLanguage: "en-IN",
          targetLanguage: "hi-IN",
        }),
      })
    );
    expect(res4001.status).toBe(400);
  });
});
