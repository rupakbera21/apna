import { z } from "zod";
import type { SupportedLocale } from "@/lib/contracts";
import {
  buildFamilyDictateContext,
  buildFamilyVocabulary,
} from "@/lib/family-vocabulary";
import { SARVAM_MODELS, SarvamApiError, sarvamFetch } from "./client";

const RawDictateSchema = z.object({
  request_id: z.string().nullable().optional(),
  transcript: z.string(),
  text: z.string(),
  language_code: z.string().nullable().optional(),
  model: z.string().optional(),
  corrections: z.array(z.unknown()).optional(),
  // Sarvam returns a reason code (HTTP 200) when finishing was skipped.
  // Accept legacy boolean responses as well.
  degraded: z.union([z.string().min(1), z.boolean()]).nullish(),
  usage: z
    .object({
      audio_duration_s: z.number().optional(),
      words: z.number().optional(),
    })
    .nullable()
    .optional(),
});

export interface DictateInput {
  file: Blob;
  filename: string;
  languageCode?: "unknown" | SupportedLocale;
  memberNames?: string[];
}

/**
 * Server-only Sarvam Dictate clip refinement adapter (`POST /v2/dictate`).
 * Reuses the original recorded clip and returns both verbatim (`transcript`)
 * and refined (`text`) outputs without modifying the original audio.
 */
export async function refineWithDictate(input: DictateInput) {
  const formData = new FormData();
  const baseType = input.file.type.split(";")[0].trim();
  const audio =
    baseType && baseType !== input.file.type
      ? input.file.slice(0, input.file.size, baseType)
      : input.file;

  formData.append("file", audio, input.filename);
  formData.append("model", SARVAM_MODELS.dictate);
  if (input.languageCode && input.languageCode !== "unknown") {
    formData.append("language_code", input.languageCode);
  }
  formData.append(
    "vocabulary",
    JSON.stringify(buildFamilyVocabulary(input.memberNames))
  );
  formData.append(
    "context",
    JSON.stringify(buildFamilyDictateContext(input.memberNames))
  );

  const res = await sarvamFetch("/v2/dictate", {
    method: "POST",
    body: formData,
  });

  const json: unknown = await res.json();
  const parsed = RawDictateSchema.safeParse(json);
  if (!parsed.success) {
    throw new SarvamApiError({
      message: "Unexpected response format from Sarvam Dictate.",
      status: 502,
      code: "INVALID_MODEL_OUTPUT",
      retryable: true,
    });
  }

  return {
    transcript: parsed.data.transcript.trim(),
    text: parsed.data.text.trim(),
    languageCode: parsed.data.language_code ?? input.languageCode ?? "en-IN",
    modelId: parsed.data.model ?? SARVAM_MODELS.dictate,
    requestId: parsed.data.request_id ?? null,
    degraded: Boolean(parsed.data.degraded),
    correctionCount: parsed.data.corrections?.length ?? 0,
    usage: parsed.data.usage ?? null,
    isLive: true,
  };
}
