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
    // Ensure a readable space after sentence-ending punctuation followed by a letter/Devanagari char
    .replace(/([।.?!])([^\s"'”’)\]])/gu, "$1 $2")
    .trim();
}
