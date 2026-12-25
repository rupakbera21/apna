import type {
  ActorId,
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
 * - Returns question: null when there is insufficient grounded context.
 */
export function resolveCallStarter(options: {
  note: FamilyNote | undefined;
  edition: StoredEdition;
  viewerId: ActorId;
  targetLanguage: SupportedLocale;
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

  const candidateContactId = otherPerson(note, viewerId);
  const safeContactId =
    candidateContactId && candidateContactId !== viewerId
      ? candidateContactId
      : null;

  const contactName = safeContactId
    ? targetLanguage === "hi-IN"
      ? SHARMA_MEMBERS[safeContactId].hindiName
      : SHARMA_MEMBERS[safeContactId].name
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
  const question = rawQuestion && rawQuestion.length > 0 ? rawQuestion : null;

  return {
    heading,
    question,
    contactId: safeContactId,
    contactName,
    sourceNoteId: note.id,
    isStale: false,
  };
}
