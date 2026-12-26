import type { ActorId, FamilyMember, SupportedLocale } from "./contracts";
import { parseRelativeTimeInIst } from "./assistant-time";
import { hasConditionalClause, hasNegationOrCancellation, hasTentativeLanguage } from "./assistant-selectors";

export type VoiceActionKind =
  | "OPEN_MEMORIES"
  | "PLAY_UPDATE"
  | "OPEN_CONVERSATION"
  | "DRAFT_REMINDER"
  | "GO_HOME"
  | "GO_BACK"
  | "CANCEL_ACTION"
  | "STOP"
  | "CLARIFY"
  | "NONE";

export interface VoiceActionProposal {
  kind: VoiceActionKind;
  /** Non-self contact resolved from utterance, if unambiguous. */
  contactId?: ActorId;
  contactName?: string;
  /** Utterance-time IST timestamp proposal for DRAFT_REMINDER (only when unambiguous & future). */
  dueAtIso?: string | null;
  needsTimeClarification?: boolean;
  rawTimePhrase?: string | null;
  /** Candidate contact IDs when the utterance matched multiple people or lacked a person. */
  ambiguousContactIds?: ActorId[];
  /** Human-readable localized explanation or clarifying prompt. */
  message: string;
}

const CONTACT_ALIASES: Array<{ id: ActorId; patterns: RegExp[] }> = [
  { id: "rohan", patterns: [/\brohan\b/i, /रोहन/] },
  { id: "dadi", patterns: [/\bdadi\b/i, /\bgrandma\b/i, /\bgrandmother\b/i, /दादी/] },
  { id: "anjali", patterns: [/\banjali\b/i, /अंजलि/] },
  { id: "papa", patterns: [/\bpapa\b/i, /\bdad\b/i, /\bfather\b/i, /पापा/] },
];

function matchContacts(text: string, viewerId: ActorId): ActorId[] {
  const hits: ActorId[] = [];
  for (const entry of CONTACT_ALIASES) {
    if (entry.id === viewerId) continue;
    if (entry.patterns.some((re) => re.test(text))) {
      hits.push(entry.id);
    }
  }
  return hits;
}

/**
 * Pure, deterministic resolver turning an untrusted user utterance into one
 * bounded, reviewable APNA action proposal.
 * - Never triggers on empty text, bare "yes"/"हाँ", bot speech, or negation.
 * - Uses utterance-time clock in Asia/Kolkata for reminder drafts.
 */
export function resolveVoiceIntent(options: {
  utterance: string;
  viewerId: ActorId;
  members: Record<ActorId, FamilyMember>;
  locale: SupportedLocale;
  now?: Date;
}): VoiceActionProposal {
  const { utterance, viewerId, members, locale, now = new Date() } = options;
  const hi = locale === "hi-IN";
  const raw = utterance.trim();
  const lower = raw.replace(/[\u2018\u2019]/g, "'").toLowerCase();

  if (!raw) {
    return {
      kind: "NONE",
      message: hi ? "कुछ सुनाई नहीं दिया।" : "No clear request heard.",
    };
  }

  // Stop / cancel always wins over every other command
  if (/^(?:stop|stop listening|cancel|never mind|रुको|बस|बंद करो|रद्द करो|छोड़ो)[.!।?]*$/i.test(lower)) {
    return {
      kind: "STOP",
      message: hi ? "ठीक है, रुक गए।" : "Okay, stopped.",
    };
  }

  // Bare confirmation never triggers an action
  if (/^(?:yes|yeah|yep|ok|okay|sure|haan|han|हाँ|हां|जी|ठीक है)[.!।?]*$/i.test(lower)) {
    return {
      kind: "CLARIFY",
      message: hi
        ? "कृपया बताइए क्या खोलना है — यादें, ख़बर, अधूरी बात, या रिमाइंडर।"
        : "Please say which action you want — memories, update, conversation, or reminder.",
    };
  }

  // Reject explicit negations WITHOUT killing the voice session
  if (
    hasNegationOrCancellation(raw) ||
    /\b(don't|do not|dont)\s+(remind|open|play|call)\b/i.test(lower) ||
    /(?:मत|नहीं)\s*(?:खोलो|सुनाओ|याद दिला|बनाओ)/.test(raw)
  ) {
    return {
      kind: "CANCEL_ACTION",
      message: hi ? "ठीक है, कुछ नहीं किया गया।" : "Okay, no action taken.",
    };
  }

  const wantsMemories =
    /\b(open|show|view)\b.*\b(memories|yaadein|archive|stories|recipes)\b/i.test(lower) ||
    /\byaadein\s+khol/i.test(lower) ||
    /(?:मेरी\s*)?यादें\s*(?:खोल|दिखा)/.test(raw);

  const wantsPlayUpdate =
    /\b(play|listen|hear)\b.*\b(update|note|voice|radio|news|message)\b/i.test(lower) ||
    /(?:ख़बर|खबर|संदेश|अपडेट|आवाज़)\s*(?:सुना|चला|बजा)/.test(raw);

  const wantsConversation =
    /\b(who should i|call today|talk to today|what should i ask|open calls|adhuri baat)\b/i.test(lower) ||
    /आज\s*किससे\s*बात|अधूरी\s*बात|किसको\s*फ़ोन|क्या\s*पूछूँ/.test(raw);

  const wantsReminder =
    /\b(remind me|set a reminder|reminder to call)\b/i.test(lower) ||
    /याद\s*दिला/.test(raw);

  const wantsGoHome =
    /\b(go home|open home|ghar chalo|ghar jao)\b/i.test(lower) ||
    /घर\s*(?:चलो|जाओ|खोलो|ले चलो)/.test(raw);

  const wantsGoBack =
    /\b(go back|back|peeche|wapas chalo|vapas chalo)\b/i.test(lower) ||
    /(?:वापस|पीछे)\s*(?:चलो|जाओ)?/.test(raw);

  const matchedIntents = [
    wantsMemories,
    wantsPlayUpdate,
    wantsConversation,
    wantsReminder,
    wantsGoHome,
    wantsGoBack,
  ].filter(Boolean).length;
  if (matchedIntents > 1) {
    return {
      kind: "CLARIFY",
      message: hi
        ? "एक समय में एक काम बताइए — यादें खोलें, ख़बर सुनें, या रिमाइंडर बनाएँ।"
        : "Please pick one action at a time — open memories, play an update, or draft a reminder.",
    };
  }

  if (wantsGoHome) {
    return {
      kind: "GO_HOME",
      message: hi ? "घर पर जा रहे हैं।" : "Going home.",
    };
  }

  if (wantsGoBack) {
    return {
      kind: "GO_BACK",
      message: hi ? "वापस जा रहे हैं।" : "Going back.",
    };
  }

  if (wantsMemories) {
    return {
      kind: "OPEN_MEMORIES",
      message: hi ? "आपकी यादें खोलने के लिए तैयार।" : "Ready to open your Yaadein archive.",
    };
  }

  if (wantsPlayUpdate) {
    const contacts = matchContacts(raw, viewerId);
    if (contacts.length === 1) {
      const m = members[contacts[0]];
      const name = hi ? m.hindiName : m.name;
      return {
        kind: "PLAY_UPDATE",
        contactId: m.id,
        contactName: name,
        message: hi
          ? `${name} की ताज़ा ख़बर सुनने के लिए तैयार।`
          : `Ready to play ${name}’s latest update.`,
      };
    }
    return {
      kind: "CLARIFY",
      ambiguousContactIds: contacts.length > 1 ? contacts : (Object.keys(members) as ActorId[]).filter((id) => id !== viewerId),
      message: hi
        ? "आप किसकी ख़बर सुनना चाहते हैं?"
        : "Whose update would you like to hear?",
    };
  }

  if (wantsConversation) {
    return {
      kind: "OPEN_CONVERSATION",
      message: hi
        ? "आज की अधूरी बात देखने के लिए तैयार।"
        : "Ready to open today’s Adhuri baat question.",
    };
  }

  if (wantsReminder) {
    if (hasTentativeLanguage(raw) || hasConditionalClause(raw)) {
      return {
        kind: "CLARIFY",
        message: hi
          ? "यह पक्का नहीं लग रहा। चाहें तो बटन से खुद रिमाइंडर चुनें।"
          : "This sounds tentative. You can still set a reminder manually if you like.",
      };
    }
    const contacts = matchContacts(raw, viewerId);
    const parsedTime = parseRelativeTimeInIst(raw, now.toISOString(), now);
    const contact = contacts.length === 1 ? members[contacts[0]] : null;
    const contactName = contact ? (hi ? contact.hindiName : contact.name) : undefined;

    return {
      kind: "DRAFT_REMINDER",
      contactId: contact?.id,
      contactName,
      dueAtIso: parsedTime.dueAtIso,
      needsTimeClarification: parsedTime.needsClarification,
      rawTimePhrase: parsedTime.rawPhrase,
      ambiguousContactIds: contacts.length === 1 ? undefined : (Object.keys(members) as ActorId[]).filter((id) => id !== viewerId),
      message: contactName
        ? hi
          ? `${contactName} के लिए रिमाइंडर ड्राफ़्ट तैयार — पुष्टि से पहले समय जाँचें।`
          : `Draft reminder for ${contactName} — review time before confirming.`
        : hi
          ? "कृपया चुनें कि किसे फ़ोन करने का रिमाइंडर बनाना है।"
          : "Please choose who this reminder is for.",
    };
  }

  return {
    kind: "NONE",
    message: hi
      ? "माफ़ कीजिए, समझ नहीं आया। कहें: “मेरी यादें खोलो” या नीचे बटन चुनें।"
      : "Sorry, I didn't catch a supported action. Try “Open my memories” or use the buttons below.",
  };
}
