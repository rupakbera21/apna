import {toSarvamTtsLocale} from "@/lib/languages";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ALL_LOCALES, NarrateRequestSchema } from "@/lib/contracts";
import { prepareSpeechText } from "@/lib/speech-prep";
import {
  clampPace,
  MAX_SAFE_PACE,
  MIN_SAFE_PACE,
  resolveVoiceProfile,
  VERIFIED_BULBUL_SPEAKERS,
  narrationRate,
  VOICE_PROFILE_VERSION,
} from "@/lib/voice-profiles";
import { narrateWithBulbul } from "@/lib/server/sarvam/narrate";
import { SarvamApiError } from "@/lib/server/sarvam/client";

function makeValidWavBase64(): string {
  const buf = Buffer.alloc(64);
  buf.write("RIFF", 0, "ascii");
  buf.write("WAVE", 8, "ascii");
  return buf.toString("base64");
}

describe("Centralized Voice Profiles", () => {
  it("resolves Rohan author (sending to Dadi) to Rohan's narrator identity", () => {
    const hi = resolveVoiceProfile({
      actorId: "rohan",
      languageCode: "hi-IN",
      deliveryTone: "tentative",
    });
    expect(hi.actorId).toBe("rohan");
    expect(hi.speakerId).toBe("aditya_hi_conversational");
    expect(hi.usedFallbackProfile).toBe(false);
    expect(hi.pace).toBe(0.95); // 0.98 - 0.03 tentative
    expect(VERIFIED_BULBUL_SPEAKERS.has(hi.speakerId)).toBe(true);

    const en = resolveVoiceProfile({
      actorId: "rohan",
      languageCode: "en-IN",
      deliveryTone: "everyday",
    });
    expect(en.actorId).toBe("rohan");
    expect(en.speakerId).toBe("dev_en_conversational");
    expect(en.pace).toBe(0.95);
  });

  it("resolves Dadi author (sending to Rohan) to Dadi's warm gentle voice", () => {
    const hi = resolveVoiceProfile({
      actorId: "dadi",
      languageCode: "hi-IN",
      deliveryTone: "caring",
    });
    expect(hi.actorId).toBe("dadi");
    expect(hi.speakerId).toBe("suman_hi_companion");
    expect(hi.deliveryStyle).toBe("gentle");
    expect(hi.pace).toBe(0.88); // 0.91 - 0.03 caring

    const en = resolveVoiceProfile({
      actorId: "dadi",
      languageCode: "en-IN",
    });
    expect(en.speakerId).toBe("aparna_en_companion");
    expect(en.pace).toBe(0.92);
  });

  it("resolves Papa author to measured reassuring voice", () => {
    const hi = resolveVoiceProfile({
      actorId: "papa",
      languageCode: "hi-IN",
      deliveryTone: "everyday",
    });
    expect(hi.speakerId).toBe("amit_hi_conversational");
    expect(hi.deliveryStyle).toBe("reassuring");
    expect(hi.pace).toBe(0.93);
  });

  it("resolves Anjali author to friendly conversational voice", () => {
    const hi = resolveVoiceProfile({
      actorId: "anjali",
      languageCode: "hi-IN",
      deliveryTone: "positive",
    });
    expect(hi.speakerId).toBe("roopa_hi_conversational");
    expect(hi.deliveryStyle).toBe("friendly");
    expect(hi.pace).toBe(0.99); // 0.97 + 0.02 positive
  });

  it("keeps four distinct English voices and a separate mixed-source narrator", () => {
    const speakers = ["rohan", "papa", "dadi", "anjali", "family-radio"].map(actorId =>
      resolveVoiceProfile({ actorId, languageCode: "en-IN" }).speakerId
    );
    expect(speakers).toEqual([
      "dev_en_conversational", "shubh_en_narration_gentle", "aparna_en_companion",
      "roopa_en_conversational", "simran_en_customer",
    ]);
    expect(new Set(speakers).size).toBe(5);
  });

  it("falls back to neutral family-radio for unknown/missing authors", () => {
    const missing = resolveVoiceProfile({
      actorId: undefined,
      languageCode: "hi-IN",
    });
    expect(missing.actorId).toBe("family-radio");
    expect(missing.usedFallbackProfile).toBe(true);
    expect(missing.speakerId).toBe("simran_hi_conversation");

    const unknown = resolveVoiceProfile({
      actorId: "stranger-id",
      languageCode: "en-IN",
    });
    expect(unknown.actorId).toBe("family-radio");
    expect(unknown.usedFallbackProfile).toBe(true);
    expect(unknown.speakerId).toBe("simran_en_customer");
  });

  it("uses neutral family-radio narrator for mixed-author bulletins", () => {
    const mixed = resolveVoiceProfile({
      actorId: "rohan",
      languageCode: "hi-IN",
      isMixedSource: true,
    });
    expect(mixed.actorId).toBe("family-radio");
    expect(mixed.usedFallbackProfile).toBe(true);
    expect(mixed.profileVersion).toBe(VOICE_PROFILE_VERSION);
  });

  it("clamps pace strictly inside safe family listening bounds", () => {
    expect(clampPace(0.4)).toBe(MIN_SAFE_PACE);
    expect(clampPace(1.9)).toBe(MAX_SAFE_PACE);
    expect(clampPace(0.934)).toBe(0.93);
  });
});

describe("Speech Preparation Utility", () => {
  it("normalizes noise and duplicate punctuation without losing facts or uncertainty", () => {
    const input =
      "**Rohan**   might come home on Friday..  His ticket isn't confirmed yet!!  We can meet at 8:10 pm on 25 December।";
    const output = prepareSpeechText(input);
    expect(output).toBe(
      "Rohan might come home on Friday. His ticket isn't confirmed yet! We can meet at 8:10 pm on 25 December।"
    );
    expect(output).toContain("might");
    expect(output).toContain("isn't confirmed");
    expect(output).toContain("8:10 pm");
    expect(output).toContain("25 December");
  });

  it("preserves Hindi negation, uncertainty, and adds clean sentence spacing", () => {
    const input =
      "रोहन शायद शुक्रवार को घर आएगा।।टिकट अभी पक्का नहीं हुआ है??";
    const output = prepareSpeechText(input);
    expect(output).toBe(
      "रोहन शायद शुक्रवार को घर आएगा। टिकट अभी पक्का नहीं हुआ है?"
    );
  });
});

describe("NarrateRequestSchema & Server Resolution", () => {
  const originalKey = process.env.SARVAM_API_KEY;

  beforeEach(() => {
    process.env.SARVAM_API_KEY = "test-placeholder-not-real";
  });

  afterEach(() => {
    process.env.SARVAM_API_KEY = originalKey;
    vi.restoreAllMocks();
  });

  it("accepts both new character-aware payload and legacy { text, languageCode }", () => {
    expect(
      NarrateRequestSchema.safeParse({
        text: "Hello family.",
        languageCode: "en-IN",
      }).success
    ).toBe(true);

    expect(
      NarrateRequestSchema.safeParse({
        text: "रोहन शायद शुक्रवार को घर आ सकता है।",
        languageCode: "hi-IN",
        actorId: "rohan",
        deliveryTone: "tentative",
        isMixedSource: false,
      }).success
    ).toBe(true);
  });

  it("rejects invalid actorId values", () => {
    expect(
      NarrateRequestSchema.safeParse({
        text: "Hello",
        languageCode: "hi-IN",
        actorId: "evil_actor",
      }).success
    ).toBe(false);
  });

  it("ignores arbitrary client speaker IDs and resolves verified profile server-side", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ audios: [makeValidWavBase64()] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const res = await narrateWithBulbul({
      text: "पापा, मेरा इंटरव्यू बुधवार को है।",
      languageCode: "hi-IN",
      actorId: "papa",
      deliveryTone: "reminder",
      speaker: "fake_client_voice_999",
    });

    expect(res.speaker).toBe("amit_hi_conversational");
    expect(res.profileId).toBe("papa");
    expect(res.pace).toBe(0.91); // 0.93 - 0.02 reminder
    expect(res.isLive).toBe(true);

    const [, init] = spy.mock.calls[0];
    const body = JSON.parse(String(init?.body));
    expect(body.speaker).toBe("amit_hi_conversational");
    expect(body.pace).toBe(0.91);
    expect(body.output_audio_codec).toBe("wav");
  });

  it.each([
    ["rohan", "dev_en_conversational", 0.92],
    ["papa", "shubh_en_narration_gentle", 0.88],
    ["dadi", "aparna_en_companion", 0.89],
    ["anjali", "roopa_en_conversational", 0.94],
  ] as const)("sends %s's English voice with tentative pacing", async (actorId, speaker, pace) => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      Response.json({ audios: [makeValidWavBase64()] })
    );
    const result = await narrateWithBulbul({
      actorId, text: "It might rain.", languageCode: "en-IN", deliveryTone: "tentative",
    });
    expect(result.profileVersion).toBe("v5");
    expect(JSON.parse(String(spy.mock.calls[0][1]?.body))).toMatchObject({ speaker, pace });
  });

  it("rejects malformed non-WAV bytes with INVALID_MODEL_OUTPUT", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          audios: [Buffer.from("corrupt-audio").toString("base64")],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    await expect(
      narrateWithBulbul({
        text: "Test",
        languageCode: "hi-IN",
        actorId: "dadi",
      })
    ).rejects.toThrow(SarvamApiError);
  });
});

it("keeps new voices at native speed and corrects legacy guest pacing only within bounds", () => {
  expect(narrationRate(.93,.93)).toBe(1);
  expect(narrationRate(.85,.93)).toBeCloseTo(1.094,3);
  expect(narrationRate(.82,1.06)).toBe(1.1);
  expect(narrationRate(undefined,.93)).toBe(1);
  expect(narrationRate(0,.93)).toBe(1);
});

const cast = [
  ["sharma","rohan","rohan"], ["sharma","dadi","dadi"],
  ["sharma","papa","papa"], ["sharma","anjali","anjali"],
  ["chatterjee","rohan","mili"], ["chatterjee","dadi","ma"],
  ["iyer","rohan","kavin"], ["iyer","dadi","paati"],
] as const;

it.each(ALL_LOCALES)("assigns all eight senders distinct profiles in %s", languageCode => {
  const speakers = new Set<string>();
  for (const [voiceFamily,actorId,character] of cast) {
    const profile = resolveVoiceProfile({ voiceFamily,actorId,languageCode });
    expect(profile.actorId).toBe(character);
    expect(VERIFIED_BULBUL_SPEAKERS.has(profile.speakerId)).toBe(true);
    expect(profile.languageCode).toBe(languageCode);
    expect(profile.pace).toBeGreaterThanOrEqual(MIN_SAFE_PACE);
    expect(profile.pace).toBeLessThanOrEqual(MAX_SAFE_PACE);
    speakers.add(profile.speakerId);
    expect(resolveVoiceProfile({voiceFamily,actorId,languageCode,isMixedSource:true}).actorId).toBe("family-radio");
  }
  expect(speakers.size).toBe(8);
});

it("keeps unsupported contacts neutral and rejects untrusted household labels",()=>{
  expect(resolveVoiceProfile({voiceFamily:"iyer",actorId:"papa",languageCode:"ta-IN"}).actorId).toBe("family-radio");
  expect(NarrateRequestSchema.safeParse({text:"Hi",voiceFamily:"custom-secret"}).success).toBe(false);
});

it("sends the resolved voice and excludes family metadata from Sarvam requests",async()=>{
  vi.stubEnv("SARVAM_API_KEY","offline-test");
  const spy=vi.spyOn(globalThis,"fetch").mockImplementation(async()=>Response.json({audios:[makeValidWavBase64()]}));
  try {
    for (const [voiceFamily,actorId,character] of cast) {
      for (const languageCode of ALL_LOCALES) {
      const input=NarrateRequestSchema.parse({voiceFamily,actorId,languageCode,text:languageCode==="bn-IN"?"মিলি বলছে, মা কেমন আছেন তুমি?":"Test",speaker:"untrusted"});
      const result=await narrateWithBulbul(input);
      expect(result.profileId).toBe(character);
      const sent=JSON.parse(String(spy.mock.calls.at(-1)?.[1]?.body));
      expect(sent.speaker).toBe(result.speaker);
      expect(sent.speaker).not.toBe("untrusted");
      expect(sent).not.toHaveProperty("voiceFamily");
      expect(sent).not.toHaveProperty("actorId");
      expect(sent.language_code).toBe(toSarvamTtsLocale(languageCode));
      expect(sent.pace).toBe(result.pace);
      if(languageCode==="bn-IN")expect(sent.text).toBe("মিলি বলছে, মা কেমন আছো তুমি?");
      }
    }
  } finally { spy.mockRestore();vi.unstubAllEnvs(); }
});
