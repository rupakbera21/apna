import { describe, expect, it } from "vitest";
import { extensionForMimeType, isAcceptedAudioMime } from "@/lib/audio";
import {
  EditionRequestSchema,
  NarrateRequestSchema,
} from "@/lib/contracts";
import {
  REFERENCE_ROHAN_NOTE,
  formatClock,
  getTimeAwareGreeting,
} from "@/lib/sample-data";
import { validateEditionAgainstSources } from "@/lib/server/sarvam/edition";
import { SarvamApiError } from "@/lib/server/sarvam/client";

const REFERENCE_INTERVIEW_NOTE = "Papa, my interview moved from Monday to Wednesday. I will tell you how it went.";

describe("Sarvam edition grounding validation", () => {
  it("accepts a valid edition citing only allowed source IDs", () => {
    const result = validateEditionAgainstSources(
      {
        headline: "Rohan might come home on Friday.",
        spokenScript:
          "Rohan might come home on Friday, though his ticket is not confirmed yet. He wants to make Dadi's mango pickle.",
        speaker: "Rohan",
        certainty: "tentative",
        certaintyNote: "Ticket is still pending.",
        suggestedQuestion: "When does the masala go in the mango pickle?",
        sourceIds: ["note-1"],
        languageCode: "en-IN",
      },
      ["note-1", "note-2"],
      "en-IN"
    );

    expect(result.speaker).toBe("Rohan");
    expect(result.certainty).toBe("tentative");
    expect(result.sourceIds).toEqual(["note-1"]);
  });

  it("normalizes short language codes and null optional fields from sarvam-105b", () => {
    const result = validateEditionAgainstSources(
      {
        headline: "Rohan Might Visit on Friday",
        spokenScript: "Rohan might come home on Friday.",
        speaker: "Rohan",
        certainty: "tentative",
        certaintyNote: null,
        openDetail: null,
        suggestedQuestion: null,
        sourceIds: ["note-1"],
        languageCode: "en",
      },
      ["note-1"],
      "en-IN"
    );

    expect(result.languageCode).toBe("en-IN");
    expect(result.certaintyNote).toBeUndefined();
    expect(result.sourceIds).toEqual(["note-1"]);
  });

  it("rejects an edition containing an invented source ID", () => {
    expect(() =>
      validateEditionAgainstSources(
        {
          headline: "Invented update",
          spokenScript: "Invented script.",
          speaker: "Rohan",
          certainty: "confirmed",
          sourceIds: ["note-fake-999"],
          languageCode: "en-IN",
        },
        ["note-1"],
        "en-IN"
      )
    ).toThrow(SarvamApiError);
  });

  it("validates unrelated interview note payload without mango leakage", () => {
    const parsed = EditionRequestSchema.safeParse({
      familyId: "sharma-sandbox",
      targetLanguage: "en-IN",
      notes: [
        {
          id: "note-interview",
          authorName: "Rohan",
          locale: "en-IN",
          transcript: REFERENCE_INTERVIEW_NOTE,
          createdAt: "2026-12-25T10:00:00.000Z",
        },
      ],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.notes[0].transcript).toContain("Wednesday");
      expect(parsed.data.notes[0].transcript.toLowerCase()).not.toContain(
        "mango"
      );
    }
    expect(REFERENCE_ROHAN_NOTE.toLowerCase()).toContain("might");
  });
});

describe("Audio & contract helpers", () => {
  it("recognizes browser recording MIME types", () => {
    expect(isAcceptedAudioMime("audio/webm;codecs=opus")).toBe(true);
    expect(isAcceptedAudioMime("audio/mp4")).toBe(true);
    expect(isAcceptedAudioMime("audio/wav")).toBe(true);
    expect(isAcceptedAudioMime("application/pdf")).toBe(false);
    expect(extensionForMimeType("audio/mp4;codecs=mp4a.40.2")).toBe("m4a");
    expect(extensionForMimeType("audio/webm;codecs=opus")).toBe("webm");
  });

  it("validates narration request bounds", () => {
    expect(
      NarrateRequestSchema.safeParse({
        text: "Namaste from Ghar ki khabar.",
        languageCode: "en-IN",
      }).success
    ).toBe(true);

    expect(
      NarrateRequestSchema.safeParse({
        text: "",
        languageCode: "hi-IN",
      }).success
    ).toBe(false);
  });

  it("formats clock timestamps cleanly", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(12)).toBe("0:12");
    expect(formatClock(65)).toBe("1:05");
  });

  it("formats time-aware greetings in English and Hindi", () => {
    expect(
      getTimeAwareGreeting("Rohan", "रोहन", "en-IN", new Date(2026, 11, 25, 9, 0))
    ).toBe("Good morning, Rohan");
    expect(
      getTimeAwareGreeting("Rohan", "रोहन", "en-IN", new Date(2026, 11, 25, 14, 0))
    ).toBe("Good afternoon, Rohan");
    expect(
      getTimeAwareGreeting("Rohan", "रोहन", "en-IN", new Date(2026, 11, 25, 19, 0))
    ).toBe("Good evening, Rohan");
    expect(
      getTimeAwareGreeting("Dadi", "दादी", "hi-IN", new Date(2026, 11, 25, 9, 0))
    ).toBe("सुप्रभात दादी");
    expect(
      getTimeAwareGreeting("Dadi", "दादी", "hi-IN", new Date(2026, 11, 25, 14, 0))
    ).toBe("नमस्ते दादी");
    expect(
      getTimeAwareGreeting("Dadi", "दादी", "hi-IN", new Date(2026, 11, 25, 19, 0))
    ).toBe("शुभ संध्या दादी");
  });
});
