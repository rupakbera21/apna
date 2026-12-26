import { describe, expect, it } from "vitest";
import type { FamilyNote } from "@/lib/contracts";
import { SANDBOX_FAMILY_ID } from "@/lib/sample-data";
import {
  canReplyToPrivateNote,
  isAuthorisedPrivateNote,
  resolvePrivateRecipientByUuid,
  selectEdition,
  selectPrivateEdition,
} from "@/lib/selection";

const PRIVATE_FAMILY_UUID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER_FAMILY_UUID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ROHAN_UUID = "11111111-1111-4111-8111-111111111111";
const DADI_1_UUID = "22222222-2222-4222-8222-222222222222";
const DADI_2_UUID = "33333333-3333-4333-8333-333333333333";

function makeNote(familyId: string): FamilyNote {
  return {
    id: "note-1",
    familyId,
    authorId: "rohan",
    recipientId: "dadi",
    authorName: "Rohan",
    locale: "en-IN",
    transcript: "Dadi, I might come home on Sunday.",
    edited: false,
    durationSec: 4,
    createdAt: "2026-12-26T04:00:00.000Z",
    isSample: false,
    source: "live-mic",
  };
}

describe("Private recipient UUID routing (no avatar/name/fallback matching)", () => {
  const members = [
    { user_id: ROHAN_UUID, display_name: "Rohan", relationship: "Grandson", avatar_key: "rohan" as const },
    { user_id: DADI_1_UUID, display_name: "Dadi", relationship: "Paternal Grandmother", avatar_key: "dadi" as const },
    { user_id: DADI_2_UUID, display_name: "Dadi", relationship: "Maternal Grandmother", avatar_key: "dadi" as const },
  ];

  it("matches strictly by exact recipient UUID even with duplicate avatars and display names", () => {
    expect(resolvePrivateRecipientByUuid(members, ROHAN_UUID, DADI_2_UUID)?.user_id).toBe(DADI_2_UUID);
    expect(resolvePrivateRecipientByUuid(members, ROHAN_UUID, DADI_1_UUID)?.user_id).toBe(DADI_1_UUID);
  });

  it("returns null for missing, removed, or self recipients (never falls back to first member)", () => {
    expect(resolvePrivateRecipientByUuid(members, ROHAN_UUID, "")).toBeNull();
    expect(resolvePrivateRecipientByUuid(members, ROHAN_UUID, ROHAN_UUID)).toBeNull();
    expect(resolvePrivateRecipientByUuid(members, ROHAN_UUID, "99999999-9999-4999-8999-999999999999")).toBeNull();
  });
});

describe("Private edition selection (separate from sandbox demo guard)", () => {
  it("keeps demo selectEdition strict for sharma-sandbox and rejects private UUIDs", () => {
    expect(() => selectEdition(makeNote(SANDBOX_FAMILY_ID), "dadi", "hi-IN")).not.toThrow();
    expect(() => selectEdition(makeNote(PRIVATE_FAMILY_UUID), "dadi", "hi-IN")).toThrow("Note unavailable");
  });

  it("selectPrivateEdition succeeds for matching authorised household and isolates cache keys", () => {
    const privateNote = makeNote(PRIVATE_FAMILY_UUID);
    const result = selectPrivateEdition(privateNote, DADI_1_UUID, PRIVATE_FAMILY_UUID, "hi-IN");
    expect(result.request.familyId).toBe(PRIVATE_FAMILY_UUID);
    expect(result.request.targetLanguage).toBe("hi-IN");
    expect(result.key).toContain('"private"');
    expect(result.key).toContain(DADI_1_UUID);

    const otherViewer = selectPrivateEdition(privateNote, DADI_2_UUID, PRIVATE_FAMILY_UUID, "hi-IN");
    expect(otherViewer.key).not.toBe(result.key);
  });

  it("rejects cross-family note access in selectPrivateEdition", () => {
    const wrongFamilyNote = makeNote(OTHER_FAMILY_UUID);
    expect(() =>
      selectPrivateEdition(wrongFamilyNote, DADI_1_UUID, PRIVATE_FAMILY_UUID, "hi-IN")
    ).toThrow("Note unavailable");
  });
});

describe("Private note authorisation and reply guards", () => {
  const members = [
    { user_id: ROHAN_UUID, display_name: "Rohan", relationship: "Grandson", avatar_key: "rohan" as const },
    { user_id: DADI_1_UUID, display_name: "Dadi", relationship: "Paternal Grandmother", avatar_key: "dadi" as const },
    { user_id: DADI_2_UUID, display_name: "Dadi", relationship: "Maternal Grandmother", avatar_key: "dadi" as const },
  ];

  const note = {
    id: "priv-note-1",
    family_id: PRIVATE_FAMILY_UUID,
    sender_id: ROHAN_UUID,
    recipient_id: DADI_1_UUID,
    audio_object_path: "family/rohan/priv-note-1.wav",
  };

  it("allows sender and intended recipient inside the active household", () => {
    expect(isAuthorisedPrivateNote(note, ROHAN_UUID, PRIVATE_FAMILY_UUID, members)).toBe(true);
    expect(isAuthorisedPrivateNote(note, DADI_1_UUID, PRIVATE_FAMILY_UUID, members)).toBe(true);
  });

  it("denies nonrecipient, unrelated household, and removed member", () => {
    expect(isAuthorisedPrivateNote(note, DADI_2_UUID, PRIVATE_FAMILY_UUID, members)).toBe(false);
    expect(isAuthorisedPrivateNote(note, DADI_1_UUID, OTHER_FAMILY_UUID, members)).toBe(false);
    expect(isAuthorisedPrivateNote(note, DADI_1_UUID, PRIVATE_FAMILY_UUID, [members[0]])).toBe(false);
  });

  it("permits reply ONLY for intended recipient when sender is still an active member", () => {
    expect(canReplyToPrivateNote(note, DADI_1_UUID, PRIVATE_FAMILY_UUID, members)).toBe(true);
    expect(canReplyToPrivateNote(note, ROHAN_UUID, PRIVATE_FAMILY_UUID, members)).toBe(false);
    expect(canReplyToPrivateNote(note, DADI_2_UUID, PRIVATE_FAMILY_UUID, members)).toBe(false);
    // Removed sender blocks reply
    expect(canReplyToPrivateNote(note, DADI_1_UUID, PRIVATE_FAMILY_UUID, [members[1]])).toBe(false);
  });
});
