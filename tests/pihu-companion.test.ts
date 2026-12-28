import { describe, it, expect, vi } from "vitest";
import { pihuDay } from "@/lib/pihu";
import {
  emptyPref,
  learnChoice,
  markKnock,
  mayKnock,
  readPref,
  suggest,
  perchText,
} from "@/lib/pihu-companion";
import { ALL_LOCALES } from "@/lib/languages";
describe("Pihu perch", () => {
  it("limits attention to twice daily, one hour apart, even at IST midnight", () => {
    const t = Date.parse("2026-12-28T16:31:00Z");
    const first = markKnock(emptyPref(), t);
    expect(mayKnock(first, t + 3599999)).toBe(false);
    expect(mayKnock(first, t + 3600000)).toBe(true);
    const last = markKnock(first, t + 3600000);
    expect(mayKnock(last, t + 7100000)).toBe(false);
    expect(mayKnock(last, t + 7200000)).toBe(true);
    expect(
      mayKnock({ ...first, quiet: pihuDay(new Date(t)) }, t + 3600000),
    ).toBe(false);
  });
  it("only learns choices with permission, doesn't displace a reminder or unread update", () => {
    const base = emptyPref();
    expect(learnChoice(base, "busy")).toEqual(base);
    const learned = learnChoice(
      learnChoice({ ...base, learn: true }, "busy"),
      "busy",
    );
    expect(suggest(learned, false, false, true)).toBe("busy");
    expect(suggest(learned, true, false, true)).toBe("listen");
    expect(suggest(learned, true, true, true)).toBe("plan");
    expect(suggest(learned, false, false, false)).toBe("guide");
  });
  it("rejects corrupted preferences and expired quiet days", () => {
    vi.stubGlobal("localStorage", {
      getItem: () =>
        JSON.stringify({
          quiet: "1999",
          scores: [9, 4, "name"],
          learn: true,
          unknown: "ignore",
        }),
    });
    try {
      expect(readPref("test")).toEqual({ ...emptyPref(), learn: true });
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("provides settings in all 11 locales", () => {
    for (const locale of ALL_LOCALES)
      expect(perchText(locale).filter(Boolean)).toHaveLength(8);
  });
});
