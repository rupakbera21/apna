import { expect, it } from "vitest";
import { makeHome, themes, type HomeInput } from "@/lib/home-setup";
import { LANGUAGE_LIST } from "@/lib/languages";
const input: HomeInput = {
  name: "Sen",
  me: "Tara",
  other: "Nani",
  selfPortrait: "mili",
  otherPortrait: "ma",
  language: "bn-IN",
  receiver: "ta-IN",
  simple: true,
  palette: "gu-IN",
};
it("gives each language a selectable palette and its own bulletin", () => {
  expect(new Set(Object.values(themes).map((t) => t[1])).size).toBe(11);
  for (const { code } of LANGUAGE_LIST) {
    const home = makeHome({ ...input, language: code, palette: code }, code);
    expect(home.members.rohan.locale).toBe(code);
    expect(home.members.dadi.locale).toBe("ta-IN");
    expect(home.createOpeningEdition(code).spokenScript).toBe(
      home.createSeedNotes()[0].transcript,
    );
    expect(home.createSeedMemories()[0].familyId).toBe(home.id);
  }
});
it("isolates two same-name demos and rejects duplicate profiles", () => {
  const a = makeHome(input, "1"),
    b = makeHome(input, "2");
  expect(a.openingNoteId).not.toBe(b.openingNoteId);
  expect(a.memberAliases).toEqual({ rohan: ["Tara"], dadi: ["Nani"] });
  expect(() => makeHome({ ...input, me: " nani " }, "3")).toThrow();
});
