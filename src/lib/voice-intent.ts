import type { SaathiLocale } from "@/lib/voice-saathi-constants";
import type { ActorId, FamilyMember } from "./contracts";
import { parseRelativeTimeInIst } from "./assistant-time";
import { hasConditionalClause, hasNegationOrCancellation, hasTentativeLanguage } from "./assistant-selectors";

export type VoiceActionKind =
  | "PLAY_CURRENT" | "PAUSE_AUDIO" | "RESUME_AUDIO" | "REPLAY_AUDIO"
  | "TEXT_LARGER" | "TEXT_NORMAL" | "CALL_PREVIEW" | "TAKE_TO_CALLS"
  | "REPLY_DRAFT" | "RECORD_DRAFT" | "NEW_PHOTO" | "NEW_DOCUMENT" | "NEW_STORY"
  | "CLOSE_PREVIEW" | "CONFIRM_REMINDER" | "CHOOSE_PERSON" | "REMINDER_TOMORROW"
  | "OPEN_FAMILY"
  | "OPEN_CONTACT"
  | "OPEN_MESSAGE"
  | "OPEN_RADIO"
  | "OPEN_MEMORY"
  | "NEXT_TAB"
  | "PREV_TAB"
  | "SCROLL"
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
  scroll?: "up" | "down" | "top" | "bottom";
  memoryIndex?: number;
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
  { id: "anjali", patterns: [/\banjali\b/i, /अंजल[िी]/] },
  { id: "papa", patterns: [/\bpapa\b/i, /\bdad\b/i, /\bfather\b/i, /पापा/] },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function buildScopedAliases(
  members: Record<ActorId, FamilyMember>,
  allowedMemberIds?: readonly ActorId[],
  memberAliases?: Partial<Record<ActorId, readonly string[]>>
): Array<{ id: ActorId; patterns: RegExp[]; terms: string[] }> {
  if (!allowedMemberIds) return CONTACT_ALIASES.map((e) => ({ ...e, terms: [] }));
  return allowedMemberIds
    .filter((id) => Boolean(members[id]))
    .map((id) => {
      const m = members[id];
      const rawTerms = [
        ...(memberAliases?.[id] ?? []),
        m.name,
        m.hindiName,
      ]
        .map((t) => t.normalize("NFC").trim().toLowerCase())
        .filter((t) => t.length > 0);
      const uniqueTerms = Array.from(new Set(rawTerms));
      const patterns = uniqueTerms.map((term) => {
        const esc = escapeRegex(term);
        // Use ASCII word boundaries for Latin-only aliases so "ma" doesn't match "may"
        return /^[a-z0-9 ]+$/.test(term)
          ? new RegExp(`\\b${esc}\\b`, "iu")
          : new RegExp(esc, "u");
      });
      return { id, patterns, terms: uniqueTerms };
    });
}

export function matchContacts(
  text: string,
  viewerId: ActorId,
  scopedAliases?: Array<{ id: ActorId; patterns: RegExp[] }>
): ActorId[] {
  const hits: ActorId[] = [];
  const list = scopedAliases ?? CONTACT_ALIASES;
  for (const entry of list) {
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
  locale: SaathiLocale;
  allowedMemberIds?: readonly ActorId[];
  memberAliases?: Partial<Record<ActorId, readonly string[]>>;
  now?: Date;
}): VoiceActionProposal {
  const { utterance, viewerId, members, locale, allowedMemberIds, memberAliases, now = new Date() } = options;
  const scopedAliases = buildScopedAliases(members, allowedMemberIds, memberAliases);
  const validIds = allowedMemberIds
    ? allowedMemberIds.filter((id) => id !== viewerId && Boolean(members[id]))
    : (Object.keys(members) as ActorId[]).filter((id) => id !== viewerId);
  const hi = locale === "hi-IN";
  const raw = utterance.normalize("NFC").trim().replace(/\s+/g, " ");
  const lower = raw.replace(/[\u2018\u2019]/g, "'").toLowerCase()
    .replace(/^(?:(?:hey |hi )?(?:pihu|peehu|पीहू|पिहू|पीहु|पिहु)[,।! ]+|please[, ]+)+/u, "")
    .replace(/[, ]+please[.!?]*$/, "").trim();


  if (!raw) {
    return {
      kind: "NONE",
      message: hi ? "कुछ सुनाई नहीं दिया।" : "No clear request heard.",
    };
  }

  // Stop / cancel always wins over every other command
  if (/^(?:stop|stop listening|stop saathi|end (?:the )?(?:session|conversation)|goodbye|bye|alvida|bas karo|bas|बाय|अलविदा|बात खत्म करो|बस करो|रुक जाओ|सुनना बंद करो|बंद कर दो|band karo|cancel|never mind|रुको|बस|बंद करो|रद्द करो|छोड़ो)[.!।?]*$/i.test(lower)) {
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

  // Reject explicit negations without ending the voice session.
  if (
    hasNegationOrCancellation(lower) ||
    /\b(?:no|not|don't|dont|never|mat|nahi+n?|nahin)\b|(?:^|[\s,])(?:मत|नहीं|नही|ना)(?=$|[\s,।.!?])/.test(lower) ||
    /(?:मत|नहीं)\s*(?:खोलो|सुनाओ|याद दिला|बनाओ)/.test(raw)
  ) {
    return {
      kind: "CANCEL_ACTION",
      message: hi ? "ठीक है, कुछ नहीं किया गया।" : "Okay, no action taken.",
    };
  }

  // Samvaad can change script in consecutive turns. Match navigation locally
  // on user transcripts only. Never turn a name into an identity switch.
  const text = lower.replace(/[.,!?।]+/g, " ").trim().replace(/\s+/g, " ");
  // Explicit control phrases. Never use the classifier to confirm or submit.
  const simple = (kind: VoiceActionKind): VoiceActionProposal => ({ kind, message: raw });
  const phrasing = text.replace(/^(?:please |zara |ज़रा |जरा |could you |can you )/, "").replace(/ (?:please|ज़रा|जरा)$/, "");
  if (/^(?:confirm (?:the )?reminder|reminder confirm karo|रिमाइंडर (?:की पुष्टि करो|कन्फर्म करो|सहेजो))$/.test(phrasing)) return simple("CONFIRM_REMINDER");
  if (/^(?:tomorrow (?:at )?7 ?pm|kal shaam (?:ko )?(?:7|saat) baje|कल शाम (?:को )?(?:७|7|सात) बजे)$/.test(phrasing)) return simple("REMINDER_TOMORROW");
  if (/^(?:close(?: (?:the )?(?:preview|sheet|window))?|dismiss|preview band karo|इसे बंद करो|प्रीव्यू बंद करो)$/.test(phrasing)) return simple("CLOSE_PREVIEW");
  if (/^(?:pause(?: (?:the )?(?:audio|radio|story|playback))?|stop (?:audio|playback|radio)|pause karo|audio roko|गाना रोको|ऑडियो रोको|रेडियो रोको|पॉज़ करो)$/.test(phrasing)) return simple("PAUSE_AUDIO");
  if (/^(?:resume(?: playback| audio)?|resume karo|आगे सुनाओ|जारी रखो)$/.test(phrasing)) return simple("RESUME_AUDIO");
  if (/^(?:replay(?: it)?|play (?:it )?again|phir se sunao|dobara (?:sunao|chalao)|फिर से (?:चलाओ|सुनाओ)|दोबारा सुनाओ)$/.test(phrasing)) return simple("REPLAY_AUDIO");
  if (/^(?:play|listen|read (?:it|this)(?: aloud)?|play (?:this|it|the story|this story|the radio|radio|the question)|(?:yeh? |is )?(?:kahani |yaad |sawal |radio )?(?:sunao|chalao)|(?:ये |यह |इस )?(?:कहानी |याद |सवाल |रेडियो )?(?:सुनाओ|चलाओ)|खबरें सुनाओ)$/.test(phrasing)) return simple("PLAY_CURRENT");
  if (/^(?:take (?:this |it )?to calls|ask (?:this )?next time|अगली बात में पूछें|अगली बार पूछना|sawal calls mein le jao)$/.test(phrasing)) return simple("TAKE_TO_CALLS");
  if (/^(?:(?:make (?:the )?)?(?:text|letters|font|akshar) (?:bigger|larger|bada karo|bade karo)|increase (?:the )?(?:text|font) size|bigger text|बड़े अक्षर|(?:अक्षर|लिखाई|टेक्स्ट) (?:बड़े|बड़ी|बड़ा) करो)$/.test(phrasing)) return simple("TEXT_LARGER");
  if (/^(?:normal text|smaller text|text (?:smaller|normal|chhota karo)|छोटे अक्षर|अक्षर छोटे करो)$/.test(phrasing)) return simple("TEXT_NORMAL");
  if (/^(?:reply(?: to this)?|record (?:a )?reply|jawab dena hai|jawab do|जवाब देना है|जवाब रिकॉर्ड करो)$/.test(phrasing)) return simple("REPLY_DRAFT");
  if (/^(?:record (?:a |an )?(?:new )?(?:message|update|voice note)|new voice note|naya message record karo|नया संदेश रिकॉर्ड करो)$/.test(phrasing)) return simple("RECORD_DRAFT");
  if (/^(?:add (?:a )?photo|new photo|photo jodo|फोटो जोड़ो)$/.test(phrasing)) return simple("NEW_PHOTO");
  if (/^(?:scan (?:a )?(?:document|recipe)|add (?:a )?document|virasat kholo|विरासत खोलो|रेसिपी स्कैन करो)$/.test(phrasing)) return simple("NEW_DOCUMENT");
  if (/^(?:new memory|add (?:a )?memory|nayi yaad jodo|नई याद जोड़ो)$/.test(phrasing)) return simple("NEW_STORY");

  // Spoken destinations often omit "open". Match a whole visit request,
  // not a family name or a mention of a phone call inside a longer sentence.
  if (/^(?:mujhe |मुझे )?(?:vo |woh |वो )?(?:purane kisse|पुराने किस्से) (?:dekhne hai[n]?|देखने हैं)$/.test(phrasing)) return simple("OPEN_MEMORIES");
  const place = phrasing.replace(/^(?:go(?: to)? |take me to |show me |open |mujhe |मुझे )?(?:the |my |मेरी )?/, "")
    .replace(/(?: (?:ke|ka|ki))?(?: (?:page|tab|screen|section|पेज|टैब|स्क्रीन))?(?: (?:mein|me|pe|par|में|पर|पे))?(?: (?:chalo|le chalo|jao|dikhao|kholo|jana hai|dekhne hain|देखने हैं|चलो|जाओ|खोलो|दिखाओ|ले चलो))?$/, "");
  if (/^(?:family|family list|parivaar|parivar|फैमिली|फ़ैमिली|परिवार)$/.test(place)) return simple("OPEN_FAMILY");
  if (/^(?:calls|कॉल्स|adhuri baat|adhoori baat|अधूरी बात)$/.test(place) ||
      /^(?:good calls|go calls|(?:go to |open |show |take me to )?(?:the )?(?:call|कॉल) (?:page|tab|screen|पेज)(?: खोलो)?)$/.test(phrasing)) return simple("OPEN_CONVERSATION");
  if (/^(?:yaadein|yadein|memories|यादें|यादों|(?:vo |woh |wo )?purane kisse|(?:वो )?पुराने किस्से)$/.test(place)) return simple("OPEN_MEMORIES");
  if (/^(?:(?:family |परिवार का |फैमिली )?radio|(?:फैमिली |परिवार का )?रेडियो)$/.test(place)) return simple("OPEN_RADIO");
  if (/^(?:call up karo|call karo|call|कॉल करो|फोन करो|फ़ोन करो)$/.test(phrasing)) {
    return { kind: "CLARIFY", message: hi ? "किसका कॉल प्रीव्यू देखें? या ऊपर स्क्रॉल करें?" : "Whose call preview? Or did you mean scroll up?" };
  }
  const who = matchContacts(phrasing, viewerId, scopedAliases);
  if (who.length === 1) {
    const entry = scopedAliases.find((a) => a.id === who[0]);
    const replaceRe = allowedMemberIds && entry && entry.terms.length > 0
      ? new RegExp(`(?:${entry.terms.map(escapeRegex).sort((a, b) => b.length - a.length).join("|")})(?: ji| जी)?`, "iu")
      : /(?:anjali|dadi|rohan|papa|अंजल[िी]|दादी|रोहन|पापा)(?: ji| जी)?/u;
    const target = phrasing.replace(replaceRe, "@");
    if (/^(?:call @|(?:open )?call preview (?:for )?@|@ (?:ko |को )?(?:call karo|phone karo|कॉल करो|फ़?ोन करो))$/.test(target))
      return { ...simple("CALL_PREVIEW"), contactId: who[0] };
    if (/^(?:choose |select |चुनो )?@(?: को चुनो)?$/.test(target))
      return { ...simple("CHOOSE_PERSON"), contactId: who[0] };
    if (/^@ (?:ka |ki |का |की )?(?:message|sandesh|update|khabar|मैसेज|संदेश|ख़?बर) (?:sunao|chalao|सुनाओ|चलाओ)$/.test(target))
      return { ...simple("PLAY_UPDATE"), contactId: who[0] };
    if (/^(?:show me )?@ (?:ka|ki|का|की) (?:message|sandesh|update|khabar|मैसेज|संदेश|ख़?बर)(?: dikha do| dikhao| दिखाओ| दिखा दो)?$/.test(target))
      return { ...simple("OPEN_MESSAGE"), contactId: who[0] };
  }
  // Collapse repeated ASR fragments into a single action. Explicit home wins
  // over a preceding "back", regardless of script or comma placement.
  const back = /^(?:(?:go back|back|peeche|piche|[wv]a+pas|वापस|पीछे)(?: (?:karo|chalo|jao|jaao|करो|चलो|जाओ|जाइए|चलिए))? )+/;
  const direction = phrasing.replace(/^(?:take me (?:back )?to (?:the )?|mujhe |मुझे )/, "")
    .replace(/(?:^| )(?:जी|ji) (?=वापस|wapas|vapas)/g, " ").trim();
  const destination = (direction + " ").replace(back, "").trim();
  if (/^(?:go (?:to )?(?:the )?home(?: screen)?|(?:home|ghar|होम|घर)(?: screen| स्क्रीन)?(?: pe| par| mein| me| पर| पे| में)?(?: jaao| jao| chalo| le chalo| kholo| जाओ| चलो| ले चलो| खोलो)?)$/.test(destination)) {
    return { kind: "GO_HOME", message: hi ? "घर चलें" : "Go home" };
  }
  if (direction && !destination) return { kind: "GO_BACK", message: hi ? "वापस चलें" : "Go back" };
  const contacts = matchContacts(text, viewerId, scopedAliases);
  const open = /\b(?:open|show|view|kholo|khol|dikhao|kholna|kholiye)\b|खोल|दिखा/.test(text);
  const memory = /\b(?:memories|yaadein|yadein|archive|stories|recipes)\b|यादें|यादे|यादों/.test(text);
  const memoryNumber = ["first|pehli|पहली|पहला", "second|doosri|दूसरी|दूसरा", "third|teesri|तीसरी|तीसरा"]
    .findIndex((pattern) => new RegExp('(?:' + pattern + ') (?:याद|memory|yaad)(?: |$)').test(text));
  const wantsMemories = open && (memory || memoryNumber >= 0);
  const wantsPlayUpdate =
    /\b(play|listen|hear)\b.*\b(update|note|voice|radio|news|message)\b/i.test(lower) ||
    /(?:ख़बर|खबर|संदेश|अपडेट|मैसेज|आवाज़)\s*(?:सुना|चला|बजा)/.test(raw);
  const wantsConversation =
    /\b(who should i|call today|talk to today|what should i ask|open calls|adhu+ri baat|adho+ri baat|(?:aaj )?kis+e baat)\b/i.test(text) ||
    /(?:आज\s*)?किससे\s*बात|अधूरी\s*बात|किसको\s*फ़ोन|क्या\s*पूछूँ|कॉल्स\s*खोल/.test(text);
  const wantsReminder =
    /\b(remind me|set a reminder|reminder to call|reminder (?:lagao|laga do|set karo)|yaad dila\w*)\b/i.test(text) ||
    /याद\s*दिला|रिमाइंडर (?:लगाओ|लगा दो|सेट करो)/.test(text);
  const wantsGoHome =
    /\b(go home|open home|ghar chalo|ghar jao|ghar kholo|home screen)\b/.test(text) ||
    /घर\s*(?:चलो|जाओ|खोलो|ले चलो)|होम\s*(?:स्क्रीन|खोलो|चलो)/.test(text);
  const wantsGoBack = /^(?:please )?(?:go back|back|peeche|piche|[wv]a+pas|वापस|पीछे)(?: (?:chalo|jao|चलो|जाओ|जाइए|चलिए))?(?:$| (?:और |and )?(?:scroll|स्क्रॉल|स्क्रोल|नीचे|ऊपर|neeche|niche|upar))/.test(text);
  const radio = /रेडियो|\bradio\b/.test(text);
  const family = /फ़?ैमिली|परिवार|\bfamily\b|\bparivar\b/.test(text);
  const message = /मैसेज|मेसेज|संदेश|ख़?बर|अपडेट|\b(?:message|update|note)\b/.test(text);
  // A short possessive request may omit "open". Ignore home/location
  // fillers from ASR but do not interpret arbitrary sentences as requests.
  const shortMessage = /^(?:(?:घर|होम|में|पे|पर|से|वो|ज़रा|मुझे) ){0,4}(?:अंजल[िी]|रोहन|पापा|दादी)(?: जी)? (?:का|की) (?:मैसेज|मेसेज|संदेश|ख़?बर|अपडेट)$/.test(text)
    || /^(?:anjali|papa|rohan|dadi)(?:'s| ji ka| ka| ki) (?:message|update|note)$/.test(text);
  const wantsMessage = !wantsPlayUpdate && message && (open || shortMessage);
  const contactTarget = text
    .replace(/^(?:please |ज़रा |जरा )?(?:(?:show|open|view) )?(?:(?:the )?profile of )?/, "")
    .replace(/ (?:खोलो|खोल दो|खोलिए|दिखाओ|दिखा दो|kholo|khol do|dikhao)$/, "")
    .replace(/ (?:profile|प्रोफाइल|प्रोफ़ाइल)$/, "")
    .replace(/(?:'s| (?:को|का|की|ko|ki|ka))$/, "")
    .replace(/ (?:जी|ji)$/, "");
  // "Bring up Anjali" opens a read-only card. "Tell Anjali" has no
  // automatic action, so it cannot silently turn into a call or a message.
  const bringUp = /^(?:bring up (?:anjali|papa|rohan|dadi)|(?:anjali|papa|rohan|dadi) (?:ji )?ko laa?o|(?:अंजल[िी]|पापा|रोहन|दादी) (?:जी )?को लाओ)$/.test(text);
  const wantsContact = bringUp || (open && /^(?:anjali|papa|rohan|dadi|अंजल[िी]|पापा|रोहन|दादी)$/.test(contactTarget));
  const scroll = /(?:scroll|स्क्रॉल|स्क्रोल|swipe|स्वाइप)/.test(text);
  const vertical = /(?:bottom|सबसे नीचे|अंत तक)/.test(text) ? "bottom"
    : /(?:top|सबसे ऊपर|शुरुआत)/.test(text) ? "top"
    : /(?:down|नीचे|neeche|niche)/.test(text) ? "down"
    : /(?:up|ऊपर|upar)/.test(text) ? "up" : undefined;
  const move = Boolean(vertical) && (scroll || /^(?:नीचे|ऊपर|सबसे नीचे|सबसे ऊपर) (?:चलो|जाओ|दिखाओ)$/.test(text));
  const next = /^(?:(?:swipe|स्वाइप) (?:left|लेफ्ट|बाएं|बाएँ)|(?:लेफ्ट|बाएँ|बाएं|left) (?:swipe|स्वाइप)|next (?:tab|screen|page)|अगल[ाी] (?:पेज|टैब|स्क्रीन)|आगे चलो)(?: करो| खोलो)?$/.test(text);
  const prev = /^(?:(?:swipe|स्वाइप) (?:right|राइट|दाएं|दाएँ)|(?:राइट|दाएँ|दाएं|right) (?:swipe|स्वाइप)|previous (?:tab|screen|page)|पिछल[ाी] (?:पेज|टैब|स्क्रीन))(?: करो| खोलो)?$/.test(text);
  const wantsFamily = open && family && !radio && !message;
  const wantsRadio = open && radio;
  const count = [wantsMemories, wantsPlayUpdate, wantsConversation, wantsReminder,
    wantsGoHome, wantsGoBack, wantsFamily, wantsRadio, wantsContact, wantsMessage,
    next, prev, move && !wantsGoBack].filter(Boolean).length;
  if (count > 1 || ((wantsContact || wantsMessage) && contacts.length !== 1) ||
      (count && (hasConditionalClause(text) || /\b(?:if|unless)\b|(?:^| )(?:अगर|यदि) /.test(text))) ||
      (wantsMessage && /\b(?:send|forward|reply|to)\b|भेज|जवाब/.test(text)) ||
      (move && /(?:up|ऊपर|upar)/.test(text) && /(?:down|नीचे|neeche|niche)/.test(text))) {
    return { kind: "CLARIFY", message: hi ? "एक बार में एक काम बताइए।" : "Please choose one action at a time." };
  }
  if (wantsGoHome) return { kind: "GO_HOME", message: hi ? "घर चलें" : "Go home" };
  if (wantsGoBack) return { kind: "GO_BACK", scroll: move ? vertical : undefined, message: hi ? "वापस चलें" : "Go back" };
  if (move) return { kind: "SCROLL", scroll: vertical, message: hi ? "स्क्रॉल करें" : "Scroll" };
  if (next || prev) return { kind: next ? "NEXT_TAB" : "PREV_TAB", message: hi ? "पन्ना बदलें" : "Change tab" };
  if (wantsRadio) return { kind: "OPEN_RADIO", message: hi ? "रेडियो खोलें" : "Open radio" };
  if (wantsFamily) return { kind: "OPEN_FAMILY", message: hi ? "परिवार देखें" : "Open family" };
  if (wantsContact || wantsMessage) {
    const m = members[contacts[0]];
    const name = hi ? m.hindiName : m.name;
    return { kind: wantsContact ? "OPEN_CONTACT" : "OPEN_MESSAGE", contactId: m.id,
      message: hi ? (wantsContact ? name + " को देखें" : name + " का संदेश देखें")
        : (wantsContact ? "View " + name : "View message from " + name) };
  }
  if (wantsMemories && memoryNumber >= 0) {
    return { kind: "OPEN_MEMORY", memoryIndex: memoryNumber, message: hi ? "याद खोलें" : "Open memory" };
  }
  if (wantsMemories) return { kind: "OPEN_MEMORIES", message: hi ? "यादें खोलें" : "Open memories" };

  if (wantsPlayUpdate) {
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
      ambiguousContactIds: contacts.length > 1 ? contacts : validIds,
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
      ambiguousContactIds: contacts.length === 1 ? undefined : validIds,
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
      ? "आप कहाँ जाना चाहेंगे? कहें: “मेरी यादें खोलो” या नीचे बटन चुनें।"
      : "Where would you like to go? Try “Open my memories” or use the buttons below.",
  };
}
