import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decideWithPrism } from "@/lib/server/sarvam/prism";
import { analyzeFollowUpWithPrism } from "@/lib/server/sarvam/follow-up";
import { POST as voiceSessionPost } from "@/app/api/assistant/voice-session/route";

describe("Sarvam Prism & Voice Agents route tests (mocked upstream fetch)", () => {
  const origKey = process.env.SARVAM_API_KEY;
  const origVoice = process.env.APNA_VOICE_AGENT_ENABLED;

  beforeEach(() => {
    process.env.SARVAM_API_KEY = "test-key-vitest";
    delete process.env.APNA_VOICE_AGENT_ENABLED;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (origKey === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = origKey;
    if (origVoice === undefined) delete process.env.APNA_VOICE_AGENT_ENABLED;
    else process.env.APNA_VOICE_AGENT_ENABLED = origVoice;
  });

  it("calls /v2/systemone with model sarvam-prism and closed questions only", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          answers: {
            intent: {
              choice: "tentative",
              confidence: 0.91,
              probabilities: { promise: 0.02, tentative: 0.91, event: 0.04, memory: 0.01, changed: 0.01, none: 0.01 },
            },
            sensitive: { noul: 0.04 },
            next_step: {
              choice: "check",
              confidence: 0.88,
              probabilities: { ask: 0.05, check: 0.88, offer: 0.02, skip: 0.05 },
            },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const decision = await decideWithPrism({
      text: "I might come home on Friday. My ticket isn't confirmed yet.",
      speakerRole: "other",
      sourceKind: "note",
      locale: "en-IN",
    });

    expect(decision.intent).toBe("tentative");
    expect(decision.nextStep).toBe("check");
    expect(decision.suppressedForSensitivity).toBe(false);

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("/v2/systemone");
    const body = JSON.parse(String(init?.body));
    expect(body.model).toBe("sarvam-prism");
    expect(body.temperature).toBeUndefined();
    expect(body.max_tokens).toBeUndefined();
    expect(body.stream).toBeUndefined();
  });

  it("makes zero downstream 105B calls when Prism flags sensitivity >= 0.30", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          answers: {
            intent: { choice: "event", confidence: 0.8, probabilities: { event: 0.8 } },
            sensitive: { noul: 0.65 },
            next_step: { choice: "ask", confidence: 0.7, probabilities: { ask: 0.7 } },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const res = await analyzeFollowUpWithPrism({
      text: "Private sensitive family note.",
      sourceKind: "note",
      sourceId: "n1",
      sourceCreatedAt: "2026-12-26T04:00:00.000Z",
      speakerRole: "other",
      speakerLabel: "Rohan",
      listenerLabel: "Dadi",
      locale: "en-IN",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.decision.suppressedForSensitivity).toBe(true);
    expect(res.question).toBeNull();
    expect(res.origin).toBe("prism-only");
  });

  it("POST /api/assistant/voice-session fails closed (503) when unconfigured", async () => {
    const res = await voiceSessionPost(
      new Request("http://127.0.0.1/api/assistant/voice-session", { method: "POST" })
    );
    expect(res.status).toBe(503);
    const json = await res.json();
    expect(json.enabled).toBe(false);
  });
});
