import { it, expect } from "vitest";
import { readingLines, suggestBreaks } from "@/lib/virasat";
import { createSamplePickleMemory } from "@/lib/yaadein-selectors";
const memory = createSamplePickleMemory();
it("reads only the prepared recipe, without inventing the missing step", () => {
  const lines = readingLines(memory);
  expect(lines).toEqual([
    "आम का अचार",
    "कच्चे आम — २ किलो",
    "नमक — ४ चम्मच",
    "पहले आम धोकर अच्छी तरह सुखा लें।",
  ]);
  expect(readingLines({ ...memory, textChecked: false })).toEqual([]);
});
it("uses corrected text including decimals, not the raw document", () => {
  const approvedText = "1.5 किलो।फिर धोएँ।\n\nDry well. Add salt!";
  expect(readingLines({ ...memory, isSample: false, approvedText })).toEqual([
    "1.5 किलो।",
    "फिर धोएँ।",
    "Dry well.",
    "Add salt!",
  ]);
});
it("applies Dictate boundaries without rewriting the speaker", () => {
  expect(
    suggestBreaks("wash the mangoes dry well", "Wash the mangoes. Dry well."),
  ).toBe("wash the mangoes\ndry well");
  expect(suggestBreaks("आम धोएँ फिर सुखाएँ", "आम धोएँ। फिर सुखाएँ।")).toBe(
    "आम धोएँ\nफिर सुखाएँ",
  );
});
it.each([
  "७ किलो। धो लें",
  "२ किलो नमक। धो लें",
  "२ ग्राम। धो लें",
  "२ किलो। उबाल लें",
])("rejects changes in %s", (text) => {
  expect(suggestBreaks("२ किलो धो लें", text)).toBeNull();
});
