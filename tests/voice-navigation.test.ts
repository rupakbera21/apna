import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/assistant/voice-intent/route";
import { resolveVoiceIntent } from "@/lib/voice-intent";
import { asNavigation, singleContact } from "@/lib/voice-navigation";
import { SHARMA_MEMBERS } from "@/lib/sample-data";

describe("Saathi navigation", () => {
  it.each([
    ["Back karo.", "GO_BACK"], ["wapas karo", "GO_BACK"],
    ["Wapas jao, wapas jao.", "GO_BACK"], ["वापस जाओ", "GO_BACK"],
    ["wapas jao home jao", "GO_HOME"], ["वापस जाओ, घर में जाओ।", "GO_HOME"],
    ["Wapas jao, ghar mein jao.", "GO_HOME"], ["Goodbye!", "STOP"],
    ["wapas mat jao", "CANCEL_ACTION"],
  ])("%s resolves immediately", (utterance, kind) => {
    expect(resolveVoiceIntent({ utterance, members: SHARMA_MEMBERS, viewerId: "dadi", locale: "hi-IN" }).kind).toBe(kind);
  });

  it("binds a short follow-up to only one locally known contact", () => {
    const recent = singleContact("Anjali Kolav.", "dadi");
    expect(recent).toBe("anjali");
    expect(asNavigation("OPEN_MESSAGE", "Sandesh.", "dadi", recent)).toMatchObject({contactId: "anjali"});
    for (const text of ["Papa or Anjali message", "someone else", "unknown message"]) {
      expect(asNavigation("OPEN_MESSAGE", text, "dadi", recent)).toBeNull();
    }
    expect(asNavigation("OPEN_MESSAGE", "Sandesh.", "dadi", undefined)).toBeNull();
    expect(asNavigation("OPEN_MESSAGE", "Sandesh.", "dadi", "dadi")).toBeNull();
    expect(asNavigation("SEND", "send it", "dadi", recent)).toBeNull();
    expect(asNavigation("SCROLL_TOP", "take me to the beginning", "dadi", undefined)).toMatchObject({kind:"SCROLL", scroll:"top"});
  });
});

describe("local 105B classifier", () => {
  const input = {text:"wahi purane kisse dikha do", locale:"hi-IN", screen:"calls", hasRecentContact:false};
  const send = (body: unknown = input) => POST(new Request("http://127.0.0.1:3000/api/assistant/voice-intent", {
    method:"POST", headers:{"content-type":"application/json","x-apna-voice-request":"1"}, body:JSON.stringify(body),
  }));
  const model = vi.fn();
  beforeEach(() => {
    vi.stubGlobal("fetch", model);
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("APNA_VOICE_AGENT_ENABLED", "true");
    for (const name of ["SARVAM_VOICE_AGENT_API_KEY","SARVAM_VOICE_APP_ID","SARVAM_VOICE_ORG_ID","SARVAM_VOICE_WORKSPACE_ID","SARVAM_API_KEY"]) vi.stubEnv(name,"local-test");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    model.mockReset();
  });
  const answer = (value: unknown) => model.mockResolvedValueOnce(Response.json({
    choices:[{message:{content:JSON.stringify(value)}}],
  }));
  it("uses only the current turn and returns only a label",async () => {
    answer({action:"OPEN_MEMORIES",confidence:0.98});
    const response = await send();
    expect(await response.json()).toEqual({action:"OPEN_MEMORIES"});
    const payload = JSON.parse(model.mock.calls[0][1].body);
    expect(payload.model).toBe("sarvam-105b");
    expect(JSON.parse(payload.messages[1].content)).toEqual(input);
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
  it("rejects extra data, credentials and hosted traffic before inference", async () => {
    expect((await send({...input,history:[]})).status).toBe(400);
    for (const text of ["OTP 123456", "message forward karo","don't open it"]) {
      expect((await (await send({...input,text})).json()).action).toBe("CLARIFY");
    }
    vi.stubEnv("VERCEL_ENV","preview");
    expect((await send()).status).toBe(403);
    expect(model).not.toHaveBeenCalled();
  });
  it("declines weak, unsafe, malformed or failed predictions", async () => {
    for (const value of [{action:"GO_HOME",confidence:0.5}, {action:"SAVE",confidence:1},
      {action:"GO_HOME",confidence:1,url:"invalid"}, null]) {
      answer(value);
      expect((await (await send()).json()).action).toBe("CLARIFY");
    }
    model.mockRejectedValueOnce(new Error("offline"));
    expect((await send()).status).toBe(503);
  });
});
