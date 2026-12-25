import { z } from "zod";
import {
  SARVAM_DEFAULT_SPEAKERS,
  SARVAM_MODELS,
  SarvamApiError,
  sarvamFetch,
} from "./client";
import { ALLOWED_BULBUL_SPEAKERS, isValidWavBuffer } from "./security";

const RawTtsSchema = z.object({
  audios: z.array(z.string().min(1)).min(1),
});

export interface NarrateInput {
  text: string;
  languageCode: "en-IN" | "hi-IN";
  speaker?: string;
}

export async function narrateWithBulbul(input: NarrateInput) {
  const speaker =
    input.speaker && ALLOWED_BULBUL_SPEAKERS.has(input.speaker)
      ? input.speaker
      : SARVAM_DEFAULT_SPEAKERS[input.languageCode];

  const res = await sarvamFetch("/text-to-speech", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: input.text.trim(),
      language_code: input.languageCode,
      speaker,
      model: SARVAM_MODELS.tts,
      pace: 0.96,
      speech_sample_rate: 22050,
      enable_preprocessing: true,
      output_audio_codec: "wav",
    }),
  });

  const json: unknown = await res.json();
  const parsed = RawTtsSchema.safeParse(json);
  if (!parsed.success) {
    throw new SarvamApiError({
      message: "Bulbul did not return playable audio bytes.",
      status: 502,
      code: "INVALID_MODEL_OUTPUT",
      retryable: true,
    });
  }

  const audioBase64 = parsed.data.audios[0];
  const decoded = Buffer.from(audioBase64, "base64");
  if (!isValidWavBuffer(decoded)) {
    throw new SarvamApiError({
      message: "Generated audio was not a valid playable WAV stream.",
      status: 502,
      code: "INVALID_MODEL_OUTPUT",
      retryable: true,
    });
  }

  return {
    audioBase64,
    mimeType: "audio/wav",
    modelId: SARVAM_MODELS.tts,
    speaker,
    byteLength: decoded.length,
    isLive: true,
  };
}
