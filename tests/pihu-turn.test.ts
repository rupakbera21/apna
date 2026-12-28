import { describe, expect, it, vi, afterEach } from "vitest";
import { ALL_LOCALES } from "@/lib/languages";
import {
  turnCopy,
  intents,
  matchTurn,
  suggest,
  welcome,
} from "@/lib/pihu-turn";
import { POST } from "@/app/api/assistant/pihu/route";
import { sarvamFetch } from "@/lib/server/sarvam/client";

vi.mock("@/lib/server/sarvam/client", () => ({
  sarvamFetch: vi.fn(),
  SARVAM_MODELS: { llm: "sarvam-105b" },
}));
afterEach(() => vi.clearAllMocks());
describe.each(ALL_LOCALES)("Pihu %s", (locale) => {
  it("matches each example and offers a distinct elder greeting", () => {
    expect(
      turnCopy(locale).examples.map((line) => matchTurn(line, locale)),
    ).toEqual(intents.slice(0, -1));
    expect(welcome(locale, true)).not.toEqual(welcome(locale, false));
  });
  it("does not offer calls or replies without an eligible sender", () => {
    for (const action of ["listen", "news", "call", "reply", "busy"] as const)
      expect(suggest(action, null, false)).toBeNull();
    expect(suggest("yes", "call", false)).toBeNull();
  });
});
it("keeps ambiguous speech and quoted or negated commands out of local actions", () => {
  for (const s of [
    "don't call her",
    "call Papa",
    "মাকে ফোন কোরো না",
    "दादी को कॉल मत करो",
    "call him and reply",
    "'call her'",
    "",
  ])
    expect(matchTurn(s, "bn-IN")).toBe("help");
  expect(suggest("yes", null, true)).toBeNull();
  expect(suggest("news", null, true)).toBe("listen");
  expect(suggest("yes", "call", true)).toBe("call");
  expect(suggest("cancel", "call", true)).toBeNull();
});
const body = {
  locale: "bn-IN",
  text: "বাড়িতে আজ নতুন কী?",
  previous: "listen",
};
function ask(data: object, site = "same-origin") {
  return POST(
    new Request("https://local.test/api/assistant/pihu", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Sec-Fetch-Site": site },
      body: JSON.stringify(data),
    }),
  );
}
it("rejects extra context and foreign requests before inference", async () => {
  expect((await ask({ ...body, notes: ["private"] })).status).toBe(400);
  expect((await ask(body, "cross-site")).status).toBe(403);
  expect(sarvamFetch).not.toHaveBeenCalled();
});
it("accepts only a confident enum, never contact or message arguments", async () => {
  for (const item of [
    { intent: "news", confidence: 0.99 },
    { intent: "call", confidence: 0.4 },
    { intent: "send", confidence: 1 },
    { intent: "call", confidence: 1, contact: "Papa" },
  ]) {
    vi.mocked(sarvamFetch).mockResolvedValueOnce(
      Response.json({
        choices: [{ message: { content: JSON.stringify(item) } }],
      }),
    );
    const res = await ask(body);
    expect(await res.json()).toEqual({
      intent: item.intent === "news" ? "news" : "help",
    });
    expect(res.headers.get("Cache-Control")).toContain("no-store");
  }
});
