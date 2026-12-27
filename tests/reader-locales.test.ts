import { expect, it } from "vitest";
import { DEMO_FAMILY_LIST } from "@/lib/demo-families";
import { reading, saltLine, previewNotice } from "@/lib/i18n/reading";
import { ALL_LOCALES, detectScriptFamilyHint, getLanguageMeta } from "@/lib/languages";
import { readingLines } from "@/lib/virasat";
import { createSamplePickleMemory } from "@/lib/yaadein-selectors";

it.each(ALL_LOCALES)("checks the reader and all three sample bulletins in %s", locale => {
  const script = getLanguageMeta(locale).scriptFamily;
  for (const label of [...Object.values(reading[locale]), saltLine[locale], previewNotice[locale]]) {
    expect(detectScriptFamilyHint(label), label).toBe(script);
  }
  for (const family of DEMO_FAMILY_LIST) {
    const edition = family.createOpeningEdition(locale);
    expect(edition.languageCode).toBe(locale);
    expect(detectScriptFamilyHint(edition.spokenScript)).toBe(script);
  }
  expect(saltLine[locale]).toMatch(/[4४৪੪૪୪]/u);
});

it("keeps the prepared quantity tied to the approved sample", () => {
  expect(readingLines(createSamplePickleMemory())[2]).toBe(saltLine["hi-IN"]);
  expect(saltLine["en-IN"]).toBe("Salt — 4 spoonfuls");
});
