export interface DictateVocabularyEntry {
  word: string;
}

/**
 * Core Indian household terminology for Dictate recognition biasing.
 * Kept short and generic so unrelated private household data is never sent.
 */
export const CORE_FAMILY_VOCABULARY: readonly string[] = [
  "Rohan",
  "Anjali",
  "Dadi",
  "Papa",
  "Maa",
  "Nani",
  "Nana",
  "Chacha",
  "Chachi",
  "Bhaiya",
  "Didi",
  "Durga Puja",
  "Kolkata",
  "Achar",
  "APNA",
];

/**
 * Builds deduplicated Dictate vocabulary objects (`{ word }[]`) combining
 * optional dynamic family profile names with core household terminology.
 */
export function buildFamilyVocabulary(
  memberNames: readonly string[] = []
): DictateVocabularyEntry[] {
  const seen = new Set<string>();
  const entries: DictateVocabularyEntry[] = [];

  for (const raw of [...memberNames, ...CORE_FAMILY_VOCABULARY]) {
    const word = raw.trim().slice(0, 64);
    if (!word) continue;
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push({ word });
    if (entries.length >= 50) break;
  }

  return entries;
}

export function buildFamilyDictateContext(
  memberNames: readonly string[] = []
): { text: string } {
  const safeNames = memberNames
    .map((n) => n.trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 6);

  const participantLine =
    safeNames.length > 0
      ? `Family members may include: ${safeNames.join(", ")}.`
      : "Short everyday update shared between Indian family members.";

  return {
    text:
      `Private multilingual Indian family voice note (English, Hindi, or Hinglish). ${participantLine} ` +
      "Preserve exact names, dates, numbers, negation, conditional clauses, and uncertainty (such as might, maybe, not confirmed, shayad, pakka nahi). Do not turn tentative plans into confirmed promises.",
  };
}
