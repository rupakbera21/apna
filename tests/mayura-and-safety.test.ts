import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  detectScriptLocale,
  hasMixedScriptWord,
  splitTextForMayura,
  translateWithMayura,
} from "@/lib/server/sarvam/translate";
import { prepareNotesWithMayura } from "@/lib/server/sarvam/edition";
import { isValidWavBuffer } from "@/lib/server/sarvam/security";
import { SarvamApiError } from "@/lib/server/sarvam/client";

describe("Mayura text helpers & script detection", () => {
  it("detects Devanagari Hindi, Latin English, and ambiguous text", () => {
    expect(
      detectScriptLocale("तेल डालने से पहले आम बिल्कुल सूखे होने चाहिए।")
    ).toBe("hi-IN");
    expect(
      detectScriptLocale("Dadi, I might come home on Friday.")
    ).toBe("en-IN");
    expect(detectScriptLocale("12345 !!!")).toBe("unknown");
  });

  it("flags fused mixed-script word glitches without flagging normal text", () => {
    expect(hasMixedScriptWord("रohan might come home")).toBe(true);
    expect(hasMixedScriptWord("Rohan might come home")).toBe(false);
    expect(hasMixedScriptWord("रोहन शुक्रवार को घर आ सकता है।")).toBe(false);
    expect(hasMixedScriptWord("Rohan ने टिकट बुक नहीं किया")).toBe(false);
  });

  it("splits >1000-char text on sentence/word boundaries without truncation", () => {
    const sentence =
      "Dadi, I might come home on Friday and my train ticket is not confirmed yet.";
    const longText = Array.from({ length: 18 }, () => sentence).join(" ");
    expect(longText.length).toBeGreaterThan(1000);

    const chunks = splitTextForMayura(longText, 920);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(920);
    }
    expect(chunks.join(" ")).toBe(longText);
  });

  it("validates RIFF/WAVE headers cleanly", () => {
    const valid = Buffer.alloc(64);
    valid.write("RIFF", 0, "ascii");
    valid.write("WAVE", 8, "ascii");
    expect(isValidWavBuffer(valid)).toBe(true);

    const invalid = Buffer.from("not a wav file at all");
    expect(isValidWavBuffer(invalid)).toBe(false);
  });
});

describe("translateWithMayura & prepareNotesWithMayura (mocked fetch)", () => {
  const originalKey = process.env.SARVAM_API_KEY;

  beforeEach(() => {
    process.env.SARVAM_API_KEY = "test-placeholder-key-not-real";
  });

  afterEach(() => {
    process.env.SARVAM_API_KEY = originalKey;
    vi.restoreAllMocks();
  });

  it("bypasses Mayura completely for same-language input", async () => {
    const spy = vi.spyOn(globalThis, "fetch");
    const result = await translateWithMayura({
      text: "तेल डालने से पहले आम बिल्कुल सूखे होने चाहिए।",
      sourceLanguage: "hi-IN",
      targetLanguage: "hi-IN",
    });
    expect(result.skipped).toBe(true);
    expect(result.chunkCount).toBe(0);
    expect(spy).not.toHaveBeenCalled();
  });

  it("sends modern-colloquial + fully-native for EN->HI", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          translated_text:
            "रोहन शुक्रवार को घर आ सकता है। उसका टिकट अभी पक्का नहीं हुआ है।",
          source_language_code: "en-IN",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const result = await translateWithMayura({
      text: "Rohan might come home on Friday. His ticket isn't confirmed yet.",
      sourceLanguage: "en-IN",
      targetLanguage: "hi-IN",
    });

    expect(result.skipped).toBe(false);
    expect(result.translatedText).toContain("शुक्रवार");
    const [, init] = spy.mock.calls[0];
    const body = JSON.parse(String(init?.body));
    expect(body.model).toBe("mayura:v1");
    expect(body.mode).toBe("modern-colloquial");
    expect(body.output_script).toBe("fully-native");
  });

  it("omits Hindi output_script for HI->EN", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          translated_text:
            "The mangoes must be completely dry before adding oil.",
          source_language_code: "hi-IN",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const result = await translateWithMayura({
      text: "तेल डालने से पहले आम बिल्कुल सूखे होने चाहिए।",
      sourceLanguage: "hi-IN",
      targetLanguage: "en-IN",
    });

    expect(result.translatedText).toContain("dry");
    const [, init] = spy.mock.calls[0];
    const body = JSON.parse(String(init?.body));
    expect(body.source_language_code).toBe("hi-IN");
    expect(body.target_language_code).toBe("en-IN");
    expect(body.output_script).toBeUndefined();
  });

  it("translates only mismatched notes in prepareNotesWithMayura without mutating raw input", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          translated_text: "मैं शुक्रवार को घर आ सकता हूँ।",
          source_language_code: "en-IN",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const notes = [
      {
        id: "n-en",
        authorId: "rohan" as const,
        authorName: "Rohan",
        locale: "en-IN" as const,
        transcript: "I might come home on Friday.",
        createdAt: "2026-12-25T09:00:00.000Z",
      },
      {
        id: "n-hi",
        authorId: "dadi" as const,
        authorName: "Dadi",
        locale: "hi-IN" as const,
        transcript: "तेल डालने से पहले आम बिल्कुल सूखे होने चाहिए।",
        createdAt: "2026-12-25T08:00:00.000Z",
      },
    ];

    const { preparedNotes, translatedCount } = await prepareNotesWithMayura({
      familyId: "sharma-sandbox",
      targetLanguage: "hi-IN",
      notes,
    });

    expect(spy).toHaveBeenCalledTimes(1);
    expect(translatedCount).toBe(1);
    expect(preparedNotes[0].wasTranslated).toBe(true);
    expect(preparedNotes[1].wasTranslated).toBe(false);
    expect(notes[0].transcript).toBe("I might come home on Friday.");
  });

  it("throws INVALID_MODEL_OUTPUT on missing translated_text", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ bad: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    await expect(
      translateWithMayura({
        text: "Hello family",
        sourceLanguage: "en-IN",
        targetLanguage: "hi-IN",
      })
    ).rejects.toThrow(SarvamApiError);
  });
});
