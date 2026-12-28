import type {
  ActorId,
  EditionSummary,
  FamilyNote,
  StoredEdition,
  SupportedLocale,
} from "./contracts";
import { SHARMA_MEMBERS } from "./sample-data";
import { otherPerson } from "./selection";

export interface CallStarterResult {
  heading: string;
  question: string | null;
  contactId: ActorId | null;
  contactName: string | null;
  sourceNoteId: string | null;
  isStale: boolean;
}

const KNOWN_MEMBER_BY_ALIAS = new Map<string, ActorId>(
  Object.values(SHARMA_MEMBERS).flatMap((member) => [
    [member.name.toLowerCase(), member.id],
    [member.hindiName.toLowerCase(), member.id],
  ])
);

const TENTATIVE_CONFIRMED_ARRIVAL_RE =
  /\b(?:what time (?:are|will) you (?:arriving|reaching|coming)|when (?:will|are|do you think)\b[^?.!]{0,30}\b(?:arrive|arriving|reach|reaching)\b)/i;

const TENTATIVE_CONFIRMED_ARRIVAL_HI_RE =
  /कितने बजे\s+(?:आओगे|आएंगी|पहुँचोगे|आ रहे|आ रही)|कब\s+(?:पहुँचोगे|पहुँच रहे|पहुँच रही)/u;

/**
 * Checks whether a generated question starts by addressing a known family member
 * who is NOT the source author (e.g. addressing Dadi or Papa on Rohan's note).
 * When sourceAuthorId is ambiguous/undefined, any named salutation is rejected
 * so name-free questions are preferred.
 */
export function isQuestionAddressingWrongMember(
  question: string,
  sourceAuthorId: ActorId | undefined,
  members = SHARMA_MEMBERS
): boolean {
  const match = question.trim().match(/^([\p{L}\p{M}]+)\s*[,:-]/u);
  if (!match) return false;
  const alias = match[1].toLowerCase();
  const addressedId = Object.values(members).find(m =>
    m.name.toLowerCase() === alias || m.hindiName.toLowerCase() === alias)?.id;
  if (!addressedId && KNOWN_MEMBER_BY_ALIAS.has(alias)) return true;
  if (!addressedId) return false;
  if (!sourceAuthorId) return true;
  return addressedId !== sourceAuthorId;
}

/**
 * Rejects tentative-event questions that presuppose a confirmed arrival time
 * (e.g. "when do you think Rohan might arrive on Sunday?").
 */
export function hasImpliedConfirmedArrival(
  question: string,
  certainty: EditionSummary["certainty"]
): boolean {
  if (certainty !== "tentative") return false;
  return (
    TENTATIVE_CONFIRMED_ARRIVAL_RE.test(question) ||
    TENTATIVE_CONFIRMED_ARRIVAL_HI_RE.test(question)
  );
}

/**
 * Removes accidental stutter-like multi-word phrase repeats around a comma
 * in generated narration (e.g. "आज बगीचे में पापा, बगीचे में पहला गुलाब खिला है।").
 * Preserves legitimate emphasis (e.g. "बहुत बहुत धन्यवाद") and single words.
 */
export function cleanRepeatedPhraseGlitch(text: string): string {
  const trimmed = text.trim();
  const parts = trimmed.match(/^(.+?),\s+(.+)$/u);
  if (!parts) return trimmed;

  const before = parts[1].trim().split(/\s+/);
  const after = parts[2].trim().split(/\s+/);
  if (before.length < 2 || after.length < 2) return trimmed;

  // Case 1: "<prefix> <phrase> <vocative>, <phrase> <rest>"
  const lastBefore = before[before.length - 1];
  const isVocative = KNOWN_MEMBER_BY_ALIAS.has(lastBefore.toLowerCase());
  if (isVocative && before.length >= 3) {
    const beforeNoVocative = before.slice(0, -1);
    const maxLen = Math.min(beforeNoVocative.length, after.length, 4);
    for (let len = maxLen; len >= 2; len--) {
      const tail = beforeNoVocative.slice(-len).join(" ").toLowerCase();
      const head = after.slice(0, len).join(" ").toLowerCase();
      if (tail === head) {
        const prefix = beforeNoVocative.slice(0, -len);
        const keptBefore = [...prefix, ...beforeNoVocative.slice(-len)].join(" ");
        const restAfter = after.slice(len).join(" ");
        return `${lastBefore}, ${keptBefore}${restAfter ? " " + restAfter : ""}`.replace(/\s+/g, " ").trim();
      }
    }
  }

  // Case 2: "<phrase>, <phrase> <rest>"
  const maxLen = Math.min(before.length, after.length, 5);
  for (let len = maxLen; len >= 2; len--) {
    const tail = before.slice(-len).join(" ").toLowerCase();
    const head = after.slice(0, len).join(" ").toLowerCase();
    if (tail === head) {
      return `${before.join(" ")}${after.length > len ? " " + after.slice(len).join(" ") : ""}`.trim();
    }
  }

  return trimmed;
}

export function getCallStarterHeading(locale: SupportedLocale): string {
  return locale === "hi-IN"
    ? "अगली बार बात हो तो पूछना"
    : "Something to ask on your next call";
}

/**
 * Resolves a single grounded conversation starter strictly tied to the active
 * source note, target listening language, and non-self family contact.
 *
 * Guarantees:
 * - Never suggests calling the current viewer themselves.
 * - Never leaks a stale question from a different note, edited transcript, or
 *   mismatched language.
 * - Never accepts a question addressing the wrong family member or implying
 *   a confirmed arrival for a tentative visit.
 * - Returns question: null when there is insufficient grounded context.
 */
export function resolveCallStarter(options: {
  note: FamilyNote | undefined;
  edition: StoredEdition;
  viewerId: ActorId;
  targetLanguage: SupportedLocale;
  members?: typeof SHARMA_MEMBERS;
  allowedIds?: readonly ActorId[];
  nativeLocale?: SupportedLocale;
}): CallStarterResult {
  const { note, edition, viewerId, targetLanguage } = options;
  const heading = getCallStarterHeading(targetLanguage);

  if (!note) {
    return {
      heading,
      question: null,
      contactId: null,
      contactName: null,
      sourceNoteId: null,
      isStale: false,
    };
  }

  const members = options.members ?? SHARMA_MEMBERS;
  const candidateContactId = otherPerson(note, viewerId);
  const safeContactId =
    candidateContactId && candidateContactId !== viewerId && (!options.allowedIds || options.allowedIds.includes(candidateContactId))
      ? candidateContactId
      : null;

  const contactName = safeContactId
    ? targetLanguage === (options.nativeLocale ?? "hi-IN")
      ? members[safeContactId].hindiName
      : members[safeContactId].name
    : null;

  const matchesNote = edition.sourceIds[0] === note.id;
  const matchesLanguage = edition.languageCode === targetLanguage;
  const isStale = !matchesNote || !matchesLanguage;

  if (isStale || !safeContactId) {
    return {
      heading,
      question: null,
      contactId: safeContactId,
      contactName,
      sourceNoteId: note.id,
      isStale,
    };
  }

  const rawQuestion = edition.suggestedQuestion?.trim();
  const safeQuestion =
    rawQuestion &&
    rawQuestion.length > 0 &&
    !isQuestionAddressingWrongMember(rawQuestion, safeContactId, members) &&
    !hasImpliedConfirmedArrival(rawQuestion, edition.certainty)
      ? rawQuestion
      : null;

  return {
    heading,
    question: safeQuestion,
    contactId: safeContactId,
    contactName,
    sourceNoteId: note.id,
    isStale: false,
  };
}
