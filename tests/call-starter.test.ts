import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ActorId,
  FamilyNote,
  StoredEdition,
  SupportedLocale,
} from "@/lib/contracts";
import {
  cleanRepeatedPhraseGlitch,
  getCallStarterHeading,
  hasImpliedConfirmedArrival,
  isQuestionAddressingWrongMember,
  resolveCallStarter,
} from "@/lib/call-starter";
import { SANDBOX_FAMILY_ID } from "@/lib/sample-data";
import { validateFieldScript } from "@/lib/server/sarvam/translate";
import {
  generateEditionWithSarvam105B,
  normalizeCertainty,
  validateEditionAgainstSources,
} from "@/lib/server/sarvam/edition";

function makeNote(overrides: Partial<FamilyNote> = {}): FamilyNote {
  return {
    id: "note-1",
    familyId: SANDBOX_FAMILY_ID,
    authorId: "rohan",
    authorName: "Rohan",
    recipientId: "dadi",
    locale: "en-IN",
    transcript: "I might come home on Sunday.",
    createdAt: "2026-12-25T10:00:00.000Z",
    edited: false,
    durationSec: 12,
    source: "typed",
    isSample: false,
    ...overrides,
  };
}

function makeEdition(overrides: Partial<StoredEdition> = {}): StoredEdition {
  return {
    id: "ed-1",
    familyId: SANDBOX_FAMILY_ID,
    headline: "Rohan might come home on Sunday.",
    spokenScript: "Rohan might come home on Sunday.",
    speaker: "Rohan",
    speakerId: "rohan",
    certainty: "tentative",
    deliveryTone: "tentative",
    suggestedQuestion: "Have you been able to confirm your Sunday plans?",
    sourceIds: ["note-1"],
    sourceRevisions: ["note-1"],
    languageCode: "en-IN",
    createdAt: "2026-12-25T10:00:01.000Z",
    isLiveModel: false,
    isLiveAudio: false,
    ...overrides,
  };
}

describe("getCallStarterHeading", () => {
  it("returns localized warm headings for English and Hindi", () => {
    expect(getCallStarterHeading("en-IN")).toBe(
      "Something to ask on your next call"
    );
    expect(getCallStarterHeading("hi-IN")).toBe("अगली बार बात हो तो पूछना");
  });
});

describe("resolveCallStarter — grounding and safety", () => {
  it("1. confirmed event returns the grounded question and non-self contact", () => {
    const note = makeNote({
      id: "note-confirmed",
      authorId: "papa",
      authorName: "Papa",
      recipientId: "rohan",
      transcript: "I bought fresh mangoes from the market today.",
    });
    const edition = makeEdition({
      sourceIds: ["note-confirmed"],
      speakerId: "papa",
      certainty: "confirmed",
      deliveryTone: "everyday",
      suggestedQuestion: "How were the mangoes from the market?",
      languageCode: "en-IN",
    });

    const result = resolveCallStarter({
      note,
      edition,
      viewerId: "rohan",
      targetLanguage: "en-IN",
    });

    expect(result.isStale).toBe(false);
    expect(result.contactId).toBe("papa");
    expect(result.contactName).toBe("Papa");
    expect(result.sourceNoteId).toBe("note-confirmed");
    expect(result.question).toBe("How were the mangoes from the market?");
  });

  it("2. tentative event preserves uncertainty in question", () => {
    const note = makeNote({
      id: "note-tentative",
      authorId: "rohan",
      recipientId: "dadi",
      transcript: "I might visit home on Sunday.",
    });
    const edition = makeEdition({
      sourceIds: ["note-tentative"],
      certainty: "tentative",
      suggestedQuestion: "Have you been able to confirm your Sunday plans?",
      languageCode: "en-IN",
    });

    const result = resolveCallStarter({
      note,
      edition,
      viewerId: "dadi",
      targetLanguage: "en-IN",
    });

    expect(result.isStale).toBe(false);
    expect(result.contactId).toBe("rohan");
    expect(result.question).toBe(
      "Have you been able to confirm your Sunday plans?"
    );
  });

  it("3. cancelled event keeps gentle grounded follow-up", () => {
    const note = makeNote({
      id: "note-cancelled",
      authorId: "anjali",
      authorName: "Anjali",
      recipientId: "rohan",
      transcript: "My Saturday trip got cancelled because of rain.",
    });
    const edition = makeEdition({
      sourceIds: ["note-cancelled"],
      speakerId: "anjali",
      certainty: "confirmed",
      deliveryTone: "caring",
      suggestedQuestion: "How are you spending the rainy weekend instead?",
      languageCode: "en-IN",
    });

    const result = resolveCallStarter({
      note,
      edition,
      viewerId: "rohan",
      targetLanguage: "en-IN",
    });

    expect(result.isStale).toBe(false);
    expect(result.contactId).toBe("anjali");
    expect(result.question).toBe(
      "How are you spending the rainy weekend instead?"
    );
  });

  it("4. rescheduled event asks about preparation, not past outcome", () => {
    const note = makeNote({
      id: "note-rescheduled",
      authorId: "rohan",
      recipientId: "papa",
      transcript: "My interview has been postponed to Tuesday.",
    });
    const edition = makeEdition({
      sourceIds: ["note-rescheduled"],
      certainty: "confirmed",
      deliveryTone: "reminder",
      suggestedQuestion: "How are you feeling about Tuesday's interview?",
      languageCode: "en-IN",
    });

    const result = resolveCallStarter({
      note,
      edition,
      viewerId: "papa",
      targetLanguage: "en-IN",
    });

    expect(result.isStale).toBe(false);
    expect(result.contactId).toBe("rohan");
    expect(result.question).toBe(
      "How are you feeling about Tuesday's interview?"
    );
  });

  it("5. everyday family news resolves cleanly in Hindi", () => {
    const note = makeNote({
      id: "note-rose",
      authorId: "papa",
      authorName: "Papa",
      recipientId: "dadi",
      locale: "hi-IN",
      transcript: "आज बगीचे में पहला गुलाब खिला है।",
    });
    const edition = makeEdition({
      sourceIds: ["note-rose"],
      speakerId: "papa",
      certainty: "confirmed",
      deliveryTone: "positive",
      suggestedQuestion: "पापा, पहला गुलाब किस रंग का था?",
      languageCode: "hi-IN",
    });

    const result = resolveCallStarter({
      note,
      edition,
      viewerId: "dadi",
      targetLanguage: "hi-IN",
    });

    expect(result.heading).toBe("अगली बार बात हो तो पूछना");
    expect(result.contactId).toBe("papa");
    expect(result.contactName).toBe("पापा");
    expect(result.isStale).toBe(false);
    expect(result.question).toBe("पापा, पहला गुलाब किस रंग का था?");
  });

  it("6. sensitive update preserves neutral, non-intrusive question", () => {
    const note = makeNote({
      id: "note-doctor",
      authorId: "papa",
      authorName: "Papa",
      recipientId: "dadi",
      locale: "hi-IN",
      transcript: "आज डॉक्टर के पास गया था।",
    });
    const edition = makeEdition({
      sourceIds: ["note-doctor"],
      speakerId: "papa",
      certainty: "confirmed",
      deliveryTone: "sensitive",
      suggestedQuestion: "डॉक्टर से मुलाकात कैसी रही?",
      languageCode: "hi-IN",
    });

    const result = resolveCallStarter({
      note,
      edition,
      viewerId: "dadi",
      targetLanguage: "hi-IN",
    });

    expect(result.isStale).toBe(false);
    expect(result.question).toBe("डॉक्टर से मुलाकात कैसी रही?");
  });

  it("7. insufficient context omits the question without marking stale", () => {
    const note = makeNote({
      id: "note-short",
      transcript: "Reached safely.",
    });
    const edition = makeEdition({
      sourceIds: ["note-short"],
      suggestedQuestion: "   ",
      languageCode: "en-IN",
    });

    const result = resolveCallStarter({
      note,
      edition,
      viewerId: "dadi",
      targetLanguage: "en-IN",
    });

    expect(result.isStale).toBe(false);
    expect(result.contactId).toBe("rohan");
    expect(result.question).toBeNull();
  });

  it("8. Hindi source to English listener requires matching en-IN edition", () => {
    const note = makeNote({
      id: "note-hi-to-en",
      authorId: "dadi",
      authorName: "Dadi",
      recipientId: "rohan",
      locale: "hi-IN",
      transcript: "तेल डालने से पहले आम बिल्कुल सूखे होने चाहिए।",
    });
    const staleHindiEdition = makeEdition({
      sourceIds: ["note-hi-to-en"],
      languageCode: "hi-IN",
      suggestedQuestion: "दादी, आम कितनी देर धूप में सुखाने हैं?",
    });

    const staleResult = resolveCallStarter({
      note,
      edition: staleHindiEdition,
      viewerId: "rohan",
      targetLanguage: "en-IN",
    });
    expect(staleResult.isStale).toBe(true);
    expect(staleResult.question).toBeNull();

    const matchedEnglishEdition = makeEdition({
      sourceIds: ["note-hi-to-en"],
      languageCode: "en-IN",
      suggestedQuestion: "Dadi, how long should the mangoes dry in the sun?",
    });
    const freshResult = resolveCallStarter({
      note,
      edition: matchedEnglishEdition,
      viewerId: "rohan",
      targetLanguage: "en-IN",
    });
    expect(freshResult.isStale).toBe(false);
    expect(freshResult.question).toBe(
      "Dadi, how long should the mangoes dry in the sun?"
    );
  });

  it("9. English source to Hindi listener requires matching hi-IN edition", () => {
    const note = makeNote({
      id: "note-en-to-hi",
      authorId: "rohan",
      recipientId: "dadi",
      locale: "en-IN",
      transcript: "Dadi, my ticket isn't confirmed yet.",
    });
    const englishEdition = makeEdition({
      sourceIds: ["note-en-to-hi"],
      languageCode: "en-IN",
      suggestedQuestion: "Has your ticket been confirmed yet?",
    });

    const result = resolveCallStarter({
      note,
      edition: englishEdition,
      viewerId: "dadi",
      targetLanguage: "hi-IN",
    });

    expect(result.isStale).toBe(true);
    expect(result.question).toBeNull();
    expect(result.contactName).toBe("रोहन");
  });

  it("10. changed recipient updates target contact and never suggests self", () => {
    const toPapa = makeNote({
      id: "note-recipient",
      authorId: "rohan",
      recipientId: "papa",
    });
    const edition = makeEdition({
      sourceIds: ["note-recipient"],
      languageCode: "en-IN",
    });

    const asRohan = resolveCallStarter({
      note: toPapa,
      edition,
      viewerId: "rohan",
      targetLanguage: "en-IN",
    });
    expect(asRohan.contactId).toBe("papa");

    const toSelf = makeNote({
      id: "note-self",
      authorId: "rohan",
      recipientId: "rohan",
    });
    const selfEdition = makeEdition({
      sourceIds: ["note-self"],
      languageCode: "en-IN",
    });
    const selfResult = resolveCallStarter({
      note: toSelf,
      edition: selfEdition,
      viewerId: "rohan",
      targetLanguage: "en-IN",
    });
    expect(selfResult.contactId).toBeNull();
    expect(selfResult.question).toBeNull();
  });

  it("11. edited transcript (new note revision ID) invalidates old question", () => {
    const editedNote = makeNote({
      id: "note-edited-v2",
      transcript: "Actually, my interview moved to Wednesday.",
    });
    const oldEdition = makeEdition({
      sourceIds: ["note-1"],
      suggestedQuestion: "Have you been able to confirm your Sunday plans?",
      languageCode: "en-IN",
    });

    const result = resolveCallStarter({
      note: editedNote,
      edition: oldEdition,
      viewerId: "dadi",
      targetLanguage: "en-IN",
    });

    expect(result.isStale).toBe(true);
    expect(result.sourceNoteId).toBe("note-edited-v2");
    expect(result.question).toBeNull();
  });

  it("12. changed source member updates contact identity cleanly", () => {
    const cases: Array<{
      authorId: ActorId;
      viewerId: ActorId;
      locale: SupportedLocale;
      expectedName: string;
    }> = [
      { authorId: "rohan", viewerId: "dadi", locale: "hi-IN", expectedName: "रोहन" },
      { authorId: "anjali", viewerId: "papa", locale: "en-IN", expectedName: "Anjali" },
    ];

    for (const c of cases) {
      const note = makeNote({
        id: `note-${c.authorId}`,
        authorId: c.authorId,
        recipientId: c.viewerId,
      });
      const edition = makeEdition({
        sourceIds: [note.id],
        speakerId: c.authorId,
        languageCode: c.locale,
      });

      const res = resolveCallStarter({
        note,
        edition,
        viewerId: c.viewerId,
        targetLanguage: c.locale,
      });
      expect(res.contactId).toBe(c.authorId);
      expect(res.contactName).toBe(c.expectedName);
      expect(res.contactId).not.toBe(c.viewerId);
    }
  });

  it("13. session reset (no active note) clears question and contact", () => {
    const oldEdition = makeEdition({
      sourceIds: ["old-note-id"],
      suggestedQuestion: "Old lingering question?",
      languageCode: "en-IN",
    });

    const result = resolveCallStarter({
      note: undefined,
      edition: oldEdition,
      viewerId: "rohan",
      targetLanguage: "en-IN",
    });

    expect(result.isStale).toBe(false);
    expect(result.question).toBeNull();
    expect(result.contactId).toBeNull();
    expect(result.contactName).toBeNull();
    expect(result.sourceNoteId).toBeNull();
  });
});

describe("Field-level language validation", () => {
  it("rejects ANY Devanagari inside en-IN fields (fixes Hinglish leakage)", () => {
    expect(validateFieldScript("Rohan, क्या Sunday का plan पक्का है?", "en-IN")).toBe(false);
    expect(validateFieldScript("Have you confirmed your Sunday plans?", "en-IN")).toBe(true);
    expect(validateFieldScript("12345 ?", "en-IN")).toBe(false);
  });

  it("allows proper nouns, acronyms and numbers in hi-IN while rejecting fused words and mostly-English text", () => {
    expect(
      validateFieldScript("पापा, अब आप कैसा महसूस कर रहे हैं?", "hi-IN")
    ).toBe(true);
    expect(
      validateFieldScript("रोहन का OTP 10:30 बजे आया था।", "hi-IN")
    ).toBe(true);
    expect(
      validateFieldScript("रohan रविवार को आ सकता है।", "hi-IN")
    ).toBe(false);
    expect(
      validateFieldScript("Rohan might visit home on Sunday.", "hi-IN")
    ).toBe(false);
  });
});

describe("Certainty normalization and resilient edition validation", () => {
  it("fixes declarative rescheduled interview mislabeled as 'question'", () => {
    expect(
      normalizeCertainty(
        "question",
        "Papa, my interview has been postponed to Tuesday."
      )
    ).toBe("confirmed");
  });

  it("preserves tentative certainty for uncertain Sunday visit", () => {
    expect(
      normalizeCertainty(
        "confirmed",
        "Dadi, I might visit home on Sunday. My ticket is not confirmed yet."
      )
    ).toBe("tentative");
    expect(
      normalizeCertainty("question", "I might visit home on Sunday.")
    ).toBe("tentative");
  });

  it("keeps 'question' when the source note actually asks a question", () => {
    expect(
      normalizeCertainty("question", "Can we make mango pickle together?")
    ).toBe("question");
  });

  it("drops invalid/oversized optional fields without failing a valid edition", () => {
    const summary = validateEditionAgainstSources(
      {
        headline: "Rohan's interview moved to Tuesday.",
        spokenScript: "Rohan's interview has been postponed to Tuesday.",
        speaker: "Rohan",
        certainty: "question",
        deliveryTone: "everyday",
        suggestedQuestion: "x".repeat(300),
        openDetail: 12345,
        sourceIds: ["s1"],
        languageCode: "en-IN",
      },
      ["s1"],
      "en-IN",
      "Papa, my interview has been postponed to Tuesday."
    );

    expect(summary.certainty).toBe("confirmed");
    expect(summary.suggestedQuestion).toBeUndefined();
    expect(summary.openDetail).toBeUndefined();
    expect(summary.spokenScript).toContain("Tuesday");
  });

  it("upgrades everyday tone to tentative when certainty is tentative", () => {
    const summary = validateEditionAgainstSources(
      {
        headline: "Rohan might visit on Sunday.",
        spokenScript: "Rohan might visit home on Sunday. His ticket is not confirmed yet.",
        speaker: "Rohan",
        certainty: "confirmed",
        deliveryTone: "everyday",
        sourceIds: ["s1"],
        languageCode: "en-IN",
      },
      ["s1"],
      "en-IN",
      "Dadi, I might visit home on Sunday. My ticket is not confirmed yet."
    );

    expect(summary.certainty).toBe("tentative");
    expect(summary.deliveryTone).toBe("tentative");
  });
});

describe("generateEditionWithSarvam105B repair and optional-field safety", () => {
  const originalKey = process.env.SARVAM_API_KEY;

  beforeEach(() => {
    process.env.SARVAM_API_KEY = "test-placeholder-not-real";
  });

  afterEach(() => {
    process.env.SARVAM_API_KEY = originalKey;
    vi.restoreAllMocks();
  });

  it("omits a mixed-script suggestedQuestion while preserving a valid en-IN bulletin without wasting a retry", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  headline: "Rohan might visit on Sunday.",
                  spokenScript: "Rohan might visit home on Sunday.",
                  speaker: "Rohan",
                  certainty: "tentative",
                  deliveryTone: "tentative",
                  suggestedQuestion: "Rohan, क्या Sunday का plan पक्का है?",
                  sourceIds: ["s1"],
                  languageCode: "en-IN",
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const result = await generateEditionWithSarvam105B({
      familyId: SANDBOX_FAMILY_ID,
      targetLanguage: "en-IN",
      notes: [
        {
          id: "n1",
          authorId: "rohan",
          authorName: "Rohan",
          locale: "en-IN",
          transcript: "Dadi, I might visit home on Sunday.",
          createdAt: "2026-12-25T10:00:00.000Z",
        },
      ],
    });

    expect(spy).toHaveBeenCalledTimes(1);
    expect(result.retryCount).toBe(0);
    expect(result.summary.spokenScript).toBe("Rohan might visit home on Sunday.");
    expect(result.summary.suggestedQuestion).toBeUndefined();
  });

  it("performs at most one targeted repair attempt on invalid JSON and succeeds", async () => {
    const spy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: "not valid json {" } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    headline: "Rohan might visit on Sunday.",
                    spokenScript:
                      "Rohan might visit home on Sunday, and his ticket is not confirmed yet.",
                    speaker: "Rohan",
                    certainty: "tentative",
                    deliveryTone: "tentative",
                    suggestedQuestion:
                      "Rohan, have you been able to confirm your Sunday plans?",
                    sourceIds: ["s1"],
                    languageCode: "en-IN",
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const result = await generateEditionWithSarvam105B({
      familyId: SANDBOX_FAMILY_ID,
      targetLanguage: "en-IN",
      notes: [
        {
          id: "n1",
          authorId: "rohan",
          authorName: "Rohan",
          locale: "en-IN",
          transcript:
            "Dadi, I might visit home on Sunday. My ticket is not confirmed yet.",
          createdAt: "2026-12-25T10:00:00.000Z",
        },
      ],
    });

    expect(spy).toHaveBeenCalledTimes(2);
    expect(result.retryCount).toBe(1);
    expect(result.summary.certainty).toBe("tentative");
    expect(result.summary.suggestedQuestion).toBe(
      "Rohan, have you been able to confirm your Sunday plans?"
    );
  });

  it("omits a question addressing the recipient instead of source author without wasting a retry", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  headline: "Rohan's interview moved to Tuesday.",
                  spokenScript: "Rohan's interview has been postponed to Tuesday.",
                  speaker: "Rohan",
                  certainty: "confirmed",
                  deliveryTone: "reminder",
                  suggestedQuestion: "Papa, how are you feeling about the new timing?",
                  sourceIds: ["s1"],
                  languageCode: "en-IN",
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const result = await generateEditionWithSarvam105B({
      familyId: SANDBOX_FAMILY_ID,
      targetLanguage: "en-IN",
      notes: [
        {
          id: "n-interview",
          authorId: "rohan",
          authorName: "Rohan",
          locale: "en-IN",
          transcript: "Papa, my interview has been postponed to Tuesday.",
          createdAt: "2026-12-25T10:05:00.000Z",
        },
      ],
    });

    expect(spy).toHaveBeenCalledTimes(1);
    expect(result.retryCount).toBe(0);
    expect(result.summary.certainty).toBe("confirmed");
    expect(result.summary.suggestedQuestion).toBeUndefined();
  });
});

describe("Speaker identity, tentative grounding, and narration fluency", () => {
  it("rejects questions addressing the wrong family member and prefers name-free when ambiguous", () => {
    expect(isQuestionAddressingWrongMember("Dadi, when will Rohan arrive?", "rohan")).toBe(true);
    expect(isQuestionAddressingWrongMember("Papa, how are you feeling about the new timing?", "rohan")).toBe(true);
    expect(isQuestionAddressingWrongMember("Rohan, have you confirmed your Sunday plans?", "rohan")).toBe(false);
    expect(isQuestionAddressingWrongMember("पापा, अब आप कैसा महसूस कर रहे हैं?", "papa")).toBe(false);
    expect(isQuestionAddressingWrongMember("Have you confirmed your Sunday plans?", "rohan")).toBe(false);
    expect(isQuestionAddressingWrongMember("Have you confirmed your Sunday plans?", undefined)).toBe(false);
    expect(isQuestionAddressingWrongMember("Dadi, are your plans confirmed?", undefined)).toBe(true);
  });

  it("rejects tentative-event questions implying confirmed arrival", () => {
    expect(
      hasImpliedConfirmedArrival("Dadi, when do you think Rohan might arrive on Sunday?", "tentative")
    ).toBe(true);
    expect(
      hasImpliedConfirmedArrival("What time are you arriving on Sunday?", "tentative")
    ).toBe(true);
    expect(
      hasImpliedConfirmedArrival("Rohan, have you confirmed your Sunday plans?", "tentative")
    ).toBe(false);
    expect(
      hasImpliedConfirmedArrival("कितने बजे पहुँचोगे?", "tentative")
    ).toBe(true);
    expect(
      hasImpliedConfirmedArrival("What time are you arriving on Sunday?", "confirmed")
    ).toBe(false);
  });

  it("cleans accidental repeated phrase glitches while preserving legitimate emphasis", () => {
    expect(
      cleanRepeatedPhraseGlitch("आज बगीचे में पापा, बगीचे में पहला गुलाब खिला है।")
    ).toBe("पापा, आज बगीचे में पहला गुलाब खिला है।");
    expect(
      cleanRepeatedPhraseGlitch("In the garden, in the garden the first rose bloomed.")
    ).toBe("In the garden the first rose bloomed.");
    expect(cleanRepeatedPhraseGlitch("बहुत बहुत धन्यवाद।")).toBe("बहुत बहुत धन्यवाद।");
    expect(cleanRepeatedPhraseGlitch("I am very very happy today.")).toBe("I am very very happy today.");
  });

  it("resolveCallStarter suppresses wrong-member questions while preserving non-self contact", () => {
    const note = makeNote({
      id: "note-rohan-to-papa",
      authorId: "rohan",
      authorName: "Rohan",
      recipientId: "papa",
      transcript: "Papa, my interview has been postponed to Tuesday.",
    });
    const edition = makeEdition({
      sourceIds: ["note-rohan-to-papa"],
      speakerId: "rohan",
      certainty: "confirmed",
      suggestedQuestion: "Papa, how are you feeling about the new timing?",
      languageCode: "en-IN",
    });

    const res = resolveCallStarter({
      note,
      edition,
      viewerId: "papa",
      targetLanguage: "en-IN",
    });

    expect(res.contactId).toBe("rohan");
    expect(res.question).toBeNull();
  });
});
