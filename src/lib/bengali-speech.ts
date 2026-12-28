// Restrict transliteration to an unambiguous, complete greeting. Never rewrite
// the saved transcript, an embedded quote, a negation or an ambiguous fragment.
export function banglaGreeting(raw: string): string | undefined {
  const s = raw
    .trim()
    .normalize("NFC")
    .replace(/[?!।.]+$/, "")
    .replace(/[,،\s]+/g, " ")
    .trim();
  const match = s.match(
    /^(?:(মা|maa?) )?(?:(তুমি|আপনি|tumi|apni) )?(?:কেমন|k(?:ae|e)mon) (আছো?|আছেন|a(?:chh?|c|sh)(?:o|en))(?:(?: )(তুমি|আপনি|tumi|apni))?$/iu,
  );
  if (!match || (match[2] && match[4])) return;
  const subject = (match[2] || match[4] || "").toLowerCase();
  const formal = subject
    ? /^(?:আপনি|apni)$/.test(subject)
    : /(?:েন|en)$/i.test(match[3]);
  const pronoun = formal ? "আপনি" : "তুমি";
  return (
    (match[1] ? "মা, " : "") +
    (match[2] ? pronoun + " " : "") +
    "কেমন " +
    (formal ? "আছেন" : "আছো") +
    (match[4] ? " " + pronoun : "") +
    "?"
  );
}

export function banglaNarration(text: string): string {
  const greeting = banglaGreeting(text);
  if (greeting) return greeting;
  // Limit agreement repair to direct questions with an explicit pronoun.
  return text
    .replace(/কেমন\s+আছেন\s+তুমি(?=[?।!]|$)/gu, "কেমন আছো তুমি")
    .replace(/তুমি\s+কেমন\s+আছেন(?=[?।!]|$)/gu, "তুমি কেমন আছো")
    .replace(/কেমন\s+আছো?\s+আপনি(?=[?।!]|$)/gu, "কেমন আছেন আপনি")
    .replace(/আপনি\s+কেমন\s+আছো?(?=[?।!]|$)/gu, "আপনি কেমন আছেন");
}
