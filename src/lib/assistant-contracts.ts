import { z } from "zod";
import { ActorIdSchema, SupportedLocaleSchema } from "./contracts";

export const PrismIntentSchema = z.enum([
  "promise",
  "tentative",
  "event",
  "memory",
  "changed",
  "none",
]);
export type PrismIntent = z.infer<typeof PrismIntentSchema>;

export const PrismNextStepSchema = z.enum(["ask", "check", "offer", "skip"]);
export type PrismNextStep = z.infer<typeof PrismNextStepSchema>;

export const ReminderStateSchema = z.enum([
  "suggestion",
  "editing",
  "confirmed",
  "snoozed",
  "completed",
  "dismissed",
]);
export type ReminderState = z.infer<typeof ReminderStateSchema>;

export const SourceKindSchema = z.enum(["note", "memory"]);
export type SourceKind = z.infer<typeof SourceKindSchema>;

export const PrismDecisionAnswerSchema = z.object({
  choice: z.string().min(1),
  confidence: z.number().finite().min(0).max(1),
  probabilities: z.record(z.string(), z.number().finite().min(0).max(1)),
});

export const PrismRawResponseSchema = z.object({
  answers: z.object({
    intent: PrismDecisionAnswerSchema,
    sensitive: z.object({
      noul: z.number().finite().min(0).max(1),
    }),
    next_step: PrismDecisionAnswerSchema,
  }),
});

export interface PrismNormalizedDecision {
  intent: PrismIntent;
  intentConfidence: number;
  intentProbability: number;
  nextStep: PrismNextStep;
  nextStepConfidence: number;
  nextStepProbability: number;
  sensitiveProbability: number;
  suppressedForSensitivity: boolean;
  modelId: string;
}

export const FollowUpApiRequestSchema = z.object({
  text: z.string().min(1).max(4000),
  sourceKind: SourceKindSchema,
  sourceId: z.string().min(1).max(120),
  sourceCreatedAt: z.string().min(1).max(80),
  speakerRole: z.enum(["self", "other"]),
  speakerLabel: z.string().min(1).max(60),
  listenerLabel: z.string().min(1).max(60),
  locale: SupportedLocaleSchema,
});
export type FollowUpApiRequest = z.infer<typeof FollowUpApiRequestSchema>;

export interface FollowUpApiResponse {
  decision: PrismNormalizedDecision;
  /** Grounded suggestion text (question or promise check-in) or null when skipped/sensitive. */
  question: string | null;
  /** Exact verbatim excerpt from the approved source supporting the suggestion (null when sensitive/skipped). */
  evidenceQuote: string | null;
  /** Raw relative time phrase found in source text, if any. */
  timePhrase: string | null;
  /** Validated ISO UTC timestamp anchored to source createdAt in Asia/Kolkata, if unambiguous and in the future. */
  dueAtIso: string | null;
  /** True when the time phrase is missing, ambiguous, past, or needs user clarification before confirming. */
  needsClarification: boolean;
  /** Optional short explanation when dueAtIso is null. */
  timeReason?: string;
  /** Whether a reminder offer is safe to propose for explicit user review. */
  proposeReminder: boolean;
  /** Whether output came from live Prism (+ optional 105B) or local fallback. */
  origin: "prism-105b" | "prism-only" | "local-fallback";
  modelsUsed: string[];
}

export interface CallReminder {
  id: string;
  familyId: string;
  ownerId: ActorId;
  contactId: ActorId;
  contactName: string;
  sourceKind: SourceKind;
  sourceId: string;
  sourceRevision: string;
  sourceTitle: string;
  purpose: string;
  question: string | null;
  evidenceQuote: string | null;
  rawTimePhrase: string | null;
  /** ISO UTC timestamp for the confirmed reminder instant. */
  dueAtIso: string;
  /** Timezone identifier (always Asia/Kolkata for display). */
  timeZone: string;
  state: ReminderState;
  origin: "user-confirmed" | "prism-proposal";
  createdAtIso: string;
  completedAtIso?: string | null;
}

export const SENSITIVITY_SUPPRESS_THRESHOLD = 0.3;
export const OFFER_PROBABILITY_THRESHOLD = 0.6;

export interface ActiveCallsHandoff {
  sourceKind: SourceKind;
  sourceId: string;
  sourceRevision: string;
  sourceTitle: string;
  contactId: ActorId;
  question: string;
  evidenceQuote?: string;
  origin: "sample" | "user-kept" | "prism-105b" | "local-fallback";
}

export type ActorId = z.infer<typeof ActorIdSchema>;
