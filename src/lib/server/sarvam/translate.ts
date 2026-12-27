import { z } from "zod";
import type { SupportedLocale } from "@/lib/contracts";
import {
  detectScriptFamilyHint,
  getLanguageMeta,
  toSarvamTranslateLocale,
} from "@/lib/languages";
import { SARVAM_MODELS, SarvamApiError, sarvamFetch } from "./client";

/** Mayura v1 enforces a 1,000-character limit per request. */
export const MAYURA_MAX_CHARS = 1000;
const CHUNK_TARGET_CHARS = 920;
const MAX_CHUNKS_PER_NOTE = 4;

const RawTranslateResponseSchema = z.object({
  request_id: z.string().nullable().optional(),
  translated_text: z.string().min(1),
  source_language_code: z.string().nullable().optional(),
});

export interface TranslateInput {
  text: string;
  sourceLanguage: SupportedLocale;
  targetLanguage: SupportedLocale;
  speakerGender?: "Male" | "Female";
  /** Override max chunks (default 4 for Radio; Yaadein passes 6 for 4,000-char pages). */
  maxChunks?: number;
}

export interface TranslateResult {
  translatedText: string;
  modelId: string;
  sourceLanguage: SupportedLocale;
  targetLanguage: SupportedLocale;
  skipped: boolean;
  chunkCount: number;
}

/**
 * Detects a conservative locale hint from the dominant script of a string.
 * Note: Hindi and Marathi share Devanagari; script alone cannot distinguish them,
 * so callers with explicit source metadata MUST prefer that metadata over this hint.
 */
export function detectScriptLocale(text: string): SupportedLocale | "unknown" {
  const hint = detectScriptFamilyHint(text);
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
    default: return "unknown";
  }
}

/**
 * Detects suspicious single-token mixed-script glitches such as "रohan"
 * (Indic and Latin letters fused inside the same word).
 */
export function hasMixedScriptWord(text: string): boolean {
  const tokens = text.split(/[^\p{L}\p{M}]+/u);
  return tokens.some(
    (token) =>
      /[\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Kannada}\p{Script=Malayalam}\p{Script=Gujarati}\p{Script=Gurmukhi}\p{Script=Oriya}]/u.test(token) &&
      /[A-Za-z]/.test(token)
  );
}

/**
 * Field-level script validator for generated edition fields:
 * - en-IN: MUST contain Latin letters and MUST NOT contain Indic scripts.
 * - Any Indian locale: MUST contain letters from its expected script family
 *   (allowing Latin proper nouns, acronyms, and numbers).
 * - Always rejects fused mixed-script words such as "रohan".
 */
export function validateFieldScript(
  text: string | undefined,
  target: SupportedLocale
): text is string {
  if (!text) return false;
  const trimmed = text.trim();
  if (!trimmed || hasMixedScriptWord(trimmed)) return false;

  const meta = getLanguageMeta(target);
  const latinCount = (trimmed.match(/[A-Za-z]/g) ?? []).length;

  if (target === "en-IN") {
    const hasIndic = /[\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Kannada}\p{Script=Malayalam}\p{Script=Gujarati}\p{Script=Gurmukhi}\p{Script=Oriya}]/u.test(trimmed);
    return !hasIndic && latinCount > 0;
  }

  const hint = detectScriptFamilyHint(trimmed);
  return hint === meta.scriptFamily;
}

/**
 * Safely splits approved text into ordered chunks <= maxChars on sentence or
 * word boundaries without silently truncating Unicode characters.
 */
export function splitTextForMayura(
  text: string,
  maxChars: number = CHUNK_TARGET_CHARS
): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChars) return [cleaned];

  const sentences = cleaned.match(/[^।.?!\n]+[।.?!\n]*|[\n]+/g) ?? [cleaned];
  const chunks: string[] = [];
  let current = "";

  const pushWordSplit = (segment: string) => {
    const words = segment.split(/\s+/).filter(Boolean);
    let buf = "";
    for (const word of words) {
      if (word.length > maxChars) {
        if (buf) {
          chunks.push(buf);
          buf = "";
        }
        for (let i = 0; i < word.length; i += maxChars) {
          chunks.push(word.slice(i, i + maxChars));
        }
        continue;
      }
      const next = buf ? `${buf} ${word}` : word;
      if (next.length > maxChars) {
        chunks.push(buf);
        buf = word;
      } else {
        buf = next;
      }
    }
    if (buf) chunks.push(buf);
  };

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;

    if (sentence.length > maxChars) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      pushWordSplit(sentence);
      continue;
    }

    const candidate = current ? `${current} ${sentence}` : sentence;
    if (candidate.length > maxChars) {
      chunks.push(current);
      current = sentence;
    } else {
      current = candidate;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

/**
 * Server-only Mayura v1 translation adapter.
 * Intended for internal use inside POST /api/edition (not a public proxy).
 */
export async function translateWithMayura(
  input: TranslateInput
): Promise<TranslateResult> {
  const trimmed = input.text.trim();
  if (!trimmed) {
    throw new SarvamApiError({
      message: "Cannot translate an empty note.",
      status: 400,
      code: "BAD_REQUEST",
      retryable: false,
    });
  }

  // Same-language bypass: never spend quota translating matching locales.
  if (input.sourceLanguage === input.targetLanguage) {
    return {
      translatedText: trimmed,
      modelId: SARVAM_MODELS.translate,
      sourceLanguage: input.sourceLanguage,
      targetLanguage: input.targetLanguage,
      skipped: true,
      chunkCount: 0,
    };
  }

  const allowedChunks = input.maxChunks ?? MAX_CHUNKS_PER_NOTE;
  let chunks = splitTextForMayura(trimmed, CHUNK_TARGET_CHARS);
  // Bounded fallback for Yaadein's multi-line 4,000-char recipes: pack on
  // word/sentence boundaries up to 990 chars (guaranteed <= 5 chunks for any
  // 4,000-char input regardless of line layout). Radio's 4-chunk limit stays intact.
  if (chunks.length > allowedChunks && input.maxChunks !== undefined) {
    const words = trimmed.split(/\s+/).filter(Boolean);
    const repacked: string[] = [];
    let buf = "";
    const packLimit = MAYURA_MAX_CHARS - 10;
    for (const word of words) {
      if (word.length > packLimit) {
        if (buf) {
          repacked.push(buf);
          buf = "";
        }
        for (let i = 0; i < word.length; i += packLimit) {
          repacked.push(word.slice(i, i + packLimit));
        }
        continue;
      }
      const next = buf ? `${buf} ${word}` : word;
      if (next.length > packLimit) {
        repacked.push(buf);
        buf = word;
      } else {
        buf = next;
      }
    }
    if (buf) repacked.push(buf);
    chunks = repacked;
  }
  if (chunks.length > allowedChunks) {
    throw new SarvamApiError({
      message: "This note is too long to translate in a single request.",
      status: 413,
      code: "BAD_REQUEST",
      retryable: false,
    });
  }

  const translatedParts: string[] = [];

  for (const chunk of chunks) {
    const payload: Record<string, string> = {
      model: SARVAM_MODELS.translate,
      input: chunk,
      source_language_code: toSarvamTranslateLocale(input.sourceLanguage),
      target_language_code: toSarvamTranslateLocale(input.targetLanguage),
      mode: "modern-colloquial",
    };

    // Include native-script and gender options when translating into Indic targets.
    if (input.targetLanguage !== "en-IN") {
      payload.output_script = "fully-native";
      if (input.speakerGender && input.targetLanguage === "hi-IN") {
        payload.speaker_gender = input.speakerGender;
      }
    }

    const res = await sarvamFetch("/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const json: unknown = await res.json();
    const parsed = RawTranslateResponseSchema.safeParse(json);
    if (!parsed.success) {
      throw new SarvamApiError({
        message: "Mayura returned an unexpected translation response.",
        status: 502,
        code: "INVALID_MODEL_OUTPUT",
        retryable: true,
      });
    }

    translatedParts.push(parsed.data.translated_text.trim());
  }

  return {
    translatedText: translatedParts.join(" ").trim(),
    modelId: SARVAM_MODELS.translate,
    sourceLanguage: input.sourceLanguage,
    targetLanguage: input.targetLanguage,
    skipped: false,
    chunkCount: chunks.length,
  };
}
