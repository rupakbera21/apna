/**
 * Deterministic speech-preparation utility run strictly between a validated
 * spokenScript and the Bulbul TTS request.
 *
 * Normalizes formatting noise and accidental duplicate punctuation ONLY.
 * Never rewrites facts, numbers, dates, names, negation, or uncertainty.
 */
export function prepareSpeechText(raw: string): string {
  return raw
    // Remove markdown formatting artifacts if any slipped through
    .replace(/[*_`#]+/g, "")
    // Strip leading bullet markers on lines
    .replace(/^\s*[-•]\s+/gm, "")
    // Normalize line breaks into clean sentence pause spacing
    .replace(/\r?\n+/g, " ")
    // Collapse repeated spaces/tabs
    .replace(/[ \t]+/g, " ")
    // Remove space before punctuation
    .replace(/\s+([,।.?!;:])/g, "$1")
    // Collapse accidental duplicate punctuation while keeping single marks intact
    .replace(/([।.?!,])\1+/g, "$1")
    // Pause between run-on sentences without splitting decimals, initials,
    // times, or domains such as "example.com".
    .replace(/([।?!])(?=[\p{L}\p{N}])/gu, "$1 ")
    .replace(/([\p{Ll}\p{N}\u0904-\u0963])\.(?=[\p{Lu}\u0904-\u0963])/gu, "$1. ")
    // Indic vowels may end with a combining sign. Preserve decimal points.
    .replace(/([\u0980-\u0D7F])\.(?=[\u0980-\u0D7F])/gu, (match, end) =>
      /\p{N}/u.test(end) ? match : end + ". ")
    .trim();
}
