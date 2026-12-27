import type { SaathiLocale } from "@/lib/voice-saathi-constants";
import type { ActorId, FamilyMember } from "./contracts";
import { buildScopedAliases, matchContacts, type VoiceActionProposal } from "./voice-intent";

export interface VoiceNavScope {
  members: Record<ActorId, FamilyMember>;
  allowedMemberIds?: readonly ActorId[];
  memberAliases?: Partial<Record<ActorId, readonly string[]>>;
}

// The model may select one label. It never supplies a selector, URL, message,
// member ID or free-form callback. All dispatch goes through the app's guards.
export const NAV_LABELS = [
  "GO_HOME", "GO_BACK", "OPEN_FAMILY", "OPEN_RADIO", "OPEN_MEMORIES",
  "OPEN_CONVERSATION", "OPEN_CONTACT", "OPEN_MESSAGE", "NEXT_TAB", "PREV_TAB",
  "SCROLL_UP", "SCROLL_DOWN", "SCROLL_TOP", "SCROLL_BOTTOM",
  "NEW_PHOTO", "NEW_DOCUMENT", "NEW_STORY", "RECORD_DRAFT", "REPLY_DRAFT",
  "RESUME_AUDIO", "REPLAY_AUDIO", "PLAY_CURRENT", "PLAY_UPDATE", "TEXT_LARGER", "TEXT_NORMAL", "PAUSE_AUDIO",
  "CALL_PREVIEW", "TAKE_TO_CALLS", "FIRST_MEMORY", "SECOND_MEMORY", "THIRD_MEMORY", "END_SESSION", "CLARIFY",
] as const;
export type NavLabel = typeof NAV_LABELS[number];

export function canAskForNavigation(text: string): boolean {
  // No obvious credentials, long numbers, or requests to mutate data.
  return text.length <= 240 && !/\b(?:otp|pin|password|passcode|secret|send|delete|erase|forward|pay|transfer|share|dial|save|cancel|switch user|sign out|log out|never|don['’]?t|not|mat|nahin?|if|unless)\b|पासवर्ड|ओटीपी|भेज|हटाओ|मिटा|मत\s|नहीं|अगर|यदि|(?:[\d०-९][ .-]?){5}/iu.test(text);
}

export function singleContact(
  text: string,
  viewer: ActorId,
  scope?: VoiceNavScope
): ActorId | undefined {
  const scoped = scope
    ? buildScopedAliases(scope.members, scope.allowedMemberIds, scope.memberAliases)
    : undefined;
  const ids = matchContacts(text, viewer, scoped);
  return ids.length === 1 ? ids[0] : undefined;
}

export function asNavigation(
  value: unknown,
  text: string,
  viewer: ActorId,
  recent: ActorId | undefined,
  scope?: VoiceNavScope
): VoiceActionProposal | null {
  if (typeof value !== "string" || !NAV_LABELS.includes(value as NavLabel) || !canAskForNavigation(text)) return null;
  const action = value as NavLabel;
  const message = "";
  const scoped = scope
    ? buildScopedAliases(scope.members, scope.allowedMemberIds, scope.memberAliases)
    : undefined;
  switch (action) {
    case "CLARIFY": return null;
    case "END_SESSION": return { kind: "STOP", message };
    case "FIRST_MEMORY": case "SECOND_MEMORY": case "THIRD_MEMORY":
      return { kind: "OPEN_MEMORY", memoryIndex: ["FIRST_MEMORY", "SECOND_MEMORY", "THIRD_MEMORY"].indexOf(action), message };
    case "SCROLL_UP": case "SCROLL_DOWN": case "SCROLL_TOP": case "SCROLL_BOTTOM":
      return { kind: "SCROLL", scroll: action.slice(7).toLowerCase() as VoiceActionProposal["scroll"], message };
    case "PLAY_UPDATE": case "PLAY_CURRENT": case "REPLAY_AUDIO": case "RESUME_AUDIO": {
      if (!/\b(?:play|hear|listen|read|replay|resume|sunao|suna|sunna|chalao|bajao)\b|सुन|पढ़|बजा|चलाओ/iu.test(text)) return null;
      const ids = matchContacts(text, viewer, scoped);
      if (action === "PLAY_UPDATE") return ids.length === 1 ? { kind: action, contactId: ids[0], message } : null;
      return ids.length ? null : { kind: action, message };
    }
    case "CALL_PREVIEW": {
      const contactId = singleContact(text, viewer, scope);
      if (!contactId || !/call|phone|फ़?ोन|कॉल/i.test(text)) return null;
      return { kind: action, contactId, message };
    }
    case "OPEN_CONTACT": case "OPEN_MESSAGE": {
      const ids = matchContacts(text, viewer, scoped);
      const followUp = /^(?:the |their |her |his |unka |uska |उनका |उसका )?(?:profile|card|message|sandesh|sandes|मैसेज|संदेश|प्रोफ़ाइल|परिचय)(?: please| dikhao| दिखाओ)?[.!?।]*$/i.test(text.trim());
      const allowedRecent = recent && (!scope?.allowedMemberIds || scope.allowedMemberIds.includes(recent))
        ? recent
        : undefined;
      const contactId = ids.length === 1 ? ids[0] : !ids.length && followUp ? allowedRecent : undefined;
      if (!contactId || contactId === viewer) return null;
      if (action === "OPEN_MESSAGE" && !/message|sandesh|sandes|मैसेज|मेसेज|संदेश|note|ख़?बर|update|अपडेट/i.test(text)) return null;
      return { kind: action, contactId, message };
    }
    default: return { kind: action, message };
  }
}

export async function inferNavigation(input: {
  text: string; locale: SaathiLocale; screen: string; hasRecentContact: boolean;
}, signal: AbortSignal): Promise<unknown> {
  const result = await fetch("/api/assistant/voice-intent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-APNA-Voice-Request": "1" },
    body: JSON.stringify(input), cache: "no-store", signal,
  });
  if (!result.ok) return null;
  return (await result.json())?.action;
}
