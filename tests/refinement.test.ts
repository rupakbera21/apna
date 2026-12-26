import { describe, expect, it } from "vitest";
import { recipientAfterRefinement, refinementDiff } from "@/lib/refinement";

describe("Recipient safety", () => {
  it("requires a fresh choice when a refinement changes the greeting", () => {
    expect(recipientAfterRefinement("dadi", "Papa, see you soon.", "rohan")).toBeNull();
  });
  it("does not select an inferred name for an unaddressed clip", () => {
    expect(recipientAfterRefinement(undefined, "Anjali, hello.", "papa")).toBeNull();
  });
  it("retains the destination when the greeting disappears", () => {
    expect(recipientAfterRefinement("dadi", "See you soon.", "rohan")).toBe("dadi");
  });
  it("understands Hindi family greetings", () => {
    expect(recipientAfterRefinement("dadi", "नमस्ते दादी, कैसे हो?", "rohan")).toBe("dadi");
    expect(recipientAfterRefinement("dadi", "पापा, कैसे हो?", "rohan")).toBeNull();
  });
});

describe("Review changes", () => {
  it("highlights only a false start", () => {
    expect(refinementDiff("Dadi, Monday, sorry, Wednesday ko.", "Dadi, Wednesday ko."))
      .toEqual({ prefix: "Dadi,", removed: "Monday, sorry,", added: "", suffix: "Wednesday ko." });
  });
  it("never splits a word into individual combining marks", () => {
    expect(refinementDiff("मैं शायद जाऊँगा।", "मैं ज़रूर जाऊँगा।"))
      .toEqual({ prefix: "मैं", removed: "शायद", added: "ज़रूर", suffix: "जाऊँगा।" });
  });
  it("handles insertion, duplicate words and whitespace", () => {
    expect(refinementDiff("a b", "a new b").added).toBe("new");
    expect(refinementDiff("a a b", "a b").removed).toBe("a");
    expect(refinementDiff("  a  b ", "a b")).toEqual({ prefix: "a b", removed: "", added: "", suffix: "" });
  });
});
