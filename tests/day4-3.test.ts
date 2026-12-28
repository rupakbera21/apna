import { describe, expect, it, vi } from "vitest";
import { DEMO_FAMILY_LIST } from "@/lib/demo-families";
import { decodeSelection, rememberSelection, readSelection, forgetSelection } from "@/lib/demo-resume";
import { callNext } from "@/lib/i18n/call-next";
import { ALL_LOCALES } from "@/lib/languages";

describe("Demo resume", () => {
  it("accepts only the two identity fields for each valid pairing", () => {
    for (const home of DEMO_FAMILY_LIST) for (const actor of home.memberIds) {
      const pair = { family: home.id, actor };
      expect(decodeSelection(JSON.stringify({ ...pair, text: "ignore" }))).toEqual(pair);
    }
  });
  it("rejects damaged, custom, private and foreign profiles", () => {
    for (const raw of [null, "{", "false", "{}", ...["custom", "private", "iyer-sandbox"].map(
      family => JSON.stringify({ family, actor: "papa" }))]) expect(decodeSelection(raw)).toBeNull();
  });
  it("operates without browser storage", () => {
    vi.stubGlobal("window", { get localStorage() { throw new Error("blocked"); } });
    try {
      rememberSelection("iyer-sandbox", "rohan");
      expect(readSelection()).toBeNull();
      forgetSelection();
    } finally { vi.unstubAllGlobals(); }
  });
  it("offers both next steps and an editable draft in every display language", () => {
    for (const locale of ALL_LOCALES) expect(callNext[locale].every(t => t.trim())).toBe(true);
  });
});
