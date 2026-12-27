import type { ActorId, FamilyMember, FamilyNote, StoredEdition, SupportedLocale } from "./contracts";
import { SANDBOX_FAMILY_ID, SHARMA_MEMBERS } from "./sample-data";

// Demo routing only. Real households require authenticated, server-side membership.
export function visibleNotes(
  notes: FamilyNote[],
  viewer: ActorId,
  authorisedFamilyId: string = SANDBOX_FAMILY_ID
) {
  return notes.filter(note => note.familyId === authorisedFamilyId &&
    (note.authorId === viewer || note.recipientId === viewer ||
      (note.isSample && !note.recipientId)));
}

export function suggestedRecipient(
  text: string,
  author: ActorId,
  members: Record<ActorId, FamilyMember> = SHARMA_MEMBERS,
  allowedIds?: readonly ActorId[]
) {
  const greeting = text.trim().replace(/^(?:hi|hello|hey|dear|नमस्ते|নমস্কার|வணக்கம்)[, ]+/i, "")
    .split(/[\s,!.?।:]+/)[0].toLowerCase();
  const candidates = allowedIds
    ? allowedIds.map((id) => members[id]).filter(Boolean)
    : Object.values(members);
  return candidates.find(member =>
    member.id !== author && [member.name.toLowerCase(), member.hindiName.toLowerCase()].includes(greeting)
  )?.id;
}

export function otherPerson(note: FamilyNote, viewer: ActorId) {
  return note.authorId === viewer ? note.recipientId : note.authorId;
}

export function selectEdition(
  note: FamilyNote,
  viewer: ActorId,
  targetLanguage: SupportedLocale,
  authorisedFamilyId: string = SANDBOX_FAMILY_ID
) {
  if (!visibleNotes([note], viewer, authorisedFamilyId).length) throw new Error("Note unavailable");
  const { id, familyId, authorId, authorName, locale, transcript, createdAt, recipientId } = note;
  const request = {
    familyId, targetLanguage,
    notes: [{ id, authorId, authorName, locale, transcript, createdAt }],
  };
  // Never collect adjacent notes. An unrelated message can arrive at any time.
  const key = JSON.stringify([authorisedFamilyId, viewer, recipientId, note.isSample, note.parentNoteId, request]);
  return { key, request };
}

export interface PrivateMemberRef {
  user_id: string;
  display_name: string;
  relationship: string;
  avatar_key: ActorId;
}

export interface PrivateNoteRef {
  id: string;
  family_id: string;
  sender_id: string;
  recipient_id: string;
  audio_object_path: string | null;
}

/**
 * Checks whether a viewer is authorised to read/select a private note
 * inside the active household. A family ID alone does not prove access.
 */
export function isAuthorisedPrivateNote(
  note: PrivateNoteRef | null | undefined,
  viewerUserId: string,
  authorisedFamilyId: string,
  members: readonly PrivateMemberRef[]
): note is PrivateNoteRef {
  if (!note || !viewerUserId || !authorisedFamilyId) return false;
  if (note.family_id !== authorisedFamilyId) return false;
  const viewerIsMember = members.some((m) => m.user_id === viewerUserId);
  if (!viewerIsMember) return false;
  return note.sender_id === viewerUserId || note.recipient_id === viewerUserId;
}

/**
 * Determines whether the authenticated viewer can reply to a private note.
 * Only the intended recipient can reply, and the original sender must still
 * be an active member of the household.
 */
export function canReplyToPrivateNote(
  note: PrivateNoteRef | null | undefined,
  viewerUserId: string,
  authorisedFamilyId: string,
  members: readonly PrivateMemberRef[]
): boolean {
  if (!isAuthorisedPrivateNote(note, viewerUserId, authorisedFamilyId, members)) {
    return false;
  }
  if (note.sender_id === viewerUserId || note.recipient_id !== viewerUserId) {
    return false;
  }
  return members.some((m) => m.user_id === note.sender_id);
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
