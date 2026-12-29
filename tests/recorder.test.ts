import { describe, expect, it } from "vitest";
import { ALL_LOCALES } from "@/lib/languages";
import { recorder, localNoteExample } from "@/lib/i18n/recorder";

describe("recording copy", () => {
  it.each(ALL_LOCALES)("has complete prompts and reset scope in %s", (locale) => {
    const copy = recorder[locale];
    expect(Object.keys(copy)).toEqual(Object.keys(recorder["en-IN"]));
    expect(copy.recipient.match(/\{name\}/g)).toHaveLength(1);
    expect(copy.notice).toContain("Sarvam");
    for (const [key, value] of Object.entries(copy)) {
      expect(value.trim()).not.toBe("");
      if (locale !== "en-IN") expect(value).not.toBe(recorder["en-IN"][key as keyof typeof copy]);
    }
  });

  it("addresses the other family member and keeps custom households separate", () => {
    expect(localNoteExample("bn-IN","chatterjee-sandbox",true)).toMatch(/^মিলি/);
    expect(localNoteExample("bn-IN","chatterjee-sandbox",false)).toMatch(/^মা/);
    expect(localNoteExample("ta-IN","iyer-sandbox",true)).toMatch(/^கவின்/);
    expect(localNoteExample("ta-IN","iyer-sandbox",false)).toMatch(/^பாட்டி/);
    expect(localNoteExample("hi-IN","sharma-sandbox",true)).toMatch(/कब/);
    expect(localNoteExample("bn-IN","local-42",true)).not.toContain("মিলি");
    expect(localNoteExample("ta-IN","local-42",false)).not.toContain("பாட்டி");
  });
});
