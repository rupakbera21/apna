import { describe, expect, it } from "vitest";
import {
  buildIstDate,
  buildIstPresetDate,
  buildReminderIcs,
  formatIstReminderLabel,
  normalizeDevanagariDigits,
  parseCustomIstDateTime,
  parseRelativeTimeInIst,
} from "@/lib/assistant-time";
import {
  applyPrismPolicyOverrides,
  buildLocalFollowUpFallback,
  hasQuotedThirdPartyPlan,
  resolveActiveCallsSource,
  selectViewerReminders,
} from "@/lib/assistant-selectors";
import { SHARMA_MEMBERS } from "@/lib/sample-data";
import type { CallReminder, PrismNormalizedDecision } from "@/lib/assistant-contracts";

describe("IST relative time parser & RFC 5545 ICS export", () => {
  const anchor = "2026-12-26T04:30:00.000Z"; // 2026-12-26 10:00 IST
  const now = new Date("2026-12-26T04:30:00.000Z");

  it("normalizes Devanagari digits accurately", () => {
    expect(normalizeDevanagariDigits("कल शाम ७:३० बजे")).toBe("कल शाम 7:30 बजे");
  });

  it("resolves explicit English and Hindi future times in Asia/Kolkata", () => {
    const en = parseRelativeTimeInIst("I will call tomorrow at 7 pm.", anchor, now);
    expect(en.needsClarification).toBe(false);
    expect(en.dueAtIso).toBe("2026-12-27T13:30:00.000Z"); // 19:00 IST
    expect(formatIstReminderLabel(en.dueAtIso!, "en-IN")).toContain("IST");

    const hi = parseRelativeTimeInIst("दादी, मैं कल शाम सात बजे आपको फ़ोन करूँगा।", anchor, now);
    expect(hi.needsClarification).toBe(false);
    expect(hi.dueAtIso).toBe("2026-12-27T13:30:00.000Z");

    const hiDigit = parseRelativeTimeInIst("कल शाम ७ बजे फ़ोन करूँगी।", anchor, now);
    expect(hiDigit.needsClarification).toBe(false);
    expect(hiDigit.dueAtIso).toBe("2026-12-27T13:30:00.000Z");
  });

  it("handles past tense, negation, and ambiguous time safely", () => {
    expect(parseRelativeTimeInIst("मैं कल डॉक्टर के पास गया था।", anchor, now).dueAtIso).toBeNull();
    expect(parseRelativeTimeInIst("मैं कल फ़ोन नहीं कर पाऊँगा।", anchor, now).dueAtIso).toBeNull();
    expect(parseRelativeTimeInIst("I might come home on Friday.", anchor, now).needsClarification).toBe(true);
    expect(parseRelativeTimeInIst("Call tomorrow sometime.", anchor, now).needsClarification).toBe(true);
  });

  it("rejects impossible calendar dates like Feb 30", () => {
    expect(buildIstDate(2026, 2, 30, 19, 0)).toBeNull();
  });

  it("builds a privacy-safe RFC 5545 .ics file with generic title and CRLF", () => {
    const ics = buildReminderIcs({
      uid: "rem-123",
      dueAtIso: "2026-12-27T13:30:00.000Z",
      summary: "Call home",
    });
    expect(ics).toContain("\r\n");
    expect(ics).toContain("UID:rem-123@apna.local");
    expect(ics).toContain("DTSTART:20261227T133000Z");
    expect(ics).toContain("DTEND:20261227T134500Z");
    expect(ics).toContain("SUMMARY:Call home");
    expect(ics).not.toContain("mango");
    expect(ics).not.toContain("http");
  });
});

describe("Prism decision safety overrides & reminder viewer scoping", () => {
  const baseDecision: PrismNormalizedDecision = {
    intent: "promise",
    intentConfidence: 0.9,
    intentProbability: 0.9,
    nextStep: "offer",
    nextStepConfidence: 0.9,
    nextStepProbability: 0.9,
    sensitiveProbability: 0.05,
    suppressedForSensitivity: false,
    modelId: "sarvam-prism",
  };

  it("suppresses proactive help when sensitivity >= 0.30", () => {
    const out = applyPrismPolicyOverrides(
      { ...baseDecision, sensitiveProbability: 0.35 },
      "I will call tomorrow at 7 pm.",
      "self"
    );
    expect(out.suppressed).toBe(true);
    expect(out.nextStep).toBe("skip");
    expect(out.proposeReminder).toBe(false);
  });

  it("overrides promise on negation or tentative language and blocks non-self offers", () => {
    expect(applyPrismPolicyOverrides(baseDecision, "I won't be able to call tomorrow.", "self").nextStep).toBe("skip");
    expect(applyPrismPolicyOverrides(baseDecision, "I might come home on Friday.", "self").intent).toBe("tentative");
    expect(applyPrismPolicyOverrides(baseDecision, "I will call tomorrow at 7 pm.", "other").proposeReminder).toBe(false);
    expect(applyPrismPolicyOverrides(baseDecision, "I will call tomorrow at 7 pm.", "self").proposeReminder).toBe(true);
  });

  it("builds cautious local fallbacks for offline use", () => {
    expect(
      buildLocalFollowUpFallback({
        text: "मैं कल फ़ोन नहीं कर पाऊँगा।",
        speakerRole: "other",
        speakerLabel: "Rohan",
        locale: "hi-IN",
        sourceKind: "note",
      }).decision.nextStep
    ).toBe("skip");
    expect(
      buildLocalFollowUpFallback({
        text: "I might come home on Friday.",
        speakerRole: "other",
        speakerLabel: "Rohan",
        locale: "en-IN",
        sourceKind: "note",
      }).proposeReminder
    ).toBe(false);
  });

  it("scopes reminders strictly to the viewer and orders overdue first", () => {
    const now = new Date("2026-12-27T10:00:00.000Z");
    const make = (id: string, ownerId: CallReminder["ownerId"], dueAtIso: string, state: CallReminder["state"] = "confirmed"): CallReminder => ({
      id,
      familyId: "sharma-sandbox",
      ownerId,
      contactId: "dadi",
      contactName: "Dadi",
      sourceKind: "note",
      sourceId: "n1",
      sourceRevision: "rev1",
      sourceTitle: "Note",
      purpose: "Call Dadi",
      question: null,
      evidenceQuote: null,
      rawTimePhrase: null,
      dueAtIso,
      timeZone: "Asia/Kolkata",
      state,
      origin: "user-confirmed",
      createdAtIso: "2026-12-26T00:00:00.000Z",
    });

    const list = [
      make("r-future", "rohan", "2026-12-28T10:00:00.000Z"),
      make("r-overdue", "rohan", "2026-12-27T08:00:00.000Z"),
      make("r-other-actor", "dadi", "2026-12-27T08:00:00.000Z"),
      make("r-dismissed", "rohan", "2026-12-27T08:00:00.000Z", "dismissed"),
    ];
    const res = selectViewerReminders(list, "rohan", now);
    expect(res.active.map((r) => r.id)).toEqual(["r-overdue", "r-future"]);
    expect(res.overdueCount).toBe(1);
  });

  it("rolls over year end (2026-12-31 -> 2027-01-01 19:00 IST) and leap day correctly", () => {
    const yearEnd = new Date("2026-12-31T05:00:00.000Z");
    const tomorrow7pm = buildIstPresetDate(yearEnd, 1, 19, 0);
    expect(tomorrow7pm?.toISOString()).toBe("2027-01-01T13:30:00.000Z");

    const preLeap = new Date("2024-02-28T05:00:00.000Z");
    const leap7pm = buildIstPresetDate(preLeap, 1, 19, 0);
    expect(leap7pm?.toISOString()).toBe("2024-02-29T13:30:00.000Z");

    expect(parseCustomIstDateTime("2026-02-30T19:00")).toBeNull();
    expect(parseCustomIstDateTime("2026-12-27T16:00")?.toISOString()).toBe("2026-12-27T10:30:00.000Z");
  });

  it("resolves 4 pm tomorrow correctly and blocks quoted third-party promises", () => {
    const anchor = "2026-12-26T04:30:00.000Z";
    const now = new Date(anchor);
    const parsed = parseRelativeTimeInIst("Dadi, I will call tomorrow at 4 pm.", anchor, now);
    expect(parsed.dueAtIso).toBe("2026-12-27T10:30:00.000Z"); // 16:00 IST
    expect(parsed.needsClarification).toBe(false);

    const quoted = 'Rohan said "I will call tomorrow at 4 pm."';
    expect(hasQuotedThirdPartyPlan(quoted)).toBe(true);
    expect(applyPrismPolicyOverrides(baseDecision, quoted, "self").proposeReminder).toBe(false);
    expect(
      buildLocalFollowUpFallback({
        text: quoted,
        speakerRole: "self",
        speakerLabel: "Rohan",
        listenerLabel: "Dadi",
        locale: "en-IN",
        sourceKind: "note",
      }).proposeReminder
    ).toBe(false);
  });

  it("resolves Rohan -> Dadi self promise vs Dadi receiving it as other", () => {
    const note = {
      id: "n-promise",
      authorId: "rohan" as const,
      authorName: "Rohan",
      recipientId: "dadi" as const,
      transcript: "Dadi, I will call tomorrow at 4 pm.",
      createdAt: "2026-12-26T04:30:00.000Z",
    };

    const asRohan = resolveActiveCallsSource({
      viewerId: "rohan",
      viewerName: "Rohan",
      members: SHARMA_MEMBERS,
      handoff: null,
      memory: null,
      latestNote: note,
      locale: "en-IN",
    });
    expect(asRohan?.speakerRole).toBe("self");
    expect(asRohan?.speakerLabel).toBe("Rohan");
    expect(asRohan?.listenerLabel).toBe("Dadi");
    expect(asRohan?.contactId).toBe("dadi");

    const asDadi = resolveActiveCallsSource({
      viewerId: "dadi",
      viewerName: "Dadi",
      members: SHARMA_MEMBERS,
      handoff: null,
      memory: null,
      latestNote: note,
      locale: "en-IN",
    });
    expect(asDadi?.speakerRole).toBe("other");
    expect(asDadi?.speakerLabel).toBe("Rohan");
    expect(asDadi?.listenerLabel).toBe("Dadi");
    expect(asDadi?.contactId).toBe("rohan");
  });

  it("uses memory.savedAt & approvedText and drops deleted memory handoffs", () => {
    const handoff = {
      sourceKind: "memory" as const,
      sourceId: "m-pickle",
      sourceRevision: "Approved text",
      sourceTitle: "From Dadi’s mango pickle",
      contactId: "dadi" as const,
      question: "दादी, मसाला कब डालना है?",
      origin: "sample" as const,
    };
    const memory = {
      id: "m-pickle",
      title: "Dadi’s mango pickle",
      approvedText: "पहले आम धोकर अच्छी तरह सुखा लें।",
      createdAt: "2025-05-01T10:00:00.000Z",
      storytellerId: "dadi" as const,
      recipientId: "rohan",
    };
    const latestNote = {
      id: "n-latest",
      authorId: "rohan" as const,
      authorName: "Rohan",
      recipientId: "papa" as const,
      transcript: "Papa, calling you soon.",
      createdAt: "2026-12-26T10:00:00.000Z",
    };

    const withMem = resolveActiveCallsSource({
      viewerId: "rohan",
      viewerName: "Rohan",
      members: SHARMA_MEMBERS,
      handoff,
      memory,
      latestNote,
      locale: "en-IN",
    });
    expect(withMem?.sourceKind).toBe("memory");
    expect(withMem?.sourceCreatedAt).toBe("2025-05-01T10:00:00.000Z");
    expect(withMem?.approvedText).toBe("पहले आम धोकर अच्छी तरह सुखा लें।");

    const afterDelete = resolveActiveCallsSource({
      viewerId: "rohan",
      viewerName: "Rohan",
      members: SHARMA_MEMBERS,
      handoff,
      memory: null,
      latestNote,
      locale: "en-IN",
    });
    expect(afterDelete?.sourceKind).toBe("note");
    expect(afterDelete?.sourceId).toBe("n-latest");
  });

  it("blocks third-party, conditional, alternative, and negated-time false promises", () => {
    const anchor = "2026-12-26T04:30:00.000Z";
    const now = new Date(anchor);

    const thirdParty = [
      "Dadi, Papa will call tomorrow at 4 pm.",
      "Papa said he will call tomorrow at 7 pm.",
      "I will call tomorrow at 7 pm if I can.",
    ];
    for (const text of thirdParty) {
      expect(applyPrismPolicyOverrides(baseDecision, text, "self").proposeReminder).toBe(false);
      expect(
        buildLocalFollowUpFallback({
          text,
          speakerRole: "self",
          speakerLabel: "Rohan",
          listenerLabel: "Dadi",
          locale: "en-IN",
          sourceKind: "note",
          sourceCreatedAt: anchor,
          now,
        }).proposeReminder
      ).toBe(false);
    }

    const alt = parseRelativeTimeInIst("I will call tomorrow at 4 pm or 7 pm.", anchor, now);
    expect(alt.dueAtIso).toBeNull();
    expect(alt.needsClarification).toBe(true);

    const corrected = parseRelativeTimeInIst("I will call tomorrow, not at 4 pm but at 7 pm.", anchor, now);
    expect(corrected.dueAtIso).toBe("2026-12-27T13:30:00.000Z"); // 19:00 IST, never 4 pm!
  });

  it("includes full approvedText revision in scopeKey", () => {
    const baseText = "1234567890123456789012345678901234567890-A";
    const editedText = "1234567890123456789012345678901234567890-B";
    const a = resolveActiveCallsSource({
      viewerId: "rohan",
      viewerName: "Rohan",
      members: SHARMA_MEMBERS,
      handoff: null,
      memory: null,
      latestNote: { id: "n1", authorId: "rohan", authorName: "Rohan", recipientId: "dadi", transcript: baseText, createdAt: "2026-12-26T04:30:00.000Z" },
      locale: "en-IN",
    });
    const b = resolveActiveCallsSource({
      viewerId: "rohan",
      viewerName: "Rohan",
      members: SHARMA_MEMBERS,
      handoff: null,
      memory: null,
      latestNote: { id: "n1", authorId: "rohan", authorName: "Rohan", recipientId: "dadi", transcript: editedText, createdAt: "2026-12-26T04:30:00.000Z" },
      locale: "en-IN",
    });
    expect(a?.scopeKey).not.toBe(b?.scopeKey);
  });

  it("handles alternative times, curly apostrophes, and train conditional cleanly", () => {
    const anchor = "2026-12-26T04:30:00.000Z";
    const now = new Date(anchor);

    for (const phrase of [
      "I will call tomorrow at 4 pm or at 7 pm.",
      "I will call tomorrow at 4 or 7 pm.",
    ]) {
      const res = parseRelativeTimeInIst(phrase, anchor, now);
      expect(res.dueAtIso).toBeNull();
      expect(res.needsClarification).toBe(true);
    }

    const cond = "I will call tomorrow at 7 pm if the train is on time.";
    expect(applyPrismPolicyOverrides(baseDecision, cond, "self").proposeReminder).toBe(false);
    expect(
      buildLocalFollowUpFallback({
        text: cond,
        speakerRole: "self",
        speakerLabel: "Rohan",
        listenerLabel: "Dadi",
        locale: "en-IN",
        sourceKind: "note",
        sourceCreatedAt: anchor,
        now,
      }).proposeReminder
    ).toBe(false);

    const curly = "I\u2019ll call tomorrow at 4 pm.";
    expect(applyPrismPolicyOverrides(baseDecision, curly, "self").proposeReminder).toBe(true);
    expect(parseRelativeTimeInIst(curly, anchor, now).dueAtIso).toBe("2026-12-27T10:30:00.000Z");
  });
});
