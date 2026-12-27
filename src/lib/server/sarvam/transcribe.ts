import { z } from "zod";
import {
  normalizeLocaleTag,
  toSarvamSttLocale,
  type SupportedLocale,
} from "@/lib/languages";
import { SARVAM_MODELS, SarvamApiError, sarvamFetch } from "./client";

const RawTranscribeSchema = z.object({
  request_id: z.string().nullable().optional(),
  transcript: z.string(),
  language_code: z.string().nullable().optional(),
});

export interface TranscribeInput {
  file: Blob;
  filename: string;
  languageCode?: "unknown" | SupportedLocale;
}

export async function transcribeWithSaaras(input: TranscribeInput) {
  const formData = new FormData();
  // Chrome MediaRecorder adds codec parameters that Saaras can reject.
  // Keep the original container, bytes and filename on both upload and retry.
  const baseType = input.file.type.split(";")[0].trim();
  const audio = baseType && baseType !== input.file.type
    ? input.file.slice(0, input.file.size, baseType)
    : input.file;
  formData.append("file", audio, input.filename);
  formData.append("model", SARVAM_MODELS.stt);
  formData.append("mode", "transcribe");
  if (input.languageCode && input.languageCode !== "unknown") {
    formData.append("language_code", toSarvamSttLocale(input.languageCode));
  }

  const res = await sarvamFetch("/speech-to-text", {
    method: "POST",
    body: formData,
  });

  const json: unknown = await res.json();
  const parsed = RawTranscribeSchema.safeParse(json);
  if (!parsed.success) {
    throw new SarvamApiError({
      message: "Unexpected response format from Saaras transcription.",
      status: 502,
      code: "INVALID_MODEL_OUTPUT",
      retryable: true,
    });
  }

  const normalizedDetected =
    normalizeLocaleTag(parsed.data.language_code) ??
    (input.languageCode && input.languageCode !== "unknown"
      ? input.languageCode
      : "en-IN");

  return {
    transcript: parsed.data.transcript.trim(),
    languageCode: normalizedDetected,
    modelId: SARVAM_MODELS.stt,
    requestId: parsed.data.request_id ?? null,
    isLive: true,
  };
}
