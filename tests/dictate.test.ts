import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildFamilyDictateContext,
  buildFamilyVocabulary,
  CORE_FAMILY_VOCABULARY,
} from "@/lib/family-vocabulary";
import { DictateResponseSchema } from "@/lib/contracts";
import { refineWithDictate } from "@/lib/server/sarvam/dictate";
import { SarvamApiError } from "@/lib/server/sarvam/client";
import { refineClipWithDictate } from "@/lib/transcription";

describe("Family Vocabulary for Dictate", () => {
  it("builds deduplicated { word } objects including dynamic names and core household terms", () => {
    const vocab = buildFamilyVocabulary(["Rohan", "Dadi", "Masi", "  "]);
    expect(vocab.every((entry) => typeof entry.word === "string" && entry.word.length > 0)).toBe(true);
    const words = vocab.map((v) => v.word);
    expect(words).toContain("Rohan");
    expect(words).toContain("Dadi");
    expect(words).toContain("Masi");
    expect(words).toContain("Durga Puja");
    expect(words).toContain("Kolkata");
    expect(words).toContain("Achar");
    expect(words).toContain("APNA");
    expect(words.filter((w) => w.toLowerCase() === "rohan")).toHaveLength(1);
    expect(CORE_FAMILY_VOCABULARY.length).toBeGreaterThanOrEqual(10);
  });

  it("caps vocabulary at 50 entries and includes uncertainty rules in context", () => {
    const many = Array.from({ length: 60 }, (_, i) => `Member${i}`);
    const vocab = buildFamilyVocabulary(many);
    expect(vocab.length).toBe(50);

    const ctx = buildFamilyDictateContext(["Rohan", "Dadi"]);
    expect(ctx.text).toContain("Rohan, Dadi");
    expect(ctx.text).toContain("conditional");
    expect(ctx.text).toContain("uncertainty");
  });
});

describe("DictateResponseSchema", () => {
  it("validates a live Dictate response payload with raw and refined text", () => {
    const parsed = DictateResponseSchema.safeParse({
      transcript: "दादी, मैं मंडे को, सॉरी, वेडनेसडे को घर आ सकता हूँ।",
      text: "दादी, मैं वेडनेसडे को घर आ सकता हूँ।",
      languageCode: "hi-IN",
      modelId: "dictate-v1-2026-11-11",
      isLive: true,
      degraded: false,
      correctionCount: 1,
      usage: { audio_duration_s: 4.45, words: 8 },
    });
    expect(parsed.success).toBe(true);
  });
});

describe("refineWithDictate server adapter", () => {
  const originalKey = process.env.SARVAM_API_KEY;

  beforeEach(() => {
    process.env.SARVAM_API_KEY = "test-placeholder-not-real";
  });

  afterEach(() => {
    process.env.SARVAM_API_KEY = originalKey;
    vi.restoreAllMocks();
  });

  it("strips codec params, sends { word } vocabulary and returns raw + refined text", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          request_id: "req-1",
          transcript: "Anjali, I will send five hundred rupees on twenty eighth December.",
          text: "Anjali, I will send 500 rupees on 28th December.",
          language_code: "en-IN",
          model: "dictate-v1-2026-11-11",
          corrections: [{ from: "five hundred", to: "500" }],
          degraded: null,
          usage: { audio_duration_s: 4.9, words: 11 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const blob = new Blob([new Uint8Array([1, 2, 3, 4])], {
      type: "audio/webm;codecs=opus",
    });

    const res = await refineWithDictate({
      file: blob,
      filename: "note.webm",
      languageCode: "en-IN",
      memberNames: ["Anjali", "Rohan"],
    });

    expect(res.transcript).toContain("five hundred");
    expect(res.text).toContain("500 rupees");
    expect(res.correctionCount).toBe(1);
    expect(res.isLive).toBe(true);

    const [url, init] = spy.mock.calls[0];
    expect(String(url)).toContain("/v2/dictate");
    const sent = init?.body as FormData;
    expect(sent.get("model")).toBe("dictate-v1");
    expect(sent.get("language_code")).toBe("en-IN");
    const sentFile = sent.get("file") as Blob;
    expect(sentFile.type).toBe("audio/webm");
    const vocab = JSON.parse(String(sent.get("vocabulary")));
    expect(Array.isArray(vocab)).toBe(true);
    expect(vocab[0]).toEqual({ word: "Anjali" });
  });

  it("maps a fallback reason to an unfinished clip without a 502", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      Response.json({ transcript: "Raw", text: "Raw", degraded: "timeout" })
    );
    const result = await refineWithDictate({
      file: new Blob(["clip"], { type: "audio/mp4" }), filename: "note.m4a",
    });
    expect(result.degraded).toBe(true);
    expect(result.transcript).toBe("Raw");
  });

  it("throws INVALID_MODEL_OUTPUT when Dictate response omits required fields", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ wrong: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    await expect(
      refineWithDictate({
        file: new Blob([new Uint8Array([1])], { type: "audio/wav" }),
        filename: "note.wav",
        languageCode: "en-IN",
      })
    ).rejects.toThrow(SarvamApiError);
  });
});

describe("refineClipWithDictate client helper", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns refined text cleanly on 200 OK", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          transcript: "Dadi, main Monday ko, sorry, Wednesday ko ghar aa sakta hoon.",
          text: "Dadi, main Wednesday ko ghar aa sakta hoon.",
          languageCode: "hi-IN",
          modelId: "dictate-v1",
          isLive: true,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const res = await refineClipWithDictate(
      new Blob([new Uint8Array([1, 2])], { type: "audio/webm" }),
      "hi-IN",
      new AbortController().signal,
      ["Dadi", "Rohan"]
    );
    expect(res.error).toBeUndefined();
    expect(res.text).toBe("Dadi, main Wednesday ko ghar aa sakta hoon.");
    expect(res.isLive).toBe(true);
  });

  it.each([true, "timeout"])("never offers degraded output (%s) as a refinement", async degraded => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ transcript: "Raw", text: "Raw", degraded }))
      .mockResolvedValueOnce(Response.json({ transcript: "Raw", text: "Clean", degraded: false }));
    const blob = new Blob(["clip"], { type: "audio/webm" });
    const refine = () => refineClipWithDictate(blob, "en-IN", new AbortController().signal);
    const first = await refine();
    expect(first.text).toBe("");
    expect(first.error).toContain("unchanged");
    expect((await refine()).text).toBe("Clean");
  });

  it.each(["", "  ", "x".repeat(2001)])("rejects unusable text on HTTP 200", async text => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ text, degraded: null }));
    const res = await refineClipWithDictate(new Blob(["clip"]), "hi-IN", new AbortController().signal);
    expect(res.text).toBe("");
    expect(res.error).toContain("फिर कोशिश");
  });

  it("recovers gracefully without throwing on API error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "rate limited" }), { status: 429 })
    );

    const res = await refineClipWithDictate(
      new Blob([new Uint8Array([1, 2])], { type: "audio/webm" }),
      "en-IN",
      new AbortController().signal
    );
    expect(res.text).toBe("");
    expect(res.error).toContain("safe to retry");
  });
});
