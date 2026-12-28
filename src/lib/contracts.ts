import { z } from "zod";
import { DeliveryToneSchema, VoiceActorIdSchema, VoiceFamilySchema } from "./voice-profiles";
import {
  ALL_LOCALES,
  INDIAN_LOCALES,
  SupportedLocaleSchema,
  type SupportedLocale,
} from "./languages";

export { ALL_LOCALES, INDIAN_LOCALES, SupportedLocaleSchema };
export type { SupportedLocale };

export const ActorIdSchema = z.enum(["rohan", "dadi", "anjali", "papa"]);
export type ActorId = z.infer<typeof ActorIdSchema>;

export interface FamilyMember {
  portrait?: import("@/components/FamilyAvatar").Portrait;
  id: ActorId;
  name: string;
  hindiName: string;
  role: string;
  locale: SupportedLocale;
  simpleView: boolean;
  avatarBg: string;
  skinTone: string;
  shirtColor: string;
  hairStyle: "short" | "bun" | "ponytail" | "mustache";
}

export const FamilyNoteSchema = z.object({
  id: z.string().min(1),
  familyId: z.string().min(1),
  authorId: ActorIdSchema,
  recipientId: ActorIdSchema.optional(),
  authorName: z.string().min(1),
  locale: SupportedLocaleSchema,
  transcript: z.string().min(1).max(2000),
  originalTranscript: z.string().min(1).max(2000).optional(),
  edited: z.boolean().default(false),
  durationSec: z.number().min(0).max(35),
  createdAt: z.string(),
  parentNoteId: z.string().optional(),
  isSample: z.boolean().default(false),
  source: z.enum(["live-mic", "typed", "sample"]),
  summaryLine: z.string().optional(),
  clientRequestId: z.string().optional(),
});
export type FamilyNote = z.infer<typeof FamilyNoteSchema>;

export const EditionSummarySchema = z.object({
  headline: z.string().min(1).max(240),
  spokenScript: z.string().min(1).max(1200),
  speaker: z.string().min(1).max(80),
  certainty: z.enum(["confirmed", "tentative", "question", "mixed"]),
  deliveryTone: DeliveryToneSchema.optional(),
  certaintyNote: z.string().max(240).optional(),
  openDetail: z.string().max(240).optional(),
  suggestedQuestion: z.string().max(240).optional(),
  sourceIds: z.array(z.string().min(1)).min(1),
  languageCode: SupportedLocaleSchema,
});
export type EditionSummary = z.infer<typeof EditionSummarySchema>;

export const StoredEditionSchema = EditionSummarySchema.extend({
  id: z.string().min(1),
  familyId: z.string().min(1),
  sourceRevisions: z.array(z.string()),
  createdAt: z.string(),
  isLiveModel: z.boolean(),
  modelId: z.string().optional(),
  speakerId: ActorIdSchema.optional(),
  usedModels: z.array(z.string()).optional(),
  translatedCount: z.number().int().min(0).optional(),
  sourceLocales: z.array(SupportedLocaleSchema).optional(),
  audioDataUrl: z.string().optional(),
  audioMimeType: z.string().optional(),
  audioModelId: z.string().optional(),
  isLiveAudio: z.boolean().default(false),
  noteTextFallback: z.string().optional(),
});
export type StoredEdition = z.infer<typeof StoredEditionSchema>;

export const TranscribeResponseSchema = z.object({
  transcript: z.string(),
  languageCode: z.string(),
  modelId: z.string(),
  isLive: z.boolean(),
  requestId: z.string().nullable().optional(),
});
export type TranscribeResponse = z.infer<typeof TranscribeResponseSchema>;

export const DictateResponseSchema = z.object({
  transcript: z.string(),
  text: z.string(),
  languageCode: z.string(),
  modelId: z.string(),
  isLive: z.boolean(),
  degraded: z.boolean().optional(),
  correctionCount: z.number().int().min(0).optional(),
  requestId: z.string().nullable().optional(),
  usage: z
    .object({
      audio_duration_s: z.number().optional(),
      words: z.number().optional(),
    })
    .nullable()
    .optional(),
});
export type DictateResponse = z.infer<typeof DictateResponseSchema>;

export const EditionRequestSchema = z.object({
  familyId: z.string().min(1).max(80),
  targetLanguage: SupportedLocaleSchema.default("en-IN"),
  notes: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        authorId: ActorIdSchema.optional(),
        authorName: z.string().min(1).max(80),
        locale: SupportedLocaleSchema,
        transcript: z.string().min(1).max(2000),
        createdAt: z.string(),
      })
    )
    .min(1)
    .max(3),
});
export type EditionRequest = z.infer<typeof EditionRequestSchema>;

export const NarrateRequestSchema = z.object({
  text: z.string().min(1).max(1500),
  languageCode: SupportedLocaleSchema.default("en-IN"),
  actorId: VoiceActorIdSchema.optional(),
  voiceFamily: VoiceFamilySchema.optional(),
  deliveryTone: DeliveryToneSchema.optional(),
  isMixedSource: z.boolean().optional(),
  /** Kept for backwards compatibility only; server resolves speakers via voice-profiles. */
  speaker: z.string().min(1).max(80).optional(),
});
export type NarrateRequest = z.infer<typeof NarrateRequestSchema>;

export const ApiErrorSchema = z.object({
  error: z.string(),
  code: z.enum([
    "CONFIG_MISSING",
    "AUTH_ERROR",
    "INSUFFICIENT_CREDITS",
    "RATE_LIMITED",
    "BAD_REQUEST",
    "UPSTREAM_ERROR",
    "INVALID_MODEL_OUTPUT",
    "TIMEOUT",
  ]),
  retryable: z.boolean(),
  retryAfterSec: z.number().optional(),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;
