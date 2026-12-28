import { describe, it, expect } from "vitest";
import { albumGroups } from "@/lib/album";
import {
  filterYaadeinMemories,
  createSamplePickleMemory,
} from "@/lib/yaadein-selectors";
import { LANGUAGE_LIST } from "@/lib/languages";
import { stories } from "@/lib/i18n/stories";
import { household, placeLabel } from "@/lib/i18n/household";
const sample = createSamplePickleMemory();
const items = [null, "2026-08-20", "2020-01-31", "2026-01-04"].map(
  (confirmedDate, i) => ({
    ...sample,
    isSample: false,
    provenance: "manual" as const,
    id: String(i),
    confirmedDate,
  }),
);
describe("Family album", () => {
  it("uses confirmed dates and keeps undated items last in both directions", () => {
    expect(albumGroups(items, false).map(([year]) => year)).toEqual([
      "2026",
      "2020",
      "",
    ]);
    expect(albumGroups(items, true).map(([year]) => year)).toEqual([
      "2020",
      "2026",
      "",
    ]);
    expect(albumGroups(items, false)[0][1].map((m) => m.id)).toEqual([
      "1",
      "3",
    ]);
    expect(albumGroups(items, true)[1][1].map((m) => m.id)).toEqual(["3", "1"]);
    expect(items[0].confirmedDate).toBeNull();
  });
  it("keeps unrelated viewers out of the timeline", () => {
    expect(filterYaadeinMemories([sample], "papa", "")).toHaveLength(1);
    expect(
      albumGroups(filterYaadeinMemories(items, "papa", ""), false),
    ).toEqual([]);
    expect(
      albumGroups(filterYaadeinMemories(items, "rohan", ""), false),
    ).toHaveLength(3);
  });
  it("provides localized labels and three distinct family prompts", () => {
    for (const { code } of LANGUAGE_LIST) {
      const w = stories[code];
      expect(new Set([w.pickle, w.play, w.tea]).size).toBe(3);
      expect(placeLabel("Grandson · Delhi", code)).toBe(
        household(code).Grandson + " · " + household(code).Delhi,
      );
      expect(Object.values(w).every(Boolean)).toBe(true);
    }
  });
});
