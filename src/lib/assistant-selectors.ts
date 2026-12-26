import type { ActorId, SupportedLocale } from "./contracts";
import {
  OFFER_PROBABILITY_THRESHOLD,
  SENSITIVITY_SUPPRESS_THRESHOLD,
  type CallReminder,
  type FollowUpApiResponse,
  type PrismIntent,
  type PrismNextStep,
  type PrismNormalizedDecision,
} from "./assistant-contracts";

/**
 * Checks whether a source text explicitly expresses a negation or cancellation
 * that must never become a confirmed promise.
 */
export function hasNegationOrCancellation(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    /\b(won't|will not|can't|cannot|not able to|cancel|cancelled|canceled|maybe not)\b/i.test(lower) ||
    /नहीं कर पाऊँ|नहीं करूँग|नहीं आ पाऊँ|रद्द/.test(text)
  );
}

/**
 * Checks whether a source text expresses tentative / conditional plans.
 */
export function hasTentativeLanguage(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    /\b(might|maybe|not confirmed|isn't confirmed|unconfirmed|if my|depends|unsure|possibly)\b/i.test(lower) ||
    /शायद|पक्का नहीं|तय नहीं|देखते हैं|अगर/.test(text)
  );
}

/**
 * Applies hard APNA safety and honesty overrides on top of a Prism decision:
 * - Sensitivity >= 0.30 suppresses proactive help.
 * - Negation / cancellation overrides promise -> changed / skip.
 * - Tentative text overrides promise -> check (never offer a promise reminder).
 * - Offer requires first-person speaker AND strong winning probabilities.
 */
export function applyPrismPolicyOverrides(
  decision: PrismNormalizedDecision,
  text: string,
  speakerRole: "self" | "other"
): {
  intent: PrismIntent;
  nextStep: PrismNextStep;
  proposeReminder: boolean;
  suppressed: boolean;
} {
  if (decision.sensitiveProbability >= SENSITIVITY_SUPPRESS_THRESHOLD || decision.suppressedForSensitivity) {
    return {
      intent: decision.intent,
      nextStep: "skip",
      proposeReminder: false,
      suppressed: true,
    };
  }

  if (hasNegationOrCancellation(text)) {
    return {
      intent: "changed",
      nextStep: "skip",
      proposeReminder: false,
      suppressed: false,
    };
  }

  if (hasTentativeLanguage(text) && decision.intent === "promise") {
    return {
      intent: "tentative",
      nextStep: "check",
      proposeReminder: false,
      suppressed: false,
    };
  }

  const canOfferPromise =
    speakerRole === "self" &&
    decision.intent === "promise" &&
    decision.nextStep === "offer" &&
    decision.intentProbability >= OFFER_PROBABILITY_THRESHOLD &&
    decision.nextStepProbability >= OFFER_PROBABILITY_THRESHOLD;

  if (decision.nextStep === "offer" && !canOfferPromise) {
    return {
      intent: decision.intent,
      nextStep: speakerRole === "other" ? "check" : "skip",
      proposeReminder: false,
      suppressed: false,
    };
  }

  return {
    intent: decision.intent,
    nextStep: decision.nextStep,
    proposeReminder: canOfferPromise,
    suppressed: false,
  };
}

/**
 * Deterministic cautious local fallback when Sarvam Prism is offline or
 * unconfigured. Never fabricates details or calls a provider.
 */
export function buildLocalFollowUpFallback(options: {
  text: string;
  speakerRole: "self" | "other";
  speakerLabel: string;
  locale: SupportedLocale;
  sourceKind: "note" | "memory";
}): FollowUpApiResponse {
  const { text, speakerRole, speakerLabel, locale, sourceKind } = options;
  const hi = locale === "hi-IN";
  const excerpt = text.trim().slice(0, 120);

  if (hasNegationOrCancellation(text)) {
    return {
      decision: {
        intent: "changed",
        intentConfidence: 0.7,
        intentProbability: 0.7,
        nextStep: "skip",
        nextStepConfidence: 0.7,
        nextStepProbability: 0.7,
        sensitiveProbability: 0,
        suppressedForSensitivity: false,
        modelId: "local-fallback",
      },
      question: null,
      evidenceQuote: excerpt || null,
      timePhrase: null,
      proposeReminder: false,
      origin: "local-fallback",
      modelsUsed: [],
    };
  }

  if (hasTentativeLanguage(text)) {
    return {
      decision: {
        intent: "tentative",
        intentConfidence: 0.7,
        intentProbability: 0.7,
        nextStep: "check",
        nextStepConfidence: 0.7,
        nextStepProbability: 0.7,
        sensitiveProbability: 0,
        suppressedForSensitivity: false,
        modelId: "local-fallback",
      },
      question:
        speakerRole === "other"
          ? hi
            ? `${speakerLabel}, क्या प्लान पक्का हो गया?`
            : `${speakerLabel}, have your plans been confirmed yet?`
          : null,
      evidenceQuote: excerpt || null,
      timePhrase: null,
      proposeReminder: false,
      origin: "local-fallback",
      modelsUsed: [],
    };
  }

  const isExplicitPromise =
    speakerRole === "self" &&
    (/\b(i will call|i'll call|will call|call you tomorrow)\b/i.test(text) ||
      /फ़ोन करूँगा|फ़ोन करूँगी|कॉल करूँगा|कॉल करूँगी/.test(text));

  if (isExplicitPromise) {
    return {
      decision: {
        intent: "promise",
        intentConfidence: 0.75,
        intentProbability: 0.75,
        nextStep: "offer",
        nextStepConfidence: 0.75,
        nextStepProbability: 0.75,
        sensitiveProbability: 0,
        suppressedForSensitivity: false,
        modelId: "local-fallback",
      },
      question: hi
        ? `${speakerLabel} से बात करने की याद जोड़ें?`
        : `Add a reminder to call ${speakerLabel}?`,
      evidenceQuote: excerpt || null,
      timePhrase: null,
      proposeReminder: true,
      origin: "local-fallback",
      modelsUsed: [],
    };
  }

  return {
    decision: {
      intent: sourceKind === "memory" ? "memory" : "event",
      intentConfidence: 0.5,
      intentProbability: 0.5,
      nextStep: "ask",
      nextStepConfidence: 0.5,
      nextStepProbability: 0.5,
      sensitiveProbability: 0,
      suppressedForSensitivity: false,
      modelId: "local-fallback",
    },
    question:
      speakerRole === "other"
        ? hi
          ? `${speakerLabel}, इसके बारे में और बताइए?`
          : `${speakerLabel}, could you tell me more about this?`
        : null,
    evidenceQuote: excerpt || null,
    timePhrase: null,
    proposeReminder: false,
    origin: "local-fallback",
    modelsUsed: [],
  };
}

/**
 * Filters reminders strictly to the current viewer and ranks active items:
 * overdue first, then next upcoming due, then snoozed.
 */
export function selectViewerReminders(
  reminders: readonly CallReminder[],
  viewerId: ActorId,
  now: Date = new Date()
): {
  active: CallReminder[];
  completed: CallReminder[];
  overdueCount: number;
} {
  const owned = reminders.filter((r) => r.ownerId === viewerId && r.state !== "dismissed");
  const active = owned
    .filter((r) => r.state === "confirmed" || r.state === "snoozed")
    .sort((a, b) => new Date(a.dueAtIso).getTime() - new Date(b.dueAtIso).getTime());
  const completed = owned
    .filter((r) => r.state === "completed")
    .sort((a, b) => (b.completedAtIso ?? "").localeCompare(a.completedAtIso ?? ""));
  const nowMs = now.getTime();
  const overdueCount = active.filter((r) => new Date(r.dueAtIso).getTime() <= nowMs).length;
  return { active, completed, overdueCount };
}
