import { z } from "zod";
import { ActorIdSchema, SupportedLocaleSchema } from "./contracts";

export const MemoryKindSchema = z.enum(["photo", "voice", "document"]);
export type MemoryKind = z.infer<typeof MemoryKindSchema>;

export const MemoryProvenanceSchema = z.enum(["sample", "live-provider", "manual"]);
export type MemoryProvenance = z.infer<typeof MemoryProvenanceSchema>;

export const DateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD");

export interface YaadeinMemory {
  id: string;
  familyId: string;
  kind: MemoryKind;
  provenance: MemoryProvenance;
  title: string;
  /** User-confirmed / approved story or verbatim page text. */
  approvedText: string;
  /** Raw extracted OCR / original speech text (preserved separately). */
  originalText?: string;
  /** Optional editable observation proposed by Gemma 4 (never auto-saved as fact). */
  modelObservation?: string;
  /** Explicit checkbox confirmation for Virasat handwritten pages. */
  textChecked: boolean;
  /** Page language for Virasat (independent of listening language). */
  pageLocale: z.infer<typeof SupportedLocaleSchema>;
  /** Listening / primary language of the memory. */
  locale: z.infer<typeof SupportedLocaleSchema>;
  /** Confirmed calendar date from family memory ONLY (never upload/EXIF/OCR date). */
  confirmedDate: string | null;
  confirmedPlace?: string;
  occasion?: string;
  storytellerId: string;
  storytellerName: string;
  storytellerAvatar: z.infer<typeof ActorIdSchema>;
  /** Exact intended recipient ID (null = self only). */
  recipientId: string | null;
  recipientName?: string;
  /** Image preview URL (photo or Virasat page). */
  imageUrl?: string;
  imageMimeType?: string;
  /** Optional secondary handwritten recipe page URL (used in featured sample). */
  secondaryImageUrl?: string;
  /** Actual human recording URL ONLY when genuinely recorded. */
  originalAudioUrl?: string;
  originalAudioDurationSec?: number;
  /** Linked source note ID when saved from Reply / Radio. */
  sourceNoteId?: string;
  parentNoteId?: string;
  /** Grounded question for next real phone call (only when explicitly confirmed). */
  groundedQuestion?: string;
  /** Optional "On this day" resurfacing toggle. */
  resurfaceEnabled: boolean;
  /** Local YYYY-MM-DD when hidden for today. */
  hiddenForDate?: string | null;
  /** ISO timestamp when saved locally / server-side. */
  savedAt: string;
  isSample: boolean;
  /** Idempotency key for save/retry deduplication. */
  clientOpId?: string;
  consentOwnerId: string;
  consentAt: string;
  /** Set when linked source note is withdrawn. */
  revokedAt?: string | null;
}

export const PhotoAnalysisResponseSchema = z.object({
  observation: z.string().min(1).max(400),
  suggestedTitle: z.string().min(1).max(80).optional(),
  languageCode: SupportedLocaleSchema,
  modelId: z.string(),
  isLive: z.boolean(),
});
export type PhotoAnalysisResponse = z.infer<typeof PhotoAnalysisResponseSchema>;

export const DocumentJobStartResponseSchema = z.object({
  handle: z.string().min(1),
  status: z.enum(["pending", "processing", "completed", "partially_completed"]),
  languageCode: SupportedLocaleSchema,
  retentionDays: z.number().int().positive(),
  isLive: z.boolean(),
});
export type DocumentJobStartResponse = z.infer<typeof DocumentJobStartResponseSchema>;

export const DocumentJobStatusResponseSchema = z.object({
  status: z.enum(["pending", "processing", "completed", "partially_completed", "failed", "rejected"]),
  extractedText: z.string().optional(),
  pageCount: z.number().int().min(0).optional(),
  partialWarning: z.string().optional(),
  error: z.string().optional(),
  languageCode: SupportedLocaleSchema,
  isLive: z.boolean(),
});
export type DocumentJobStatusResponse = z.infer<typeof DocumentJobStatusResponseSchema>;

export const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MiB normalized
export const MAX_INCOMING_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MiB raw upload cap
export const MAX_IMAGE_DIMENSION = 2000;
export const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png"]);

/** Server-only gate for durable private Yaadein persistence. Defaults OFF. */
export function isPrivateYaadeinEnabled(): boolean {
  return process.env.APNA_PRIVATE_YAADEIN_ENABLED === "true";
}

export const SAMPLE_PICKLE_MEMORY_ID = "sample-yaadein-mango-pickle";
