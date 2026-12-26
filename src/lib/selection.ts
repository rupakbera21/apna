import type { ActorId, FamilyNote, StoredEdition, SupportedLocale } from "./contracts";
import { SANDBOX_FAMILY_ID, SHARMA_MEMBERS } from "./sample-data";

// Demo routing only. Real households require authenticated, server-side membership.
export function visibleNotes(notes: FamilyNote[], viewer: ActorId) {
  return notes.filter(note => note.familyId === SANDBOX_FAMILY_ID &&
    (note.authorId === viewer || note.recipientId === viewer ||
      (note.isSample && !note.recipientId)));
}

export function suggestedRecipient(text: string, author: ActorId) {
  const greeting = text.trim().replace(/^(?:hi|hello|hey|dear|नमस्ते)[, ]+/i, "")
    .split(/[\s,!.?।:]+/)[0].toLowerCase();
  return Object.values(SHARMA_MEMBERS).find(member =>
    member.id !== author && [member.name.toLowerCase(), member.hindiName].includes(greeting)
  )?.id;
}

export function otherPerson(note: FamilyNote, viewer: ActorId) {
  return note.authorId === viewer ? note.recipientId : note.authorId;
}

export function selectEdition(note: FamilyNote, viewer: ActorId, targetLanguage: SupportedLocale) {
  if (!visibleNotes([note], viewer).length) throw new Error("Note unavailable");
  const { id, familyId, authorId, authorName, locale, transcript, createdAt, recipientId } = note;
  const request = {
    familyId, targetLanguage,
    notes: [{ id, authorId, authorName, locale, transcript, createdAt }],
  };
  // Never collect adjacent notes. An unrelated message can arrive at any time.
  const key = JSON.stringify([viewer, recipientId, note.isSample, note.parentNoteId, request]);
  return { key, request };
}

export interface PrivateMemberRef {
  user_id: string;
  display_name: string;
  relationship: string;
  avatar_key: ActorId;
}

/**
 * Strictly resolves a private recipient by exact authenticated user_id UUID.
 * Never falls back to avatar_key, display_name, or list position.
 */
export function resolvePrivateRecipientByUuid(
  members: readonly PrivateMemberRef[],
  senderUserId: string,
  selectedRecipientUserId: string
): PrivateMemberRef | null {
  if (!selectedRecipientUserId || selectedRecipientUserId === senderUserId) {
    return null;
  }
  return members.find((m) => m.user_id === selectedRecipientUserId) ?? null;
}

/**
 * Authorised private household edition selector — completely separate from
 * the Demo SANDBOX_FAMILY_ID guard. Enforces exact household match and scopes
 * cache keys by mode, viewer UUID, family UUID, note ID/revision, and locale.
 */
export function selectPrivateEdition(
  note: FamilyNote,
  viewerUserId: string,
  authorisedFamilyId: string,
  targetLanguage: SupportedLocale
) {
  if (!viewerUserId || !authorisedFamilyId || note.familyId !== authorisedFamilyId) {
    throw new Error("Note unavailable");
  }
  const { id, familyId, authorId, authorName, locale, transcript, createdAt } = note;
  const request = {
    familyId,
    targetLanguage,
    notes: [{ id, authorId, authorName, locale, transcript, createdAt }],
  };
  const key = JSON.stringify([
    "private",
    viewerUserId,
    authorisedFamilyId,
    id,
    createdAt,
    transcript,
    targetLanguage,
  ]);
  return { key, request };
}

export function reviewedEdition(note: FamilyNote): StoredEdition {
  return {
    id: "review-" + note.id, familyId: note.familyId,
    headline: note.summaryLine || note.transcript.slice(0, 100),
    spokenScript: note.transcript, speaker: note.authorName, speakerId: note.authorId,
    certainty: "mixed", sourceIds: [note.id], sourceRevisions: [note.id],
    languageCode: note.locale, createdAt: note.createdAt, isLiveModel: false,
    isLiveAudio: false, noteTextFallback: note.transcript,
  };
}
