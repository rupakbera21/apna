import { describe, it, expect } from "vitest";
import { pihuLines, pihuKey, pihuDay } from "@/lib/pihu";
import { ALL_LOCALES } from "@/lib/languages";
describe("Pihu", () => {
  for (const locale of ALL_LOCALES) {
    it(locale + " welcomes, addresses and drafts separately", () => {
      const young = pihuLines(locale, false, "A$&"),
        elder = pihuLines(locale, true, "A$&");
      expect(young.hello).not.toBe(elder.hello);
      expect(young.call).toContain("A$&");
      expect(elder.note).toContain("A$&");
      expect(young.draft).not.toContain("A$&");
      expect(young.draft.length).toBeGreaterThan(14);
    });
  }
  it("keeps the quiet day in IST", () => {
    expect(pihuDay(new Date("2026-12-27T18:29:59Z"))).not.toEqual(
      pihuDay(new Date("2026-12-27T18:30:00Z")),
    );
  });
  it("isolates per-person preferences across the shared demo IDs", () => {
    expect(
      new Set(
        ["sharma", "chatterjee", "iyer"].flatMap((f) =>
          ["dadi", "rohan"].map((actor) => pihuKey(f, actor)),
        ),
      ).size,
    ).toBe(6);
  });
});
