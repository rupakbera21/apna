import { generateEditionWithSarvam105B } from "@/lib/server/sarvam/edition";
import { ALL_LOCALES } from "@/lib/contracts";
import { playbackLabels } from "@/lib/i18n/playback";
import { toolLabels } from "@/lib/i18n/tools";
import { prepareSpeechText } from "@/lib/speech-prep";
import { resolveVoiceProfile } from "@/lib/voice-profiles";
import { expect, it, vi } from "vitest";
import { banglaGreeting, banglaNarration } from "@/lib/bengali-speech";
import { resolveNoteSourceLocale } from "@/lib/languages";
import { prepareNotesWithMayura } from "@/lib/server/sarvam/edition";

it.each([
  ["maa kaemon acho tumi", "মা, কেমন আছো তুমি?"],
  ["Ma, tumi kemon achhen?", "মা, তুমি কেমন আছো?"],
  ["আপনি কেমন আছো?", "আপনি কেমন আছেন?"],
  ["মা কেমন আছেন তুমি?", "মা, কেমন আছো তুমি?"],
  ["ma kemon achen", "মা, কেমন আছেন?"],
  ["apni kemon acho", "আপনি কেমন আছেন?"],
])(
  "prepares Bengali greeting %s without changing the input note",
  async (transcript, expected) => {
    expect(banglaGreeting(transcript)).toBe(expected);
    expect(resolveNoteSourceLocale(transcript, "en-IN")).toBe("bn-IN");
    const note = {
      id: "a",
      authorName: "Mili",
      createdAt: "",
      locale: "en-IN" as const,
      transcript,
    };
    const { preparedNotes, translatedCount } = await prepareNotesWithMayura({
      notes: [note],
      familyId: "chatterjee-sandbox",
      targetLanguage: "bn-IN",
    });
    expect(translatedCount).toBe(0);
    expect(preparedNotes[0].preparedText).toBe(expected);
    expect(note.transcript).toBe(transcript);
  },
);

it.each([
  "Ma, ask if he can come",
  "maa kaemon acho tumi tomorrow",
  "তুমি কি আসবে না?",
  "মা ৪.৫",
  "কি বললে?",
])("does not guess for %s", (text) => {
  expect(banglaGreeting(text)).toBeUndefined();
  expect(banglaNarration(text)).toBe(text);
});
it("matches Bengali verbs to pronouns within a bulletin", () => {
  expect(banglaNarration("মিলি বলছে, মা কেমন আছেন তুমি?")).toBe(
    "মিলি বলছে, মা কেমন আছো তুমি?",
  );
});
it.each([
  ["chatterjee", "Female"],
  ["sharma", "Male"],
  ["iyer", "Male"],
])("uses the correct speaker hint in %s", async (family, gender) => {
  vi.stubEnv("SARVAM_API_KEY", "offline-test");
  const spy = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () =>
      Response.json({ translated_text: "मैं ठीक हूँ।" }),
    );
  try {
    await prepareNotesWithMayura({
      familyId: family + "-sandbox",
      targetLanguage: "hi-IN",
      notes: [
        {
          id: "a",
          authorId: "rohan",
          authorName: "A",
          createdAt: "",
          locale: "en-IN",
          transcript: "I am fine.",
        },
      ],
    });
    expect(JSON.parse(String(spy.mock.calls[0][1]?.body)).speaker_gender).toBe(
      gender,
    );
  } finally {
    spy.mockRestore();
    vi.unstubAllEnvs();
  }
});
it("retains Mili's attribution and familiar question in Bengali Radio", async () => {
  vi.stubEnv("SARVAM_API_KEY", "offline-test");
  const content = JSON.stringify({
    speaker: "Mili",
    languageCode: "bn-IN",
    headline: "মায়ের খবর",
    certainty: "question",
    spokenScript: "মিলি বলছে, মা কেমন আছেন তুমি?",
    sourceIds: ["s1"],
  });
  const spy = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () =>
      Response.json({ choices: [{ message: { content } }] }),
    );
  try {
    const { summary } = await generateEditionWithSarvam105B({
      familyId: "chatterjee-sandbox",
      targetLanguage: "bn-IN",
      notes: [
        {
          id: "a",
          authorId: "rohan",
          authorName: "Mili",
          createdAt: "",
          locale: "en-IN",
          transcript: "maa kaemon acho tumi",
        },
      ],
    });
    expect(summary.spokenScript).toBe("মিলি বলছে, মা কেমন আছো তুমি?");
    expect(summary.sourceIds).toEqual(["a"]);
    expect(spy).toHaveBeenCalledTimes(1);
  } finally {
    spy.mockRestore();
    vi.unstubAllEnvs();
  }
});
it.each(ALL_LOCALES)(
  "keeps generational pacing and translated controls for %s",
  (languageCode) => {
    for (const voiceFamily of ["sharma", "chatterjee", "iyer"] as const) {
      const pace = (actorId: "rohan" | "dadi") =>
        resolveVoiceProfile({ voiceFamily, actorId, languageCode }).pace;
      expect(pace("dadi")).toBeLessThan(pace("rohan"));
    }
    const labels = toolLabels(languageCode);
    expect(labels.launch("Cowork")).toContain("Cowork");
    if (languageCode !== "en-IN") {
      expect(labels.submit).not.toBe(toolLabels("en-IN").submit);
      expect(playbackLabels(languageCode).seek).not.toBe(
        playbackLabels("en-IN").seek,
      );
    }
  },
);
it("pauses between regional sentences while keeping decimals", () => {
  expect(prepareSpeechText("ভালো.তুমি কেমন?খরচ ৪.৫।")).toBe(
    "ভালো. তুমি কেমন? খরচ ৪.৫।",
  );
  expect(prepareSpeechText("வணக்கம்.நலமா?")).toBe("வணக்கம். நலமா?");
});
