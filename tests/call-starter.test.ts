import { describe, expect, it } from "vitest";
import type {
  ActorId,
  FamilyNote,
  StoredEdition,
  SupportedLocale,
} from "@/lib/contracts";
import {
  getCallStarterHeading,
  resolveCallStarter,
} from "@/lib/call-starter";
import { SANDBOX_FAMILY_ID } from "@/lib/sample-data";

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
