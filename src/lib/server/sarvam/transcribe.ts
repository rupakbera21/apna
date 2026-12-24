import { z } from "zod";
import { SARVAM_MODELS, SarvamApiError, sarvamFetch } from "./client";

const RawTranscribeSchema = z.object({
  request_id: z.string().nullable().optional(),
  transcript: z.string(),
  language_code: z.string().nullable().optional(),
});

export interface TranscribeInput {
  file: Blob;
  filename: string;
  languageCode?: "unknown" | "en-IN" | "hi-IN";
}

export async function transcribeWithSaaras(input: TranscribeInput) {
  const formData = new FormData();
  formData.append("file", input.file, input.filename);
  formData.append("model", SARVAM_MODELS.stt);
  formData.append("mode", "transcribe");
  if (input.languageCode && input.languageCode !== "unknown") {
    formData.append("language_code", input.languageCode);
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

  return {
    transcript: parsed.data.transcript.trim(),
    languageCode: parsed.data.language_code ?? input.languageCode ?? "en-IN",
    modelId: SARVAM_MODELS.stt,
    requestId: parsed.data.request_id ?? null,
    isLive: true,
  };
}
