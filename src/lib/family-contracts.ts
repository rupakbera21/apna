import { z } from "zod";
import { ActorIdSchema } from "./contracts";
import { PRIVATE_STORAGE_LOCALES } from "./languages";

/**
 * Private Supabase storage currently enforces English and Hindi only.
 * Validate strictly before any database call.
 */
export const PrivateStorageLocaleSchema = z.enum(PRIVATE_STORAGE_LOCALES);
export type PrivateStorageLocale = z.infer<typeof PrivateStorageLocaleSchema>;

/**
 * Private family mode stays OFF by default until the Supabase migration,
 * RLS verification, and Auth settings are explicitly approved for production.
 */
export function isPrivateFamilyEnabled(): boolean {
  return process.env.NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED === "true";
}

export const AppModeSchema = z.enum(["demo", "private"]);
export type AppMode = z.infer<typeof AppModeSchema>;

export const FamilyMemberRecordSchema = z.object({
  id: z.string().uuid(),
  familyId: z.string().uuid(),
  userId: z.string().uuid(),
  role: z.enum(["owner", "member"]),
  status: z.enum(["active", "removed"]),
  displayName: z.string().min(1).max(60),
  relationship: z.string().min(1).max(40),
  preferredLocale: PrivateStorageLocaleSchema,
  simpleView: z.boolean(),
  avatarKey: ActorIdSchema,
  joinedAt: z.string(),
});
export type FamilyMemberRecord = z.infer<typeof FamilyMemberRecordSchema>;

export const FamilyRecordSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(80),
  createdBy: z.string().uuid(),
  createdAt: z.string(),
});
export type FamilyRecord = z.infer<typeof FamilyRecordSchema>;

export const CreateFamilyInputSchema = z.object({
  familyName: z.string().trim().min(1).max(80),
  displayName: z.string().trim().min(1).max(60),
  relationship: z.string().trim().min(1).max(40).default("Owner"),
  preferredLocale: PrivateStorageLocaleSchema.default("en-IN"),
  simpleView: z.boolean().default(false),
  avatarKey: ActorIdSchema.default("rohan"),
});
export type CreateFamilyInput = z.infer<typeof CreateFamilyInputSchema>;

export const CreateInvitationInputSchema = z.object({
  familyId: z.string().uuid(),
  intendedLabel: z.string().trim().min(1).max(40).optional(),
  expiresInHours: z.number().int().min(1).max(168).default(24),
});
export type CreateInvitationInput = z.infer<typeof CreateInvitationInputSchema>;

export const JoinFamilyInputSchema = z.object({
  token: z.string().trim().min(16).max(128),
  displayName: z.string().trim().min(1).max(60),
  relationship: z.string().trim().min(1).max(40).default("Family"),
  preferredLocale: PrivateStorageLocaleSchema.default("hi-IN"),
  simpleView: z.boolean().default(false),
  avatarKey: ActorIdSchema.default("dadi"),
});
export type JoinFamilyInput = z.infer<typeof JoinFamilyInputSchema>;

export const PrivateVoiceNoteSchema = z.object({
  id: z.string().uuid(),
  familyId: z.string().uuid(),
  senderId: z.string().uuid(),
  recipientId: z.string().uuid(),
  transcript: z.string().min(1).max(2000),
  originalTranscript: z.string().max(2000).nullable().optional(),
  edited: z.boolean(),
  refined: z.boolean(),
  sourceLocale: PrivateStorageLocaleSchema,
  sourceType: z.enum(["live-mic", "typed"]),
  durationSec: z.number().min(0).max(35),
  audioObjectPath: z.string().nullable().optional(),
  audioMimeType: z.string().nullable().optional(),
  parentNoteId: z.string().uuid().nullable().optional(),
  clientRequestId: z.string().min(8).max(100),
  readAt: z.string().nullable().optional(),
  createdAt: z.string(),
});
export type PrivateVoiceNote = z.infer<typeof PrivateVoiceNoteSchema>;

export const SharePrivateNoteMetaSchema = z.object({
  familyId: z.string().uuid(),
  recipientId: z.string().uuid(),
  transcript: z.string().trim().min(1).max(2000),
  originalTranscript: z.string().max(2000).optional(),
  edited: z.boolean().default(false),
  refined: z.boolean().default(false),
  sourceLocale: PrivateStorageLocaleSchema,
  sourceType: z.enum(["live-mic", "typed"]),
  durationSec: z.number().min(0).max(35).default(0),
  parentNoteId: z.string().uuid().optional(),
  clientRequestId: z.string().trim().min(8).max(100),
});
export type SharePrivateNoteMeta = z.infer<typeof SharePrivateNoteMetaSchema>;
