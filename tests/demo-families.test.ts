import { getListeningLabel, getSaathiGoodbye } from "@/lib/voice-saathi-constants";
import { describe, expect, it } from "vitest";
import { ALL_LOCALES } from "@/lib/languages";
import {
  DEFAULT_DEMO_FAMILY_ID,
  DEMO_FAMILIES,
  DEMO_FAMILY_IDS,
  DEMO_FAMILY_LIST,
  getDemoFamily,
  getDemoFamilyName,
  isDemoFamiliesEnabled,
  isDemoFamilyId,
  validateDemoRegistry,
} from "@/lib/demo-families";
import { selectEdition, suggestedRecipient, visibleNotes } from "@/lib/selection";
import { resolveVoiceIntent } from "@/lib/voice-intent";
import { asNavigation } from "@/lib/voice-navigation";

describe("Day 3.2 demo family registry", () => {
  it("contains three unique, referentially valid fictional households", () => {
    expect(DEMO_FAMILY_IDS).toEqual([
      "sharma-sandbox",
      "chatterjee-sandbox",
      "iyer-sandbox",
    ]);
    expect(DEMO_FAMILY_LIST).toHaveLength(3);
    expect(DEFAULT_DEMO_FAMILY_ID).toBe("sharma-sandbox");

    const validation = validateDemoRegistry();
    expect(validation.errors).toEqual([]);
    expect(validation.ok).toBe(true);
  });

  it("rejects unknown family IDs safely", () => {
    expect(isDemoFamilyId("sharma-sandbox")).toBe(true);
    expect(isDemoFamilyId("chatterjee-sandbox")).toBe(true);
    expect(isDemoFamilyId("iyer-sandbox")).toBe(true);
    expect(isDemoFamilyId("unknown-family")).toBe(false);
    expect(isDemoFamilyId("")).toBe(false);
    expect(getDemoFamilyName("chatterjee-sandbox", "bn-IN")).toBe("চ্যাটার্জি পরিবার");
    expect(getDemoFamilyName("iyer-sandbox", "ta-IN")).toBe("ஐயர் குடும்பம்");
  });

  it("strictly isolates notes across households even when slot IDs match", () => {
    const chatterjeeNotes = DEMO_FAMILIES["chatterjee-sandbox"].createSeedNotes();
    const iyerNotes = DEMO_FAMILIES["iyer-sandbox"].createSeedNotes();
    const combined = [...chatterjeeNotes, ...iyerNotes];

    // Sharma viewer must NEVER see Chatterjee or Iyer notes
    expect(visibleNotes(combined, "rohan", "sharma-sandbox")).toHaveLength(0);
    expect(visibleNotes(chatterjeeNotes, "rohan", "iyer-sandbox")).toHaveLength(0);

    // Exact household match allows access
    expect(visibleNotes(chatterjeeNotes, "rohan", "chatterjee-sandbox")).toHaveLength(1);
    expect(visibleNotes(iyerNotes, "dadi", "iyer-sandbox")).toHaveLength(1);

    // selectEdition throws on cross-family mismatch
    expect(() =>
      selectEdition(chatterjeeNotes[0], "rohan", "bn-IN", "sharma-sandbox")
    ).toThrow("Note unavailable");
    expect(() =>
      selectEdition(iyerNotes[0], "rohan", "ta-IN", "chatterjee-sandbox")
    ).toThrow("Note unavailable");
  });

  it("resolves suggested recipients strictly within the active household", () => {
    const chat = getDemoFamily("chatterjee-sandbox");
    const iyer = getDemoFamily("iyer-sandbox");
    expect(
      suggestedRecipient("Ma, exam moved to Thursday.", "rohan", chat.members, chat.memberIds)
    ).toBe("dadi");
    expect(
      suggestedRecipient("Dadi, hello!", "rohan", chat.members, chat.memberIds)
    ).toBeUndefined();
    expect(
      suggestedRecipient("Paati, can I practise?", "rohan", iyer.members, iyer.memberIds)
    ).toBe("dadi");
    expect(
      suggestedRecipient("Ma, hello!", "rohan", iyer.members, iyer.memberIds)
    ).toBeUndefined();
  });

  it("provides all 3 families × 11 locales opening bulletins preserving key facts", () => {
    for (const fam of DEMO_FAMILY_LIST) {
      for (const locale of ALL_LOCALES) {
        const ed = fam.createOpeningEdition(locale);
        expect(ed.familyId).toBe(fam.id);
        expect(ed.languageCode).toBe(locale);
        expect(ed.sourceIds[0]).toBe(fam.openingNoteId);
        expect(ed.headline.trim().length).toBeGreaterThan(0);
        expect(ed.spokenScript.trim().length).toBeGreaterThan(0);
        expect(ed.isLiveModel).toBe(false);
        expect(ed.isLiveAudio).toBe(false);
      }
    }
    expect(DEMO_FAMILIES["sharma-sandbox"].createOpeningEdition("en-IN").headline).toContain("might");
    expect(DEMO_FAMILIES["chatterjee-sandbox"].createOpeningEdition("en-IN").headline).toContain("Thursday");
    expect(DEMO_FAMILIES["iyer-sandbox"].createOpeningEdition("en-IN").spokenScript).toContain("practise");
  });

  it("defaults demo availability ON unless explicitly disabled by server env", () => {
    const prev = process.env.APNA_DEMO_FAMILIES_ENABLED;
    delete process.env.APNA_DEMO_FAMILIES_ENABLED;
    expect(isDemoFamiliesEnabled()).toBe(true);
    process.env.APNA_DEMO_FAMILIES_ENABLED = "false";
    expect(isDemoFamiliesEnabled()).toBe(false);
    if (prev === undefined) delete process.env.APNA_DEMO_FAMILIES_ENABLED;
    else process.env.APNA_DEMO_FAMILIES_ENABLED = prev;
  });

  it("resolves voice aliases strictly from the active household (rejects absent Papa/Dadi)", () => {
    const chat = getDemoFamily("chatterjee-sandbox");
    const iyer = getDemoFamily("iyer-sandbox");

    const callMa = resolveVoiceIntent({
      utterance: "Call Ma",
      viewerId: "rohan",
      members: chat.members,
      locale: "en-IN",
      // Day 3.2A: scoped household identity
      ...( { allowedMemberIds: chat.memberIds, memberAliases: chat.memberAliases } as Record<string, unknown> ),
    });
    expect(callMa.kind).toBe("CALL_PREVIEW");
    expect(callMa.contactId).toBe("dadi");

    const callPaati = resolveVoiceIntent({
      utterance: "Call Paati",
      viewerId: "rohan",
      members: iyer.members,
      locale: "en-IN",
      ...( { allowedMemberIds: iyer.memberIds, memberAliases: iyer.memberAliases } as Record<string, unknown> ),
    });
    expect(callPaati.kind).toBe("CALL_PREVIEW");
    expect(callPaati.contactId).toBe("dadi");

    // Absent Sharma slots must NEVER resolve inside Chatterjee or Iyer
    for (const fam of [chat, iyer]) {
      for (const badUtterance of ["Call Papa", "Call Dadi", "Call Anjali"]) {
        const res = resolveVoiceIntent({
          utterance: badUtterance,
          viewerId: "rohan",
          members: fam.members,
          locale: "en-IN",
          ...( { allowedMemberIds: fam.memberIds, memberAliases: fam.memberAliases } as Record<string, unknown> ),
        });
        expect(res.kind).not.toBe("CALL_PREVIEW");
        expect(res.contactId).toBeUndefined();
      }
    }
  });

  it("scopes model-fallback asNavigation to active household members & aliases", () => {
    const chat = getDemoFamily("chatterjee-sandbox");
    const iyer = getDemoFamily("iyer-sandbox");
    const chatScope = {
      members: chat.members,
      allowedMemberIds: chat.memberIds,
      memberAliases: chat.memberAliases,
    };
    const iyerScope = {
      members: iyer.members,
      allowedMemberIds: iyer.memberIds,
      memberAliases: iyer.memberAliases,
    };

    // Absent "Dadi" must NEVER be mapped to Ma/Paati via model fallback!
    expect(asNavigation("CALL_PREVIEW", "Call Dadi", "rohan", undefined, chatScope as never)).toBeNull();
    expect(asNavigation("CALL_PREVIEW", "Call Dadi", "rohan", undefined, iyerScope as never)).toBeNull();
    expect(asNavigation("OPEN_CONTACT", "Could you pull up Dadi's profile?", "rohan", undefined, chatScope as never)).toBeNull();

    // Legitimate household names resolve cleanly
    expect(asNavigation("CALL_PREVIEW", "Call Ma please", "rohan", undefined, chatScope as never)?.contactId).toBe("dadi");
    expect(asNavigation("OPEN_CONTACT", "Show Ma's profile", "rohan", undefined, chatScope as never)?.contactId).toBe("dadi");
    expect(asNavigation("CALL_PREVIEW", "Call Paati please", "rohan", undefined, iyerScope as never)?.contactId).toBe("dadi");
  });
});

it("reserves Hindi Dadi terms for the Sharma grandmother", () => {
  expect(getListeningLabel("hi-IN", true)).toContain("दादी");
  expect(getListeningLabel("hi-IN", false)).toBe("आप बोलिए");
  expect(getSaathiGoodbye("hi-IN", false)).not.toContain("दादी");
  expect(getListeningLabel("en-IN", false)).toBe(getListeningLabel("en-IN", true));
});

import { resolveCallStarter } from "@/lib/call-starter";
it.each(DEMO_FAMILY_LIST)("resolves each elder’s caller in $id", home => {
  const note = home.createSeedNotes().find(n => n.authorId === "rohan")!;
  const edition = {...home.createOpeningEdition("en-IN"), sourceIds:[note.id],
    suggestedQuestion: home.members.dadi.name + ", how are you?"};
  const opts = {note, edition, viewerId:"dadi" as const, targetLanguage:"en-IN" as const,
    members:home.members, allowedIds:home.memberIds};
  expect(resolveCallStarter(opts)).toMatchObject({contactName:home.members.rohan.name,question:null});
  expect(resolveCallStarter({...opts,allowedIds:["dadi"]}).contactId).toBeNull();
});
