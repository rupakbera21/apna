import { banglaNarration } from "@/lib/bengali-speech";
import { z } from "zod";
import type { ActorId, SupportedLocale } from "@/lib/contracts";
import { toSarvamTtsLocale } from "@/lib/languages";
import { prepareSpeechText } from "@/lib/speech-prep";
import {
  resolveVoiceProfile,
  type DeliveryTone,
  type VoiceActorId,
  type VoiceFamily,
} from "@/lib/voice-profiles";
import { SARVAM_MODELS, SarvamApiError, sarvamFetch } from "./client";
import { isValidWavBuffer } from "./security";

const RawTtsSchema = z.object({
  audios: z.array(z.string().min(1)).min(1),
});

export interface NarrateInput {
  text: string;
  languageCode: SupportedLocale;
  actorId?: ActorId | VoiceActorId;
  deliveryTone?: DeliveryTone;
  voiceFamily?: VoiceFamily;
  isMixedSource?: boolean;
  /** Ignored for speaker selection unless mapped through voice-profiles; kept for legacy compatibility. */
  speaker?: string;
}

export async function narrateWithBulbul(input: NarrateInput) {
  const preparedText = prepareSpeechText(input.languageCode === "bn-IN" ? banglaNarration(input.text) : input.text);
  if (!preparedText) {
    throw new SarvamApiError({
      message: "Nothing to narrate after preparing speech text.",
      status: 400,
      code: "BAD_REQUEST",
      retryable: false,
    });
  }

  // Always resolve the speaker and pace server-side from verified profiles.
  // Never trust an arbitrary client-supplied speaker identifier.
  const voice = resolveVoiceProfile({
    actorId: input.actorId,
    voiceFamily: input.voiceFamily,
    languageCode: input.languageCode,
    deliveryTone: input.deliveryTone,
    isMixedSource: input.isMixedSource,
  });

  const res = await sarvamFetch("/text-to-speech", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: preparedText,
      language_code: toSarvamTtsLocale(input.languageCode),
      speaker: voice.speakerId,
      model: SARVAM_MODELS.tts,
      pace: voice.pace,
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
    speaker: voice.speakerId,
    profileId: voice.actorId,
    profileVersion: voice.profileVersion,
    deliveryTone: voice.deliveryTone,
    pace: voice.pace,
    usedFallbackProfile: voice.usedFallbackProfile,
    byteLength: decoded.length,
    isLive: true,
  };
}
