import { describe, expect, it } from "vitest";
import {
  ALL_LOCALES,
  INDIAN_LOCALES,
  LANGUAGE_REGISTRY,
  PRIVATE_STORAGE_LOCALES,
  SupportedLocaleSchema,
  detectScriptFamilyHint,
  isPrivateStorageLocale,
  normalizeLocaleTag,
  searchLanguages,
  toSarvamSttLocale,
  toSarvamTranslateLocale,
  toSarvamTtsLocale,
} from "@/lib/languages";
import { UI_CATALOGS, interpolate } from "@/lib/i18n/messages";
import {
  VERIFIED_BULBUL_SPEAKERS,
  resolveVoiceProfile,
} from "@/lib/voice-profiles";
import {
  detectScriptLocale,
  translateWithMayura,
  validateFieldScript,
} from "@/lib/server/sarvam/translate";

describe("Day 3.1 language registry", () => {
  it("contains 10 Indian languages plus Indian English companion in canonical order", () => {
    expect(ALL_LOCALES).toHaveLength(11);
    expect(INDIAN_LOCALES).toHaveLength(10);
    expect(INDIAN_LOCALES).not.toContain("en-IN");
    expect(ALL_LOCALES[0]).toBe("hi-IN");
    expect(ALL_LOCALES[10]).toBe("en-IN");
    for (const code of ALL_LOCALES) {
      expect(SupportedLocaleSchema.safeParse(code).success).toBe(true);
      const meta = LANGUAGE_REGISTRY[code];
      expect(meta.nativeName.trim().length).toBeGreaterThan(0);
      expect(meta.englishName.trim().length).toBeGreaterThan(0);
      expect(meta.sampleNote.trim().length).toBeGreaterThan(0);
    }
  });

  it("maps Odia canonical or-IN to od-IN only at Mayura and Bulbul adapters", () => {
    expect(normalizeLocaleTag("od-IN")).toBe("or-IN");
    expect(normalizeLocaleTag("or-in")).toBe("or-IN");
    expect(normalizeLocaleTag("bn-IN")).toBe("bn-IN");
    expect(normalizeLocaleTag("xx-YY")).toBeNull();

    expect(toSarvamTranslateLocale("or-IN")).toBe("od-IN");
    expect(toSarvamTtsLocale("or-IN")).toBe("od-IN");
    expect(toSarvamSttLocale("or-IN")).toBe("or-IN");
  });

  it("supports searching by native name, English exonym, and common aliases", () => {
    expect(searchLanguages("bangla").map((m) => m.code)).toContain("bn-IN");
    expect(searchLanguages("oriya").map((m) => m.code)).toContain("or-IN");
    expect(searchLanguages("gurmukhi").map((m) => m.code)).toContain("pa-IN");
    expect(searchLanguages("தமிழ்").map((m) => m.code)).toContain("ta-IN");
    expect(searchLanguages("no-such-lang")).toHaveLength(0);
  });

  it("keeps private storage locale boundary strictly English and Hindi", () => {
    expect(PRIVATE_STORAGE_LOCALES).toEqual(["en-IN", "hi-IN"]);
    expect(isPrivateStorageLocale("hi-IN")).toBe(true);
    expect(isPrivateStorageLocale("en-IN")).toBe(true);
    expect(isPrivateStorageLocale("bn-IN")).toBe(false);
    expect(isPrivateStorageLocale("ta-IN")).toBe(false);
  });
});

describe("Day 3.1 UI catalogs & interpolation", () => {
  it("has complete non-empty localized copy and placeholder parity across all 11 locales", () => {
    const enKeys = Object.keys(UI_CATALOGS["en-IN"]) as Array<keyof (typeof UI_CATALOGS)["en-IN"]>;
    for (const locale of ALL_LOCALES) {
      const cat = UI_CATALOGS[locale];
      for (const section of enKeys) {
        const enSection = UI_CATALOGS["en-IN"][section] as Record<string, string>;
        const locSection = cat[section] as Record<string, string>;
        for (const key of Object.keys(enSection)) {
          expect(typeof locSection[key], `${locale}.${section}.${key}`).toBe("string");
          expect(locSection[key].trim().length, `${locale}.${section}.${key}`).toBeGreaterThan(0);
        }
      }
      expect(cat.home.listenIn).toContain("{lang}");
      expect(cat.language.savedToast).toContain("{lang}");
      expect(interpolate(cat.home.listenIn, { lang: LANGUAGE_REGISTRY[locale].nativeName })).not.toContain("{lang}");
    }
  });
});

describe("Day 3.1 script hints, translation bypass & Bulbul allowlist", () => {
  it("identifies script families across all 10 scripts without mislabelling Indic as Hindi", () => {
    expect(detectScriptFamilyHint(LANGUAGE_REGISTRY["bn-IN"].sampleNote)).toBe("Bengali");
    expect(detectScriptFamilyHint(LANGUAGE_REGISTRY["ta-IN"].sampleNote)).toBe("Tamil");
    expect(detectScriptFamilyHint(LANGUAGE_REGISTRY["te-IN"].sampleNote)).toBe("Telugu");
    expect(detectScriptFamilyHint(LANGUAGE_REGISTRY["kn-IN"].sampleNote)).toBe("Kannada");
    expect(detectScriptFamilyHint(LANGUAGE_REGISTRY["ml-IN"].sampleNote)).toBe("Malayalam");
    expect(detectScriptFamilyHint(LANGUAGE_REGISTRY["gu-IN"].sampleNote)).toBe("Gujarati");
    expect(detectScriptFamilyHint(LANGUAGE_REGISTRY["pa-IN"].sampleNote)).toBe("Gurmukhi");
    expect(detectScriptFamilyHint(LANGUAGE_REGISTRY["or-IN"].sampleNote)).toBe("Odia");
    // Hindi and Marathi share Devanagari
    expect(detectScriptFamilyHint(LANGUAGE_REGISTRY["hi-IN"].sampleNote)).toBe("Devanagari");
    expect(detectScriptFamilyHint(LANGUAGE_REGISTRY["mr-IN"].sampleNote)).toBe("Devanagari");
    expect(detectScriptLocale(LANGUAGE_REGISTRY["bn-IN"].sampleNote)).toBe("bn-IN");
    expect(validateFieldScript(LANGUAGE_REGISTRY["ta-IN"].sampleNote, "ta-IN")).toBe(true);
    expect(validateFieldScript(LANGUAGE_REGISTRY["bn-IN"].sampleNote, "en-IN")).toBe(false);
  });

  it("bypasses Mayura on every same-language pair across all 11 locales", async () => {
    for (const locale of ALL_LOCALES) {
      const res = await translateWithMayura({
        text: LANGUAGE_REGISTRY[locale].sampleNote,
        sourceLanguage: locale,
        targetLanguage: locale,
      });
      expect(res.skipped).toBe(true);
      expect(res.chunkCount).toBe(0);
      expect(res.translatedText).toBe(LANGUAGE_REGISTRY[locale].sampleNote);
    }
  });

  it("resolves only verified Bulbul v4 Flash speaker IDs across all 11 locales", () => {
    for (const locale of ALL_LOCALES) {
      const voice = resolveVoiceProfile({
        actorId: "dadi",
        languageCode: locale,
        deliveryTone: "caring",
      });
      expect(VERIFIED_BULBUL_SPEAKERS.has(voice.speakerId)).toBe(true);
      if (locale === "hi-IN" || locale === "en-IN") {
        expect(voice.usedFallbackProfile).toBe(false);
      } else {
        expect(voice.usedFallbackProfile).toBe(true);
      }
    }
  });
});
