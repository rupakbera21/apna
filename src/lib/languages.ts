import { banglaGreeting } from "./bengali-speech";
import { z } from "zod";

/**
 * Canonical BCP 47 locale tags supported by APNA Day 3.1.
 * Order matches the reference matrix: 10 Indian languages + Indian English companion.
 */
export const ALL_LOCALES = [
  "hi-IN",
  "bn-IN",
  "ta-IN",
  "te-IN",
  "kn-IN",
  "ml-IN",
  "mr-IN",
  "gu-IN",
  "pa-IN",
  "or-IN",
  "en-IN",
] as const;

export const INDIAN_LOCALES = [
  "hi-IN",
  "bn-IN",
  "ta-IN",
  "te-IN",
  "kn-IN",
  "ml-IN",
  "mr-IN",
  "gu-IN",
  "pa-IN",
  "or-IN",
] as const;

export const SupportedLocaleSchema = z.enum(ALL_LOCALES);
export type SupportedLocale = z.infer<typeof SupportedLocaleSchema>;

/** Private Supabase schema currently enforces English and Hindi only. */
export const PRIVATE_STORAGE_LOCALES = ["en-IN", "hi-IN"] as const;
export type PrivateStorageLocale = (typeof PRIVATE_STORAGE_LOCALES)[number];

export type ScriptFamily =
  | "Devanagari"
  | "Bengali"
  | "Tamil"
  | "Telugu"
  | "Kannada"
  | "Malayalam"
  | "Gujarati"
  | "Gurmukhi"
  | "Odia"
  | "Latin";

export type VoiceSupportStatus = "native-verified" | "cross-lingual-fallback";

export interface LanguageMeta {
  code: SupportedLocale;
  nativeName: string;
  englishName: string;
  aliases: readonly string[];
  scriptFamily: ScriptFamily;
  direction: "ltr";
  intlLocale: string;
  isIndian: boolean;
  /** Provider-specific tag for Mayura v1 (`od-IN` for Odia). */
  sarvamTranslateCode: string;
  /** Provider-specific tag for Bulbul v4 Flash (`od-IN` for Odia). */
  sarvamTtsCode: string;
  /** Provider-specific tag for Saaras v4 (`or-IN` for Odia). */
  sarvamSttCode: string;
  voiceSupport: VoiceSupportStatus;
  /** Honest fictional sample note (never auto-sent to any provider). */
  sampleNote: string;
  /** Short CSS font-family stack hint. */
  fontHint: string;
}

export const LANGUAGE_REGISTRY: Record<SupportedLocale, LanguageMeta> = {
  "hi-IN": {
    code: "hi-IN",
    nativeName: "हिन्दी",
    englishName: "Hindi",
    aliases: ["hindi", "hin", "devanagari"],
    scriptFamily: "Devanagari",
    direction: "ltr",
    intlLocale: "hi-IN",
    isIndian: true,
    sarvamTranslateCode: "hi-IN",
    sarvamTtsCode: "hi-IN",
    sarvamSttCode: "hi-IN",
    voiceSupport: "native-verified",
    sampleNote: "दादी, मुझे पुराना आम के अचार का मर्तबान मिल गया। मसाला कब डालना है?",
    fontHint: "var(--font-devanagari), var(--font-body), sans-serif",
  },
  "bn-IN": {
    code: "bn-IN",
    nativeName: "বাংলা",
    englishName: "Bengali",
    aliases: ["bengali", "bangla", "ben"],
    scriptFamily: "Bengali",
    direction: "ltr",
    intlLocale: "bn-IN",
    isIndian: true,
    sarvamTranslateCode: "bn-IN",
    sarvamTtsCode: "bn-IN",
    sarvamSttCode: "bn-IN",
    voiceSupport: "cross-lingual-fallback",
    sampleNote: "ঠাম্মা, আমি পুরোনো আমের আচারের বয়ামটা খুঁজে পেয়েছি। মশলা কখন দিতে হবে?",
    fontHint: "'Noto Sans Bengali', 'Nirmala UI', var(--font-body), sans-serif",
  },
  "ta-IN": {
    code: "ta-IN",
    nativeName: "தமிழ்",
    englishName: "Tamil",
    aliases: ["tamil", "tam"],
    scriptFamily: "Tamil",
    direction: "ltr",
    intlLocale: "ta-IN",
    isIndian: true,
    sarvamTranslateCode: "ta-IN",
    sarvamTtsCode: "ta-IN",
    sarvamSttCode: "ta-IN",
    voiceSupport: "cross-lingual-fallback",
    sampleNote: "பாட்டி, பழைய மாங்காய் ஊறுகாய் ஜாடியை கண்டுபிடித்தேன். மசாலா எப்போது சேர்க்கணும்?",
    fontHint: "'Noto Sans Tamil', 'Nirmala UI', var(--font-body), sans-serif",
  },
  "te-IN": {
    code: "te-IN",
    nativeName: "తెలుగు",
    englishName: "Telugu",
    aliases: ["telugu", "tel"],
    scriptFamily: "Telugu",
    direction: "ltr",
    intlLocale: "te-IN",
    isIndian: true,
    sarvamTranslateCode: "te-IN",
    sarvamTtsCode: "te-IN",
    sarvamSttCode: "te-IN",
    voiceSupport: "cross-lingual-fallback",
    sampleNote: "నానమ్మ, పాత మామిడికాయ ఊరగాయ జాడీ దొరికింది. మసాలా ఎప్పుడు కలపాలి?",
    fontHint: "'Noto Sans Telugu', 'Nirmala UI', var(--font-body), sans-serif",
  },
  "kn-IN": {
    code: "kn-IN",
    nativeName: "ಕನ್ನಡ",
    englishName: "Kannada",
    aliases: ["kannada", "kan"],
    scriptFamily: "Kannada",
    direction: "ltr",
    intlLocale: "kn-IN",
    isIndian: true,
    sarvamTranslateCode: "kn-IN",
    sarvamTtsCode: "kn-IN",
    sarvamSttCode: "kn-IN",
    voiceSupport: "cross-lingual-fallback",
    sampleNote: "ಅಜ್ಜಿ, ಹಳೆಯ ಮಾವಿನಕಾಯಿ ಉಪ್ಪಿನಕಾಯಿ ಭರಣಿ ಸಿಕ್ಕಿದೆ. ಮಸಾಲೆ ಯಾವಾಗ ಹಾಕಬೇಕು?",
    fontHint: "'Noto Sans Kannada', 'Nirmala UI', var(--font-body), sans-serif",
  },
  "ml-IN": {
    code: "ml-IN",
    nativeName: "മലയാളം",
    englishName: "Malayalam",
    aliases: ["malayalam", "mal"],
    scriptFamily: "Malayalam",
    direction: "ltr",
    intlLocale: "ml-IN",
    isIndian: true,
    sarvamTranslateCode: "ml-IN",
    sarvamTtsCode: "ml-IN",
    sarvamSttCode: "ml-IN",
    voiceSupport: "cross-lingual-fallback",
    sampleNote: "മുത്തശ്ശി, പഴയ മാങ്ങാ അച്ചാർ ഭരണി കണ്ടെത്തി. മസാല എപ്പോഴാണ് ചേർക്കേണ്ടത്?",
    fontHint: "'Noto Sans Malayalam', 'Nirmala UI', var(--font-body), sans-serif",
  },
  "mr-IN": {
    code: "mr-IN",
    nativeName: "मराठी",
    englishName: "Marathi",
    aliases: ["marathi", "mar", "devanagari"],
    scriptFamily: "Devanagari",
    direction: "ltr",
    intlLocale: "mr-IN",
    isIndian: true,
    sarvamTranslateCode: "mr-IN",
    sarvamTtsCode: "mr-IN",
    sarvamSttCode: "mr-IN",
    voiceSupport: "cross-lingual-fallback",
    sampleNote: "आजी, मला जुन्या आंब्याच्या लोणच्याची बरणी सापडली. मसाला कधी घालायचा?",
    fontHint: "var(--font-devanagari), var(--font-body), sans-serif",
  },
  "gu-IN": {
    code: "gu-IN",
    nativeName: "ગુજરાતી",
    englishName: "Gujarati",
    aliases: ["gujarati", "guj"],
    scriptFamily: "Gujarati",
    direction: "ltr",
    intlLocale: "gu-IN",
    isIndian: true,
    sarvamTranslateCode: "gu-IN",
    sarvamTtsCode: "gu-IN",
    sarvamSttCode: "gu-IN",
    voiceSupport: "cross-lingual-fallback",
    sampleNote: "દાદી, મને જૂની કેરીના અથાણાની બરણી મળી ગઈ. મસાલો ક્યારે નાખવાનો?",
    fontHint: "'Noto Sans Gujarati', 'Nirmala UI', var(--font-body), sans-serif",
  },
  "pa-IN": {
    code: "pa-IN",
    nativeName: "ਪੰਜਾਬੀ",
    englishName: "Punjabi",
    aliases: ["punjabi", "panjabi", "gurmukhi", "pan"],
    scriptFamily: "Gurmukhi",
    direction: "ltr",
    intlLocale: "pa-IN",
    isIndian: true,
    sarvamTranslateCode: "pa-IN",
    sarvamTtsCode: "pa-IN",
    sarvamSttCode: "pa-IN",
    voiceSupport: "cross-lingual-fallback",
    sampleNote: "ਦਾਦੀ ਜੀ, ਮੈਨੂੰ ਪੁਰਾਣਾ ਅੰਬ ਦੇ ਅਚਾਰ ਦਾ ਮਰਤਬਾਨ ਮਿਲ ਗਿਆ। ਮਸਾਲਾ ਕਦੋਂ ਪਾਉਣਾ ਹੈ?",
    fontHint: "'Noto Sans Gurmukhi', 'Nirmala UI', var(--font-body), sans-serif",
  },
  "or-IN": {
    code: "or-IN",
    nativeName: "ଓଡ଼ିଆ",
    englishName: "Odia",
    aliases: ["odia", "oriya", "ori", "od-in"],
    scriptFamily: "Odia",
    direction: "ltr",
    intlLocale: "or-IN",
    isIndian: true,
    sarvamTranslateCode: "od-IN",
    sarvamTtsCode: "od-IN",
    sarvamSttCode: "or-IN",
    voiceSupport: "cross-lingual-fallback",
    sampleNote: "ଜେଜେମା, ମୁଁ ପୁରୁଣା ଆମ୍ବ ଆଚାର ବୟାମ ପାଇଛି। ମସଲା କେବେ ପକାଇବା?",
    fontHint: "'Noto Sans Oriya', 'Nirmala UI', var(--font-body), sans-serif",
  },
  "en-IN": {
    code: "en-IN",
    nativeName: "English",
    englishName: "English (India)",
    aliases: ["english", "eng", "latin"],
    scriptFamily: "Latin",
    direction: "ltr",
    intlLocale: "en-IN",
    isIndian: false,
    sarvamTranslateCode: "en-IN",
    sarvamTtsCode: "en-IN",
    sarvamSttCode: "en-IN",
    voiceSupport: "native-verified",
    sampleNote: "Dadi, I found the old mango pickle jar. When should we add the masala?",
    fontHint: "var(--font-body), sans-serif",
  },
};

export const LANGUAGE_LIST: readonly LanguageMeta[] = ALL_LOCALES.map(
  (code) => LANGUAGE_REGISTRY[code]
);

export function isSupportedLocale(raw: unknown): raw is SupportedLocale {
  return typeof raw === "string" && (ALL_LOCALES as readonly string[]).includes(raw);
}

/**
 * Normalizes provider tags (e.g. `od-IN` -> `or-IN`) and casing variations into
 * APNA's canonical BCP 47 tag. Returns `null` for unsupported tags.
 */
export function normalizeLocaleTag(raw: unknown): SupportedLocale | null {
  if (typeof raw !== "string") return null;
  const clean = raw.trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();
  if (lower === "od-in" || lower === "or-in" || lower === "od" || lower === "or") {
    return "or-IN";
  }
  const exact = ALL_LOCALES.find((code) => code.toLowerCase() === lower);
  if (exact) return exact;
  const prefix = lower.split("-")[0];
  const byPrefix = ALL_LOCALES.find((code) => code.toLowerCase().startsWith(`${prefix}-`));
  return byPrefix ?? null;
}

export function getLanguageMeta(locale: SupportedLocale): LanguageMeta {
  return LANGUAGE_REGISTRY[locale] ?? LANGUAGE_REGISTRY["en-IN"];
}

export function toSarvamTranslateLocale(locale: SupportedLocale): string {
  return LANGUAGE_REGISTRY[locale].sarvamTranslateCode;
}

export function toSarvamTtsLocale(locale: SupportedLocale): string {
  return LANGUAGE_REGISTRY[locale].sarvamTtsCode;
}

export function toSarvamSttLocale(locale: SupportedLocale): string {
  return LANGUAGE_REGISTRY[locale].sarvamSttCode;
}

export function isPrivateStorageLocale(locale: SupportedLocale): locale is PrivateStorageLocale {
  return locale === "en-IN" || locale === "hi-IN";
}

export function searchLanguages(query: string): LanguageMeta[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...LANGUAGE_LIST];
  return LANGUAGE_LIST.filter(
    (meta) =>
      meta.nativeName.toLowerCase().includes(q) ||
      meta.englishName.toLowerCase().includes(q) ||
      meta.code.toLowerCase().includes(q) ||
      meta.aliases.some((alias) => alias.includes(q))
  );
}

/**
 * Script-family hint only. Never treats Devanagari as definitively Hindi
 * because Marathi shares the same script.
 */
export function detectScriptFamilyHint(text: string): ScriptFamily | "unknown" {
  const letters = text.replace(/[^\p{L}\p{M}]/gu, "");
  if (!letters) return "unknown";
  const counts: Array<[ScriptFamily, number]> = [
    ["Devanagari", (letters.match(/\p{Script=Devanagari}/gu) ?? []).length],
    ["Bengali", (letters.match(/\p{Script=Bengali}/gu) ?? []).length],
    ["Tamil", (letters.match(/\p{Script=Tamil}/gu) ?? []).length],
    ["Telugu", (letters.match(/\p{Script=Telugu}/gu) ?? []).length],
    ["Kannada", (letters.match(/\p{Script=Kannada}/gu) ?? []).length],
    ["Malayalam", (letters.match(/\p{Script=Malayalam}/gu) ?? []).length],
    ["Gujarati", (letters.match(/\p{Script=Gujarati}/gu) ?? []).length],
    ["Gurmukhi", (letters.match(/\p{Script=Gurmukhi}/gu) ?? []).length],
    ["Odia", (letters.match(/\p{Script=Oriya}/gu) ?? []).length],
    ["Latin", (letters.match(/[A-Za-z]/g) ?? []).length],
  ];
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 0 ? counts[0][0] : "unknown";
}

/**
 * Shared client-safe source locale resolver for notes and memories.
 * Excludes shared punctuation (like danda U+0964) and preserves explicit
 * metadata whenever the script family matches (e.g. Marathi shares Devanagari).
 */
export function resolveNoteSourceLocale(
  text: string,
  fallbackLocale: SupportedLocale
): SupportedLocale {
  if (banglaGreeting(text)) return "bn-IN";
  const hint = detectScriptFamilyHint(text);
  if (hint === "unknown") return fallbackLocale;
  const fallbackMeta = getLanguageMeta(fallbackLocale);
  if (hint === fallbackMeta.scriptFamily) return fallbackLocale;
  switch (hint) {
    case "Devanagari": return "hi-IN";
    case "Bengali": return "bn-IN";
    case "Tamil": return "ta-IN";
    case "Telugu": return "te-IN";
    case "Kannada": return "kn-IN";
    case "Malayalam": return "ml-IN";
    case "Gujarati": return "gu-IN";
    case "Gurmukhi": return "pa-IN";
    case "Odia": return "or-IN";
    case "Latin": return "en-IN";
    default: return fallbackLocale;
  }
}
