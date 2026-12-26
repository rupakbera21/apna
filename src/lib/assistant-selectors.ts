import type { ActorId, FamilyMember, SupportedLocale } from "./contracts";
import { parseRelativeTimeInIst } from "./assistant-time";
import {
  OFFER_PROBABILITY_THRESHOLD,
  SENSITIVITY_SUPPRESS_THRESHOLD,
  type ActiveCallsHandoff,
  type CallReminder,
  type FollowUpApiResponse,
  type PrismIntent,
  type PrismNextStep,
  type PrismNormalizedDecision,
  type SourceKind,
} from "./assistant-contracts";

/**
 * Checks whether a source text explicitly quotes someone else's plan
 * (so we never turn a quoted third-party statement into a self promise).
 */
export function hasQuotedThirdPartyPlan(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    /\b(he|she|they)\s+said\b/i.test(lower) ||
    /\bsaid\s+["“'].+["”']/i.test(text) ||
    /कहा कि|बोला कि|बोली कि/.test(text)
  );
}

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
 * Checks whether a source text explicitly contains a conditional clause
 * (e.g. "if I can", "if possible") that prevents turning it into a firm promise.
 */
export function hasConditionalClause(text: string): boolean {
  const lower = text.replace(/[\u2018\u2019]/g, "'").toLowerCase();
  return (
    /\b(if i can|if possible|if time permits|if i get time|if i'm free|if im free|unless)\b/i.test(lower) ||
    /\bif\s+(?:the|my|it|we|they|he|she|things|traffic|flight|train|bus|meeting|weather)\b/i.test(lower) ||
    /अगर हो सके|यदि संभव हो|अगर समय मिला|अगर फुर्सत मिली|जब तक/.test(text)
  );
}

/**
 * Checks whether the current speaker explicitly committed THEMSELVES to calling.
 * Rejects generic "will call", third-party promises ("Papa will call"), and quotes.
 */
export function hasExplicitFirstPersonCallCommitment(text: string): boolean {
  if (hasQuotedThirdPartyPlan(text) || hasNegationOrCancellation(text) || hasConditionalClause(text)) {
    return false;
  }
  const lower = text.replace(/[\u2018\u2019]/g, "'").toLowerCase();
  // Exclude explicit third-person subjects immediately before "will call"
  if (/\b(?:he|she|they|papa|mummy|dadi|dada|anjali|rohan|someone|we)\s+(?:will|'ll)\s+call\b/i.test(lower)) {
    return false;
  }
  return (
    /\b(?:i\s+will|i'll|i\s+am\s+going\s+to|i\s+promise\s+to)\s+(?:definitely\s+)?call\b/i.test(lower) ||
    /मैं.*(?:फ़ोन|फोन|कॉल)\s*(?:करूँगा|करूँगी|करूंगा|करूंगी)/.test(text)
  );
}

/**
 * Checks whether a source text expresses tentative / conditional plans.
 */
export function hasTentativeLanguage(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    /\b(might|maybe|not confirmed|isn't confirmed|unconfirmed|if my|depends|unsure|possibly)\b/i.test(lower) ||
    hasConditionalClause(text) ||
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

  if (hasQuotedThirdPartyPlan(text)) {
    return {
      intent: "event",
      nextStep: "ask",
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
    decision.nextStepProbability >= OFFER_PROBABILITY_THRESHOLD &&
    hasExplicitFirstPersonCallCommitment(text);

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
  listenerLabel?: string;
  locale: SupportedLocale;
  sourceKind: "note" | "memory";
  sourceCreatedAt?: string;
  now?: Date;
}): FollowUpApiResponse {
  const { text, speakerRole, speakerLabel, listenerLabel, locale, sourceKind, sourceCreatedAt, now } = options;
  const hi = locale === "hi-IN";
  const excerpt = text.trim().slice(0, 120);
  const contactLabel = speakerRole === "self" ? (listenerLabel || speakerLabel) : speakerLabel;
  const parsedTime = sourceCreatedAt
    ? parseRelativeTimeInIst(text, sourceCreatedAt, now)
    : { dueAtIso: null, rawPhrase: null, needsClarification: true, reason: "Missing source timestamp." };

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
      dueAtIso: null,
      needsClarification: false,
      proposeReminder: false,
      origin: "local-fallback",
      modelsUsed: [],
    };
  }

  if (hasQuotedThirdPartyPlan(text)) {
    return {
      decision: {
        intent: "event",
        intentConfidence: 0.65,
        intentProbability: 0.65,
        nextStep: "ask",
        nextStepConfidence: 0.65,
        nextStepProbability: 0.65,
        sensitiveProbability: 0,
        suppressedForSensitivity: false,
        modelId: "local-fallback",
      },
      question: hi
        ? `${contactLabel}, इस बात का क्या अपडेट है?`
        : `${contactLabel}, any update on this?`,
      evidenceQuote: excerpt || null,
      timePhrase: null,
      dueAtIso: null,
      needsClarification: true,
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
            ? `${contactLabel}, क्या प्लान पक्का हो गया?`
            : `${contactLabel}, have your plans been confirmed yet?`
          : null,
      evidenceQuote: excerpt || null,
      timePhrase: null,
      dueAtIso: null,
      needsClarification: false,
      proposeReminder: false,
      origin: "local-fallback",
      modelsUsed: [],
    };
  }

  const isExplicitPromise =
    speakerRole === "self" && hasExplicitFirstPersonCallCommitment(text);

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
        ? `${contactLabel} से बात करने की याद जोड़ें?`
        : `Add a reminder to call ${contactLabel}?`,
      evidenceQuote: excerpt || null,
      timePhrase: parsedTime.rawPhrase,
      dueAtIso: parsedTime.dueAtIso,
      needsClarification: parsedTime.needsClarification,
      timeReason: parsedTime.reason,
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
          ? `${contactLabel}, इसके बारे में और बताइए?`
          : `${contactLabel}, could you tell me more about this?`
        : null,
    evidenceQuote: excerpt || null,
    timePhrase: null,
    dueAtIso: null,
    needsClarification: true,
    proposeReminder: false,
    origin: "local-fallback",
    modelsUsed: [],
  };
}

export interface ResolvedCallsSource {
  sourceKind: SourceKind;
  sourceId: string;
  sourceRevision: string;
  sourceTitle: string;
  sourceCreatedAt: string;
  approvedText: string;
  speakerRole: "self" | "other";
  speakerLabel: string;
  listenerLabel: string;
  contactId: ActorId;
  contactMember: FamilyMember;
  /** Unique scope key that changes whenever viewer, source, or revision changes. */
  scopeKey: string;
}

/**
 * Resolves the single authoritative source for Calls / Adhuri baat strictly
 * from current visible data. Never returns a self-reminder, never mixes a
 * memory with latestNote.createdAt, and never prefers raw/unreviewed text.
 */
export function resolveActiveCallsSource(options: {
  viewerId: ActorId;
  viewerName: string;
  members: Record<ActorId, FamilyMember>;
  handoff: ActiveCallsHandoff | null;
  memory: {
    id: string;
    title: string;
    approvedText: string;
    createdAt: string;
    storytellerId: ActorId;
    recipientId?: string | null;
  } | null;
  latestNote: {
    id: string;
    authorId: ActorId;
    authorName: string;
    recipientId?: ActorId | null;
    transcript: string;
    createdAt: string;
  } | null;
  locale: SupportedLocale;
}): ResolvedCallsSource | null {
  const { viewerId, viewerName, members, handoff, memory, latestNote, locale } = options;
  const hi = locale === "hi-IN";
  const labelFor = (id: ActorId, fallback?: string) => {
    const m = members[id];
    if (!m) return fallback ?? "";
    return hi ? m.hindiName : m.name;
  };

  // 1. Validated memory handoff (must still exist in visible memories!)
  if (handoff?.sourceKind === "memory" && memory && memory.id === handoff.sourceId) {
    const approvedText = memory.approvedText.trim();
    if (!approvedText) return null;
    const isSelf = memory.storytellerId === viewerId;
    const rawContactId: ActorId | null = isSelf
      ? ((handoff.contactId && handoff.contactId !== viewerId ? handoff.contactId : null) ??
          (memory.recipientId && memory.recipientId !== viewerId && memory.recipientId in members
            ? (memory.recipientId as ActorId)
            : null))
      : memory.storytellerId;
    if (!rawContactId || rawContactId === viewerId || !(rawContactId in members)) return null;
    const contactMember = members[rawContactId];
    return {
      sourceKind: "memory",
      sourceId: memory.id,
      sourceRevision: approvedText,
      sourceTitle: hi ? `${memory.title} से` : `From ${memory.title}`,
      sourceCreatedAt: memory.createdAt,
      approvedText,
      speakerRole: isSelf ? "self" : "other",
      speakerLabel: isSelf ? viewerName : labelFor(memory.storytellerId),
      listenerLabel: isSelf ? labelFor(rawContactId) : viewerName,
      contactId: rawContactId,
      contactMember,
      scopeKey: `${viewerId}|memory|${memory.id}|${approvedText}|${rawContactId}`,
    };
  }

  // 2. Latest authorized note (must never route to self!)
  if (latestNote && latestNote.transcript.trim()) {
    const isSelf = latestNote.authorId === viewerId;
    const contactId: ActorId | null = isSelf
      ? (latestNote.recipientId && latestNote.recipientId !== viewerId && latestNote.recipientId in members
          ? latestNote.recipientId
          : null)
      : latestNote.authorId;
    if (!contactId || contactId === viewerId || !(contactId in members)) return null;
    const contactMember = members[contactId];
    const approvedText = latestNote.transcript.trim();
    return {
      sourceKind: "note",
      sourceId: latestNote.id,
      sourceRevision: approvedText,
      sourceTitle: hi
        ? `${labelFor(latestNote.authorId, latestNote.authorName)} के संदेश से`
        : `From ${labelFor(latestNote.authorId, latestNote.authorName)}’s update`,
      sourceCreatedAt: latestNote.createdAt,
      approvedText,
      speakerRole: isSelf ? "self" : "other",
      speakerLabel: isSelf ? viewerName : labelFor(latestNote.authorId, latestNote.authorName),
      listenerLabel: isSelf ? labelFor(contactId) : viewerName,
      contactId,
      contactMember,
      scopeKey: `${viewerId}|note|${latestNote.id}|${approvedText}|${contactId}`,
    };
  }

  return null;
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
