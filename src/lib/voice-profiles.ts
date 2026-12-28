import { z } from "zod";
import type { ActorId, SupportedLocale } from "./contracts";

export const VOICE_PROFILE_VERSION = "v7";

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
  "pihu",
]);
export type VoiceActorId = z.infer<typeof VoiceActorIdSchema>;
export const VoiceFamilySchema = z.enum(["sharma", "chatterjee", "iyer"]);
export type VoiceFamily = z.infer<typeof VoiceFamilySchema>;
type Character = VoiceActorId | "mili" | "ma" | "kavin" | "paati";

// Slots identify members within a household. Never send local/private IDs to TTS.
export function demoVoiceFamily(id: string): VoiceFamily | undefined {
  switch (id) {
    case "sharma-sandbox": return "sharma";
    case "chatterjee-sandbox": return "chatterjee";
    case "iyer-sandbox": return "iyer";
    default: return undefined;
  }
}

function characterFor(slot: VoiceActorId, family?: VoiceFamily): Character {
  if (slot === "pihu" || !family || family === "sharma") return slot;
  if (slot === "rohan") return family === "iyer" ? "kavin" : "mili";
  if (slot === "dadi") return family === "iyer" ? "paati" : "ma";
  return "family-radio";
}

export type DeliveryStyle =
  | "conversational"
  | "reassuring"
  | "gentle"
  | "friendly"
  | "neutral";

export interface VoiceProfile {
  actorId: Character;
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
// Catalogued Bulbul Flash personas. Prefer a regional match where available,
// retaining distinct family identities when the regional cast is limited.
const regional: Partial<Record<SupportedLocale, Partial<Record<Character,string>>>> = {
  "bn-IN": {rohan:"arnab_bn_conversation"},
  "ta-IN": {papa:"vijay_ta_narration",rohan:"senthil_ta_documentary"},
  "te-IN": {rohan:"charan_te_companion",ma:"kavitha_te_conversation",paati:"lavanya_te_narration"},
  "kn-IN": {rohan:"chetan_kn_conversation",mili:"chaitra_kn_conversation",paati:"hamsa_kn_narration"},
  "ml-IN": {rohan:"midhun_ml_companion",mili:"anagha_ml_companion",ma:"nimisha_ml_companion"},
  "mr-IN": {rohan:"nilesh_mr_conversation",mili:"ishita_mr_conversational",ma:"neha_mr_narration",paati:"ritu_mr_narration"},
  "gu-IN": {rohan:"bhavik_gu_conversation",mili:"pooja_gu_conversational"},
  "pa-IN": {rohan:"anand_pa_conversation"},
  "or-IN": {rohan:"niranjan_or_companion",mili:"barsha_or_stories",ma:"rashmita_or_companion",papa:"debasish_or_narration"},
};

export const VERIFIED_BULBUL_SPEAKERS = new Set([
  ...Object.values(regional).flatMap(row => Object.values(row)),
  "shilpa_hi_narration",
  "roopa_bn_conversational",
  "sanchita_en_companion",
  "shalini_hi_companion",
  "shalini_en_companion",
  "shreya_hi_conversational",
  "amelia_en_conversational",
  "gokul_ta_narration",
  "aayan_hi_conversational",
  "deven_en_conversation",
  "meenakshi_ta_narration",
  "suman_hi_companion",
  "amit_hi_conversational",
  "roopa_hi_companion",
  "sophia_en_conversational",
  "simran_hi_conversation",
  "aditya_hi_conversational",
  "shubh_hi_customer",
  "ishita_hi_devotional",
  "kavya_hi_conversational",
  "simran_en_customer",
  "shubh_enhi_ads",
  "dev_en_conversational",
  "shubh_en_narration_gentle",
  "aparna_en_companion",
  "aparna_hi_kyc",
  "roopa_en_conversational",
  "roopa_hi_conversational",
]);

function persona(actorId: Character, languageCode: SupportedLocale, speakerId: string,
  basePace: number, deliveryStyle: DeliveryStyle, fallbackSpeakerId: string): VoiceProfile {
  return {actorId, languageCode, speakerId, basePace, deliveryStyle, fallbackSpeakerId,
    profileVersion: VOICE_PROFILE_VERSION};
}

export const VOICE_PROFILES: Record<
  Character,
  Partial<Record<SupportedLocale, VoiceProfile>>
> = {
  // APNA Saathi v5 uses Aparna KYC for both live languages.
  pihu: {
    "hi-IN": persona("pihu","hi-IN","aparna_hi_kyc",0.96,"gentle","simran_hi_conversation"),
    "en-IN": persona("pihu","en-IN","aparna_hi_kyc",0.96,"friendly","simran_en_customer"),
  },
  mili: {
    "bn-IN": persona("mili","bn-IN","roopa_bn_conversational",1.03,"friendly","shreya_hi_conversational"),
    "hi-IN": persona("mili","hi-IN","shreya_hi_conversational",1.01,"friendly","roopa_bn_conversational"),
    "en-IN": persona("mili","en-IN","amelia_en_conversational",1.01,"friendly","roopa_bn_conversational"),
  },
  ma: {
    "hi-IN": persona("ma","hi-IN","shalini_hi_companion",0.96,"reassuring","shalini_en_companion"),
    "en-IN": persona("ma","en-IN","shalini_en_companion",0.96,"reassuring","shalini_hi_companion"),
  },
  kavin: {
    "ta-IN": persona("kavin","ta-IN","gokul_ta_narration",1.04,"friendly","aayan_hi_conversational"),
    "hi-IN": persona("kavin","hi-IN","aayan_hi_conversational",1.03,"friendly","gokul_ta_narration"),
    "en-IN": persona("kavin","en-IN","deven_en_conversation",1.03,"friendly","gokul_ta_narration"),
  },
  paati: {
    "ta-IN": persona("paati","ta-IN","meenakshi_ta_narration",0.91,"gentle","suman_hi_companion"),
    "hi-IN": persona("paati","hi-IN","shilpa_hi_narration",0.91,"gentle","meenakshi_ta_narration"),
    "en-IN": persona("paati","en-IN","sanchita_en_companion",0.91,"gentle","meenakshi_ta_narration"),
  },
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
      speakerId: "amit_hi_conversational",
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
      speakerId: "suman_hi_companion",
      fallbackSpeakerId: "aparna_en_companion",
      basePace: 0.89,
      deliveryStyle: "gentle",
      profileVersion: VOICE_PROFILE_VERSION,
    },
    "en-IN": {
      actorId: "dadi",
      languageCode: "en-IN",
      speakerId: "aparna_en_companion",
      fallbackSpeakerId: "simran_en_customer",
      basePace: 0.90,
      deliveryStyle: "gentle",
      profileVersion: VOICE_PROFILE_VERSION,
    },
  },
  anjali: {
    "hi-IN": {
      actorId: "anjali",
      languageCode: "hi-IN",
      speakerId: "roopa_hi_conversational",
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
      speakerId: "simran_hi_conversation",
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
  voiceFamily?: VoiceFamily;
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

  const character = characterFor(resolvedActor, options.voiceFamily);
  if (character === "family-radio" && resolvedActor !== character) usedFallbackProfile = true;
  const actorTable = VOICE_PROFILES[character];
  const localSpeaker = regional[options.languageCode]?.[character];
  const exactProfile = actorTable[options.languageCode] ?? (localSpeaker
    ? {...actorTable["hi-IN"]!, speakerId:localSpeaker, languageCode:options.languageCode}
    : undefined);
  // Keep the character on cross-language requests and flag unauditioned pairings.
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

// Lower only Sharma Dadi's synthetic voice by about half a semitone.
// Preserve pitch during compatibility corrections for older servers.
export function narrationPlayback(delivered: unknown, profile: ResolvedVoiceConfig) {
  const rate = narrationRate(delivered, profile.pace);
  if (profile.actorId === "dadi" && rate === 1) {
    return { playbackRate: 0.972, preservesPitch: false };
  }
  return { playbackRate: rate, preservesPitch: true };
}
