import { describe, expect, it } from "vitest";
import {
  buildIstDate,
  buildReminderIcs,
  formatIstReminderLabel,
  normalizeDevanagariDigits,
  parseRelativeTimeInIst,
} from "@/lib/assistant-time";
import {
  applyPrismPolicyOverrides,
  buildLocalFollowUpFallback,
  selectViewerReminders,
} from "@/lib/assistant-selectors";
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
});
