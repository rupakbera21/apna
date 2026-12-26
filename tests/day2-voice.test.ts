import { describe, it, expect } from "vitest";
import { hasUncertainty, reviewableEnding } from "@/lib/transcript-review";
import { prepareSpeechText } from "@/lib/speech-prep";
import { normalizeCertainty } from "@/lib/server/sarvam/edition";

describe("Transcript review", () => {
  it.each([
    ["Rohan might visit if the meeting ends early.", "He will."],
    ["शायद वो रविवार को आएगा।", "वो आएगा।"],
    ["Her ticket isn’t confirmed.", "She will"],
  ])("offers a reversible edit for %s", (before, ending) => {
    expect(reviewableEnding(before + " " + ending)).toEqual({ before, ending });
  });

  it.each([
    "He will.", "I might come home. He will call.",
    "She might call. He will. Please wait.",
    "Maybe next week. Will he call? He will.",
    "He confirmed it. He will.", "वह शायद आएगा। वो आएगा तो बात करेंगे।",
  ])("leaves complete or unrelated statements alone: %s", (text) => {
    expect(reviewableEnding(text)).toBeNull();
  });

  it.each(["शायद कल।", "टिकट पक्का नहीं है।", "It isn't confirmed.", "अगर हो सके।"])(
    "uses the same uncertainty cue at review and narration: %s", text => {
      expect(hasUncertainty(text)).toBe(true);
      expect(normalizeCertainty("confirmed", text)).toBe("tentative");
    });
});

describe("Bulbul pacing and pronunciation", () => {
  it.each(["3.5 km at 8.30 p.m.", "३.५ किलोमीटर।", "A.P.J. at 6:30", "example.com"])(
    "does not insert a pause inside %s", text => {
      expect(prepareSpeechText(text)).toBe(text);
    });
  it("separates run-on sentences in both scripts", () => {
    expect(prepareSpeechText("Maybe.Tomorrow?शायद।कल!")).toBe("Maybe. Tomorrow? शायद। कल!");
  });
});
