// Shared by review and edition generation. JS word boundaries are ASCII-based,
// so Hindi cues must sit outside the English \b assertions.
export function hasUncertainty(text: string): boolean {
  return /\b(?:might|maybe|perhaps|possibly|not confirmed|isn['’]t confirmed|unconfirmed|pending|if|unsure)\b|शायद|पक्का नहीं|कंफर्म नहीं|हो सकत[ाीे]|अगर/iu.test(text);
}

// A short answer may be genuine. Offer it for review only, never strip it
// automatically or match promises with an object ("He will call.").
export function reviewableEnding(transcript: string) {
  const match = /[.!।]\s+((?:(?:he|she|we|they|i|you|it) will|(?:वह|वो|मैं|हम) (?:आएगा|आएगी|आऊँगा|आऊँगी|आएँगे))[.!।]?)\s*$/iu.exec(transcript);
  if (!match) return null;
  const before = transcript.slice(0, match.index + 1);
  const lastSentence = before.slice(0, -1).split(/[.!?।]/u).pop() ?? "";
  return hasUncertainty(lastSentence) ? { before, ending: match[1] } : null;
}
