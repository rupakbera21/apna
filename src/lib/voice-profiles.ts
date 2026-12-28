import { z } from "zod";
import type { ActorId, SupportedLocale } from "./contracts";

export const VOICE_PROFILE_VERSION = "v3";

export const DeliveryToneSchema = z.enum([
  "everyday",
  "positive",
  "caring",
  "tentative",
  "sensitive",
  "reminder",
]);
export type DeliveryTone = z.infer<typeof DeliveryToneSchema>;

export const VoiceActorIdSchema = z.enum([
  "rohan",
  "dadi",
  "anjali",
  "papa",
  "family-radio",
]);
export type VoiceActorId = z.infer<typeof VoiceActorIdSchema>;

export type DeliveryStyle =
  | "conversational"
  | "reassuring"
  | "gentle"
  | "friendly"
  | "neutral";

export interface VoiceProfile {
  actorId: VoiceActorId;
  languageCode: SupportedLocale;
  speakerId: string;
  fallbackSpeakerId: string;
  basePace: number;
  deliveryStyle: DeliveryStyle;
  profileVersion: string;
}

export interface ResolvedVoiceConfig extends VoiceProfile {
  pace: number;
  deliveryTone: DeliveryTone;
  usedFallbackProfile: boolean;
}

/**
 * Documented Bulbul v4 Flash pace range is 0.5..2.0.
 * APNA keeps family narration comfortably within 0.82..1.06 for clarity.
 */
export const MIN_SAFE_PACE = 0.82;
export const MAX_SAFE_PACE = 1.06;

export const DELIVERY_PACE_ADJUSTMENTS: Record<DeliveryTone, number> = {
  everyday: 0,
  positive: 0.02,
  caring: -0.03,
  tentative: -0.03,
  sensitive: -0.05,
  reminder: -0.02,
};

// English family members have distinct conversational, companion and
// gentle narration profiles. Keep the prior voices available as fallbacks.
export const VERIFIED_BULBUL_SPEAKERS = new Set([
  "aditya_hi_conversational",
  "shubh_hi_customer",
  "ishita_hi_devotional",
  "kavya_hi_conversational",
  "simran_en_customer",
  "shubh_enhi_ads",
  "dev_en_conversational",
  "shubh_en_narration_gentle",
  "aparna_en_companion",
  "roopa_en_conversational",
]);

export const VOICE_PROFILES: Record<
  VoiceActorId,
  Partial<Record<SupportedLocale, VoiceProfile>>
> = {
  rohan: {
    "hi-IN": {
      actorId: "rohan",
      languageCode: "hi-IN",
      speakerId: "aditya_hi_conversational",
      fallbackSpeakerId: "kavya_hi_conversational",
      basePace: 0.98,
      deliveryStyle: "conversational",
      profileVersion: VOICE_PROFILE_VERSION,
    },
    "en-IN": {
      actorId: "rohan",
      languageCode: "en-IN",
      speakerId: "dev_en_conversational",
      fallbackSpeakerId: "shubh_enhi_ads",
      basePace: 0.95,
      deliveryStyle: "conversational",
      profileVersion: VOICE_PROFILE_VERSION,
    },
  },
  papa: {
    "hi-IN": {
      actorId: "papa",
      languageCode: "hi-IN",
      speakerId: "shubh_en_narration_gentle",
      fallbackSpeakerId: "aditya_hi_conversational",
      basePace: 0.93,
      deliveryStyle: "reassuring",
      profileVersion: VOICE_PROFILE_VERSION,
    },
    "en-IN": {
      actorId: "papa",
      languageCode: "en-IN",
      speakerId: "shubh_en_narration_gentle",
      fallbackSpeakerId: "shubh_enhi_ads",
      basePace: 0.91,
      deliveryStyle: "reassuring",
      profileVersion: VOICE_PROFILE_VERSION,
    },
  },
  dadi: {
    "hi-IN": {
      actorId: "dadi",
      languageCode: "hi-IN",
      speakerId: "kavya_hi_conversational",
      fallbackSpeakerId: "aparna_en_companion",
      basePace: 0.96,
      deliveryStyle: "gentle",
      profileVersion: VOICE_PROFILE_VERSION,
    },
    "en-IN": {
      actorId: "dadi",
      languageCode: "en-IN",
      speakerId: "aparna_en_companion",
      fallbackSpeakerId: "simran_en_customer",
      basePace: 0.95,
      deliveryStyle: "gentle",
      profileVersion: VOICE_PROFILE_VERSION,
    },
  },
  anjali: {
    "hi-IN": {
      actorId: "anjali",
      languageCode: "hi-IN",
      speakerId: "roopa_en_conversational",
      fallbackSpeakerId: "ishita_hi_devotional",
      basePace: 0.97,
      deliveryStyle: "friendly",
      profileVersion: VOICE_PROFILE_VERSION,
    },
    "en-IN": {
      actorId: "anjali",
      languageCode: "en-IN",
      speakerId: "roopa_en_conversational",
      fallbackSpeakerId: "simran_en_customer",
      basePace: 0.97,
      deliveryStyle: "friendly",
      profileVersion: VOICE_PROFILE_VERSION,
    },
  },
  "family-radio": {
    "hi-IN": {
      actorId: "family-radio",
      languageCode: "hi-IN",
      speakerId: "kavya_hi_conversational",
      fallbackSpeakerId: "ishita_hi_devotional",
      basePace: 0.94,
      deliveryStyle: "neutral",
      profileVersion: VOICE_PROFILE_VERSION,
    },
    "en-IN": {
      actorId: "family-radio",
      languageCode: "en-IN",
      speakerId: "simran_en_customer",
      fallbackSpeakerId: "shubh_enhi_ads",
      basePace: 0.95,
      deliveryStyle: "neutral",
      profileVersion: VOICE_PROFILE_VERSION,
    },
  },
};

export function clampPace(pace: number): number {
  const rounded = Math.round(pace * 100) / 100;
  return Math.max(MIN_SAFE_PACE, Math.min(MAX_SAFE_PACE, rounded));
}

export function resolveVoiceProfile(options: {
  actorId?: ActorId | "family-radio" | string | null;
  languageCode: SupportedLocale;
  deliveryTone?: DeliveryTone | null;
  isMixedSource?: boolean;
}): ResolvedVoiceConfig {
  const safeTone: DeliveryTone = options.deliveryTone
    ? DeliveryToneSchema.catch("everyday").parse(options.deliveryTone)
    : "everyday";

  let resolvedActor: VoiceActorId = "family-radio";
  let usedFallbackProfile = false;

  if (options.isMixedSource) {
    resolvedActor = "family-radio";
    usedFallbackProfile = true;
  } else if (options.actorId) {
    const parsed = VoiceActorIdSchema.safeParse(options.actorId);
    if (parsed.success) {
      resolvedActor = parsed.data;
    } else {
      resolvedActor = "family-radio";
      usedFallbackProfile = true;
    }
  } else {
    resolvedActor = "family-radio";
    usedFallbackProfile = true;
  }

  const actorTable = VOICE_PROFILES[resolvedActor];
  const exactProfile = actorTable[options.languageCode];
  // Bulbul v4 Flash verified speakers support cross-lingual synthesis across all 11 locales.
  // For the 9 newly widened Indian locales, reuse the matching actor's Hindi profile explicitly
  // marked as `usedFallbackProfile: true` until native persona voices are auditioned live.
  const baseProfile =
    exactProfile ??
    actorTable["hi-IN"] ??
    VOICE_PROFILES["family-radio"]["hi-IN"]!;
  const profile: VoiceProfile = exactProfile
    ? exactProfile
    : {
        ...baseProfile,
        languageCode: options.languageCode,
      };
  const speakerId = VERIFIED_BULBUL_SPEAKERS.has(profile.speakerId)
    ? profile.speakerId
    : profile.fallbackSpeakerId;
  const pace = clampPace(
    profile.basePace + DELIVERY_PACE_ADJUSTMENTS[safeTone]
  );

  return {
    ...profile,
    speakerId,
    pace,
    deliveryTone: safeTone,
    usedFallbackProfile:
      usedFallbackProfile || !exactProfile || speakerId !== profile.speakerId,
  };
}

// Guest builds may reach the previous voice service before a server rollout.
// Match its reported pace to this profile without changing the speaker or pitch.
export function narrationRate(
  delivered: unknown,
  target: number,
): number {
  if (typeof delivered !== "number" || !Number.isFinite(delivered) ||
      delivered < MIN_SAFE_PACE || delivered > MAX_SAFE_PACE) return 1;
  return Math.min(1.1, Math.max(0.92, target / delivered));
}
