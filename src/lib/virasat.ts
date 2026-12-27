import {
  SAMPLE_PICKLE_MEMORY_ID,
  type YaadeinMemory,
} from "./yaadein-contracts";

// Never derive instructions from the unreviewed OCR, model observation or raw recording.
export function readingLines(
  memory: Pick<
    YaadeinMemory,
    "id" | "approvedText" | "textChecked" | "isSample"
  >,
) {
  if (!memory.textChecked) return [];
  const text =
    memory.isSample && memory.id === SAMPLE_PICKLE_MEMORY_ID
      ? memory.approvedText.split("\n\n")[0]
      : memory.approvedText;
  return text
    .split(/\r?\n+|(?<=[।॥!?。])\s*|(?<=\.)\s+/u)
    .map((line) => line.trim())
    .filter(Boolean);
}

// Dictate may suggest boundaries, but only whitespace can change in the saved text.
export function suggestBreaks(original: string, refined: string) {
  const a = original.trim().split(/\s+/u),
    b = refined.trim().split(/\s+/u);
  const word = (s: string) =>
    s
      .normalize()
      .toLowerCase()
      .replace(/[।॥.!?。]+$/u, "");
  if (
    !original.trim() ||
    a.length !== b.length ||
    a.some((v, i) => word(v) !== word(b[i]))
  )
    return null;
  let i = 0;
  const suggestion = original.trim().replace(/\s+/gu, (space) => {
    const token = b[i++];
    return /[।॥!?。]$/u.test(token) ||
      (/\.$/u.test(token) && !/[\p{N}]\.$/u.test(token))
      ? "\n"
      : space;
  });
  return suggestion !== original.trim() && suggestion.length <= 4000
    ? suggestion
    : null;
}
