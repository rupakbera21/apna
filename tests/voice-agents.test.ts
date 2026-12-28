import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getVoiceAgentConfig,
  isTrustedVoiceWsUrl,
} from "@/lib/server/sarvam/voice-agent-config";
import { POST as readinessPost } from "@/app/api/assistant/voice-session/route";
import { GET as runtimeGet } from "@/app/api/assistant/voice-runtime/orgs/apna/workspaces/demo/apps/guide/url/route";
import { resolveVoiceIntent } from "@/lib/voice-intent";
import {
  getPihuGreeting,
  getSaathiGoodbye,
  resolveSaathiLocale,
  SAATHI_GOODBYE,
  SAATHI_GREETINGS,
  SAATHI_IDLE_TIMEOUT_MS,
  SAATHI_LANGUAGE_NAME,
  SAATHI_SAFETY_CAP_MS,
} from "@/lib/voice-saathi-constants";
import { SHARMA_MEMBERS } from "@/lib/sample-data";

const require = createRequire(import.meta.url);
const stripSdkLogsLoader = require("../scripts/strip-sdk-logs-loader.cjs");

const ENV_KEYS = [
  "APNA_VOICE_AGENT_ENABLED",
  "SARVAM_VOICE_AGENT_API_KEY",
  "SARVAM_VOICE_ORG_ID",
  "SARVAM_VOICE_WORKSPACE_ID",
  "SARVAM_VOICE_APP_ID",
  "SARVAM_VOICE_AGENT_VERSION",
  "SARVAM_API_KEY",
  "NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED",
  "APNA_PRIVATE_YAADEIN_ENABLED",
  "VERCEL_ENV",
  "APNA_VOICE_HOST",
] as const;

describe("Voice Agents server config & proxy boundary", () => {
  const savedEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const k of ENV_KEYS) {
      savedEnv[k] = process.env[k];
      delete process.env[k];
    }
    vi.restoreAllMocks();
  });

  afterEach(() => {
    for (const k of ENV_KEYS) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
  });

  function setValidEnv() {
    process.env.APNA_VOICE_AGENT_ENABLED = "true";
    process.env.SARVAM_VOICE_AGENT_API_KEY = "sk_fake_voice_canary_123";
    process.env.SARVAM_VOICE_ORG_ID = "org-test";
    process.env.SARVAM_VOICE_WORKSPACE_ID = "ws-test";
    process.env.SARVAM_VOICE_APP_ID = "app-test";
  }

  it("fails closed when disabled, missing creds, using SARVAM_API_KEY, private ON, or production", () => {
    expect(getVoiceAgentConfig()).toBeNull();

    // Regular SARVAM_API_KEY must NEVER enable Voice Agents
    process.env.APNA_VOICE_AGENT_ENABLED = "true";
    process.env.SARVAM_API_KEY = "sk_regular_only";
    expect(getVoiceAgentConfig()).toBeNull();

    setValidEnv();
    process.env.SARVAM_VOICE_ORG_ID = "   ";
    expect(getVoiceAgentConfig()).toBeNull();

    setValidEnv();
    process.env.NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED = "true";
    expect(getVoiceAgentConfig()).toBeNull();
    delete process.env.NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED;

    setValidEnv();
    process.env.APNA_PRIVATE_YAADEIN_ENABLED = "true";
    expect(getVoiceAgentConfig()).toBeNull();
    delete process.env.APNA_PRIVATE_YAADEIN_ENABLED;

    setValidEnv();
    process.env.VERCEL_ENV = "production";
    expect(getVoiceAgentConfig()).toBeNull();

    setValidEnv();
    process.env.VERCEL_ENV = "preview";
    expect(getVoiceAgentConfig()).toBeNull();
    delete process.env.VERCEL_ENV;

    setValidEnv();
    expect(getVoiceAgentConfig(new Request("http://example.com/api/assistant/voice-session"))).toBeNull();
    expect(getVoiceAgentConfig(new Request("http://127.0.0.1:3000/api/assistant/voice-session"))?.orgId).toBe("org-test");
  });

  it.each(["preview", "production"])("requires an exact opted-in HTTPS host and pinned version on %s", async (stage) => {
    setValidEnv();
    process.env.VERCEL_ENV = stage;
    const host = "apna-demo.vercel.app";
    const origin = "https://" + host;
    const headers = { host, origin, "sec-fetch-site": "same-origin" };
    const request = (h = headers) => new Request(origin + "/api/assistant/voice-session", { method: "POST", headers: h });
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(getVoiceAgentConfig(request())).toBeNull();
    process.env.APNA_VOICE_HOST = host;
    expect(getVoiceAgentConfig(request())).toBeNull();
    process.env.SARVAM_VOICE_AGENT_VERSION = "5";
    expect(await (await readinessPost(request())).json()).toEqual({ enabled: true });
    expect(getVoiceAgentConfig(new Request(origin, { headers: { host, "sec-fetch-site": "same-origin" } }))?.version).toBe(5);
    expect(getVoiceAgentConfig(request({ ...headers, host: "other.vercel.app" }))).toBeNull();
    expect(getVoiceAgentConfig(request({ ...headers, origin: "https://other.vercel.app" }))).toBeNull();
    expect(getVoiceAgentConfig(request({ ...headers, "sec-fetch-site": "cross-site" }))).toBeNull();
    process.env.NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED = "true";
    expect(getVoiceAgentConfig(request())).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("keeps Saathi speech independent of a multilingual app", () => {
    expect(resolveSaathiLocale("bn-IN", false)).toBe("en-IN");
    expect(resolveSaathiLocale("ta-IN", true)).toBe("hi-IN");
    expect(resolveSaathiLocale("hi-IN", false)).toBe("hi-IN");
    expect(resolveSaathiLocale("en-IN", true)).toBe("en-IN");
  });

  it("validates trusted wss:// Sarvam URLs strictly", () => {
    expect(isTrustedVoiceWsUrl("wss://apps.sarvam.ai/stream?sig=abc")).toBe(true);
    expect(isTrustedVoiceWsUrl("wss://voice.sarvam.ai/ws")).toBe(true);
    expect(isTrustedVoiceWsUrl("ws://apps.sarvam.ai/insecure")).toBe(false);
    expect(isTrustedVoiceWsUrl("wss://evil.example/stream")).toBe(false);
    expect(isTrustedVoiceWsUrl("not-a-url")).toBe(false);
  });

  it("readiness POST returns { enabled: false } with zero upstream calls when disabled", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const req = new Request("http://127.0.0.1:3000/api/assistant/voice-session", {
      method: "POST",
      headers: { Origin: "http://127.0.0.1:3000" },
    });
    const res = await readinessPost(req);
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toContain("no-store");
    const json = (await res.json()) as { enabled: boolean };
    expect(json).toEqual({ enabled: false });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("runtime GET enforces custom header, same-origin, query allowlist, and inbound key rejection", async () => {
    setValidEnv();
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const base = "http://127.0.0.1:3000/api/assistant/voice-runtime/orgs/apna/workspaces/demo/apps/guide/url";

    // Missing custom header -> 403
    const r1 = await runtimeGet(new Request(base, { headers: { Origin: "http://127.0.0.1:3000" } }));
    expect(r1.status).toBe(403);

    // Cross-site fetch metadata -> 403
    const r2 = await runtimeGet(
      new Request(base, {
        headers: {
          Origin: "http://127.0.0.1:3000",
          "sec-fetch-site": "cross-site",
          "x-apna-voice-request": "1",
        },
      })
    );
    expect(r2.status).toBe(403);

    // Non-empty inbound X-API-Key -> 400
    const r3 = await runtimeGet(
      new Request(base, {
        headers: {
          Origin: "http://127.0.0.1:3000",
          "x-apna-voice-request": "1",
          "x-api-key": "client-supplied",
        },
      })
    );
    expect(r3.status).toBe(400);

    // Extra query parameter -> 400
    const r4 = await runtimeGet(
      new Request(`${base}?interaction_type=call&evil=1`, {
        headers: {
          Origin: "http://127.0.0.1:3000",
          "x-apna-voice-request": "1",
        },
      })
    );
    expect(r4.status).toBe(400);

    // Invalid non-numeric version -> 400
    const r5 = await runtimeGet(
      new Request(`${base}?interaction_type=call&version=abc`, {
        headers: {
          Origin: "http://127.0.0.1:3000",
          "x-apna-voice-request": "1",
        },
      })
    );
    expect(r5.status).toBe(400);

    expect(fetchSpy).not.toHaveBeenCalled();

    // Valid mock -> exact upstream URL & server X-API-Key
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          url: "wss://apps.sarvam.ai/ws?token=canary_signed_token",
          reference_id: "ref-real-123",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    const ok = await runtimeGet(
      new Request(`${base}?interaction_type=call`, {
        headers: {
          Origin: "http://127.0.0.1:3000",
          "x-apna-voice-request": "1",
        },
      })
    );
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toContain("no-store");
    const okBody = (await ok.json()) as { url: string; reference_id: string };
    expect(okBody.reference_id).toBe("ref-real-123");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchSpy.mock.calls[0];
    expect(String(calledUrl)).toBe(
      "https://apps.sarvam.ai/api/app-runtime/orgs/org-test/workspaces/ws-test/apps/app-test/url?interaction_type=call"
    );
    expect((calledInit?.headers as Record<string, string>)["X-API-Key"]).toBe(
      "sk_fake_voice_canary_123"
    );
  });

  it("SDK webpack log stripper removes signedUrl, wsUrl, requestUrl, raw message, and message.js transcript logs", () => {
    const sdkPath = path.resolve(
      process.cwd(),
      "node_modules/@sarvam/voice-agents-sdk/dist/modules/socket-manager.js"
    );
    const raw = fs.readFileSync(sdkPath, "utf8");
    const stripped = stripSdkLogsLoader(raw) as string;

    expect(raw).toContain('console.log("[SDK] Got signed URL:", signedUrl)');
    expect(stripped).not.toContain('console.log("[SDK] Got signed URL:"');
    expect(stripped).not.toContain('console.log("[SDK] Final WebSocket URL:"');
    expect(stripped).not.toContain('console.log("[SDK] Fetching signed URL from:"');
    expect(stripped).not.toContain('console.error("Raw message:"');
    expect(stripped).not.toContain('console.error("WebSocket error:"');
    expect(stripped).not.toContain('console.error("Error processing WebSocket message:"');

    const msgPath = path.resolve(
      process.cwd(),
      "node_modules/@sarvam/voice-agents-sdk/dist/utils/message.js"
    );
    const rawMsg = fs.readFileSync(msgPath, "utf8");
    const strippedMsg = stripSdkLogsLoader(rawMsg) as string;
    expect(rawMsg).toContain('console.warn("[SDK] Full message:", JSON.stringify(data, null, 2))');
    expect(strippedMsg).not.toContain('console.warn("[SDK] Full message:"');
    expect(strippedMsg).not.toContain("Unknown server message type");
  });
});

describe("Deterministic voice intent resolver", () => {
  const now = new Date("2026-12-26T04:30:00.000Z"); // 10:00 IST

  it("resolves all four allowlisted intents in Hindi, Hinglish, and English", () => {
    expect(
      resolveVoiceIntent({ utterance: "मेरी यादें खोलो", viewerId: "dadi", members: SHARMA_MEMBERS, locale: "hi-IN", now }).kind
    ).toBe("OPEN_MEMORIES");
    expect(
      resolveVoiceIntent({ utterance: "Open my memories", viewerId: "rohan", members: SHARMA_MEMBERS, locale: "en-IN", now }).kind
    ).toBe("OPEN_MEMORIES");
    expect(
      resolveVoiceIntent({ utterance: "Yaadein kholo", viewerId: "rohan", members: SHARMA_MEMBERS, locale: "en-IN", now }).kind
    ).toBe("OPEN_MEMORIES");

    const play = resolveVoiceIntent({
      utterance: "रोहन की ख़बर सुनाओ",
      viewerId: "dadi",
      members: SHARMA_MEMBERS,
      locale: "hi-IN",
      now,
    });
    expect(play.kind).toBe("PLAY_UPDATE");
    expect(play.contactId).toBe("rohan");

    expect(
      resolveVoiceIntent({ utterance: "आज किससे बात करूँ?", viewerId: "rohan", members: SHARMA_MEMBERS, locale: "hi-IN", now }).kind
    ).toBe("OPEN_CONVERSATION");

    const rem = resolveVoiceIntent({
      utterance: "Remind me to call Dadi tomorrow at 7 pm",
      viewerId: "rohan",
      members: SHARMA_MEMBERS,
      locale: "en-IN",
      now,
    });
    expect(rem.kind).toBe("DRAFT_REMINDER");
    expect(rem.contactId).toBe("dadi");
    expect(rem.dueAtIso).toBe("2026-12-27T13:30:00.000Z");
  });

  it("safely rejects bare yes, stop, negation, tentative, conditional, and multi-intent", () => {
    expect(resolveVoiceIntent({ utterance: "yes", viewerId: "rohan", members: SHARMA_MEMBERS, locale: "en-IN", now }).kind).toBe("CLARIFY");
    expect(resolveVoiceIntent({ utterance: "हाँ", viewerId: "dadi", members: SHARMA_MEMBERS, locale: "hi-IN", now }).kind).toBe("CLARIFY");
    expect(resolveVoiceIntent({ utterance: "रुको", viewerId: "dadi", members: SHARMA_MEMBERS, locale: "hi-IN", now }).kind).toBe("STOP");
    expect(resolveVoiceIntent({ utterance: "don't remind me to call Dadi", viewerId: "rohan", members: SHARMA_MEMBERS, locale: "en-IN", now }).kind).toBe("CANCEL_ACTION");
    expect(resolveVoiceIntent({ utterance: "यादें मत खोलो", viewerId: "dadi", members: SHARMA_MEMBERS, locale: "hi-IN", now }).kind).toBe("CANCEL_ACTION");
    expect(resolveVoiceIntent({ utterance: "Remind me to call Dadi tomorrow if I can", viewerId: "rohan", members: SHARMA_MEMBERS, locale: "en-IN", now }).kind).toBe("CLARIFY");
    expect(resolveVoiceIntent({ utterance: "Open my memories and remind me to call Dadi", viewerId: "rohan", members: SHARMA_MEMBERS, locale: "en-IN", now }).kind).toBe("CLARIFY");
  });

  it("supports GO_HOME, GO_BACK, Hindi stop words, and exact Saathi greeting/60s constants", () => {
    expect(SAATHI_LANGUAGE_NAME["hi-IN"]).toBe("Hindi");
    expect(SAATHI_LANGUAGE_NAME["en-IN"]).toBe("English");
    expect(getPihuGreeting("hi-IN", true)).toContain("आपको");
    expect(getPihuGreeting("en-IN", true)).toContain("Shall I");
    expect(getPihuGreeting("hi-IN")).toBe(SAATHI_GREETINGS["hi-IN"]);
    expect(SAATHI_GREETINGS["hi-IN"]).toBe("हाय, मैं पीहू हूँ। घर की खबर सुनें?");
    expect(SAATHI_GREETINGS["en-IN"]).toBe("Hey, it’s Pihu! Want to hear what’s new at home?");
    expect(SAATHI_GOODBYE["hi-IN"]).toBe("दादी, अभी मैं चलती हूँ। जब मन हो, फिर से बात कीजिए।");
    expect(getSaathiGoodbye("hi-IN", true)).toContain("दादी");
    expect(getSaathiGoodbye("hi-IN", false)).not.toContain("दादी");
    expect(getSaathiGoodbye("en-IN", false)).toBe(SAATHI_GOODBYE["en-IN"]);
    expect(SAATHI_IDLE_TIMEOUT_MS).toBe(60_000);
    expect(SAATHI_SAFETY_CAP_MS).toBe(110_000);

    expect(resolveVoiceIntent({ utterance: "घर चलो", viewerId: "dadi", members: SHARMA_MEMBERS, locale: "hi-IN", now }).kind).toBe("GO_HOME");
    expect(resolveVoiceIntent({ utterance: "Go home", viewerId: "rohan", members: SHARMA_MEMBERS, locale: "en-IN", now }).kind).toBe("GO_HOME");
    expect(resolveVoiceIntent({ utterance: "वापस चलो", viewerId: "dadi", members: SHARMA_MEMBERS, locale: "hi-IN", now }).kind).toBe("GO_BACK");
    expect(resolveVoiceIntent({ utterance: "बस", viewerId: "dadi", members: SHARMA_MEMBERS, locale: "hi-IN", now }).kind).toBe("STOP");
    expect(resolveVoiceIntent({ utterance: "stop listening", viewerId: "rohan", members: SHARMA_MEMBERS, locale: "en-IN", now }).kind).toBe("STOP");
  });
});

describe("Saathi phone navigation", () => {
  const intent = (utterance: string) => resolveVoiceIntent({
    utterance, viewerId: "dadi", members: SHARMA_MEMBERS, locale: "hi-IN",
  });

  it.each([
    ["Waapas chalo.", "GO_BACK"], ["Wapas chalo", "GO_BACK"],
    ["Aaj kisse baat karoon?", "OPEN_CONVERSATION"], ["Adhoori baat", "OPEN_CONVERSATION"],
    ["फैमिली रेडियो खोलो।", "OPEN_RADIO"], ["Open family radio", "OPEN_RADIO"],
    ["परिवार खोलो", "OPEN_FAMILY"], ["फैमिली खोलो", "OPEN_FAMILY"],
    ["Swipe left", "NEXT_TAB"], ["दाएँ स्वाइप करो", "PREV_TAB"],
    ["अगला पेज", "NEXT_TAB"], ["पीछे चलो", "GO_BACK"],
    ["मेरी यादें खोलो", "OPEN_MEMORIES"], ["पहली याद खोलो", "OPEN_MEMORY"],
    ["नहीं खुला है।", "CANCEL_ACTION"], ["अंजलि को मत खोलो", "CANCEL_ACTION"],
    ["don't scroll down", "CANCEL_ACTION"], ["radio mat kholo", "CANCEL_ACTION"],
    ["अंजलि और पापा का मैसेज खोलो", "CLARIFY"], ["open messages", "NONE"],
    ["send a message to Anjali", "NONE"], ["switch to Anjali", "NONE"],
    ["बंद कर दो", "STOP"], ["if you can open the family radio", "CLARIFY"],
    ["open a message to Anjali", "CLARIFY"], ["Anjali ka message", "OPEN_MESSAGE"],
  ])("%s → %s", (utterance, kind) => expect(intent(utterance).kind).toBe(kind));

  it.each([
    ["Meri yaadein kholo.", "OPEN_MEMORIES"], ["Pehli yaad kholo.", "OPEN_MEMORY"],
    ["Neeche scroll karo.", "SCROLL"], ["Anjali ko lao.", "OPEN_CONTACT"],
    ["अंजलि को लाओ", "OPEN_CONTACT"], ["Anjali ko bolo.", "NONE"],
    ["Anjali ko mat lao", "CANCEL_ACTION"], ["अंजलि को फ़ोन पर लाओ", "NONE"],
    ["Anjali ka message dikhao.", "OPEN_MESSAGE"], ["Family radio kholo.", "OPEN_RADIO"],
  ])("handles code-mixed speech %s as %s", (phrase, kind) => expect(intent(phrase).kind).toBe(kind));

  it("separates profile, visible message and reviewed playback", () => {
    expect(intent("अंजलि को खोलो।")).toMatchObject({ kind: "OPEN_CONTACT", contactId: "anjali" });
    expect(intent("Anjali ka profile kholo")).toMatchObject({ kind: "OPEN_CONTACT", contactId: "anjali" });
    expect(intent("अंजलि जी का मैसेज।")).toMatchObject({ kind: "OPEN_MESSAGE", contactId: "anjali" });
    expect(intent("अंजलि का संदेश सुनाओ")).toMatchObject({ kind: "PLAY_UPDATE", contactId: "anjali" });
    expect(intent("open Papa's message")).toMatchObject({ kind: "OPEN_MESSAGE", contactId: "papa" });
  });

  it("supports vertical movement and a return followed by scrolling", () => {
    expect(intent("वापस चलो, नीचे स्क्रॉल करो।")).toMatchObject({ kind: "GO_BACK", scroll: "down" });
    expect(intent("Wapas chalo, neeche scroll karo.")).toMatchObject({ kind: "GO_BACK", scroll: "down" });
    expect(intent("scroll up")).toMatchObject({ kind: "SCROLL", scroll: "up" });
    expect(intent("सबसे नीचे जाओ")).toMatchObject({ kind: "SCROLL", scroll: "bottom" });
  });

  it("makes quiet speech visible and clamps room noise, peaks and invalid inputs", async () => {
    const { saathiMicEnergy } = await import("@/lib/voice-agent-client");
    expect(saathiMicEnergy(0.002)).toBe(0);
    expect(saathiMicEnergy(NaN)).toBe(0);
    expect(saathiMicEnergy(0.02)).toBeGreaterThan(0.3);
    expect(saathiMicEnergy(0.06)).toBeGreaterThan(saathiMicEnergy(0.02));
    expect(saathiMicEnergy(1)).toBe(1);
  });
});

it.each([
  ["Pihu, please mujhe ghar le chalo", "GO_HOME"],
  ["पीहू मुझे वापस होम पर ले चलो", "GO_HOME"],
  ["जी वापस, जी वापस", "GO_BACK"],
  ["can you take me back to the home screen", "GO_HOME"],
  ["Pihu, stop listening please", "STOP"],
  ["Pihu, यादें मत खोलो", "CANCEL_ACTION"],
])("understands natural Pihu direction %s", (utterance, kind) => {
  expect(resolveVoiceIntent({ utterance, viewerId: "rohan", members: SHARMA_MEMBERS,
    locale: "hi-IN", now: new Date() }).kind).toBe(kind);
});
