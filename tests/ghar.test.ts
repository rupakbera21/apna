import { describe, expect, it } from "vitest";
import { DEMO_FAMILY_LIST } from "@/lib/demo-families";
import { ALL_LOCALES } from "@/lib/languages";
import { homeNotes, incomingNotes, openingMessage, homeEdition } from "@/lib/ghar";

describe("Ghar received mail", () => {
  const all = DEMO_FAMILY_LIST.flatMap(homeNotes);
  for (const home of DEMO_FAMILY_LIST) {
    it(home.id+" keeps personal words separate from group radio",()=>{
      const seed=home.createSeedNotes().find(n=>n.id===home.openingNoteId)!;
      for(const lang of ALL_LOCALES){
        const message=openingMessage(home,seed,lang)!;
        expect(message.sourceIds).toEqual([seed.id]);
        expect(message.speakerId).toBe(seed.authorId);
        expect(message.spokenScript).not.toBe(home.createOpeningEdition(lang).spokenScript);
      }
      expect(openingMessage(home,{...seed,edited:true},"en-IN")).toBeUndefined();
      expect(openingMessage(home,{...seed,transcript:"Changed"},"en-IN")).toBeUndefined();
    });
    for (const viewer of home.memberIds) {
      it(home.id + " / " + home.members[viewer].name, () => {
        const inbox = incomingNotes(home, all, viewer);
        expect(inbox.length).toBeGreaterThan(0);
        for (const n of inbox) {
          expect(n.familyId).toBe(home.id);
          expect(n.authorId).not.toBe(viewer);
          expect(n.authorName).toBe(home.members[n.authorId].name);
          expect(n.recipientId ?? viewer).toBe(viewer);
        }
        const sent = {
          ...inbox[0],
          id: "sent",
          authorId: viewer,
          recipientId: inbox[0].authorId,
          isSample: false,
        };
        const reply = {
          ...inbox[0],
          id: "response",
          recipientId: viewer,
          isSample: false,
        };
        expect(incomingNotes(home, [sent, ...all], viewer)).toEqual(inbox);
        expect(incomingNotes(home, [reply, sent, ...all], viewer)[0]).toBe(
          reply,
        );
        const sources = homeEdition(
          home,
          [sent, ...all],
          viewer,
          "en-IN",
        ).sourceIds;
        expect(sources).toEqual([inbox[0].id]);
        for (const id of sources)
          expect(inbox.some((note) => note.id === id)).toBe(true);
      });
    }
    it(home.id + " localised incoming radio", () => {
      for (const lang of ALL_LOCALES) {
        const edition = homeEdition(home, all, home.defaultViewer, lang);
        expect(edition.languageCode).toBe(lang);
        expect(edition.sourceIds).toEqual([home.id + "-hello"]);
      }
    });
  }
});
