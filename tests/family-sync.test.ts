import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  CreateFamilyInputSchema,
  CreateInvitationInputSchema,
  isPrivateFamilyEnabled,
  JoinFamilyInputSchema,
  SharePrivateNoteMetaSchema,
} from "@/lib/family-contracts";
import {
  createClientRequestId,
  getStorageDisclosure,
} from "@/lib/family-store";
import {
  buildExpiryIso,
  generateInvitationToken,
  hashInvitationToken,
} from "@/lib/server/supabase/invitations";
import { getAuthenticatedUserId, requirePrivateFamilyEnabled } from "@/lib/server/supabase/config";

describe("Private family feature flag", () => {
  const original = process.env.NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED;
  afterEach(() => {
    if (original === undefined) delete process.env.NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED;
    else process.env.NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED = original;
  });

  it("defaults safely to disabled (preserves Demo mode)", () => {
    delete process.env.NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED;
    expect(isPrivateFamilyEnabled()).toBe(false);
    process.env.NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED = "false";
    expect(isPrivateFamilyEnabled()).toBe(false);
    process.env.NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED = "true";
    expect(isPrivateFamilyEnabled()).toBe(true);
  });
});

describe("Invitation token security", () => {
  it("generates unique CSPRNG tokens and deterministic 64-char SHA-256 hashes", () => {
    const a = generateInvitationToken();
    const b = generateInvitationToken();
    expect(a.rawToken).not.toBe(b.rawToken);
    expect(a.tokenHash).not.toBe(a.rawToken);
    expect(a.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashInvitationToken(a.rawToken)).toBe(a.tokenHash);
  });

  it("clamps invitation expiry safely between 1h and 168h", () => {
    const soon = new Date(buildExpiryIso(0)).getTime();
    const max = new Date(buildExpiryIso(999)).getTime();
    const now = Date.now();
    expect(soon - now).toBeGreaterThan(55 * 60_000);
    expect(max - now).toBeLessThanOrEqual(169 * 3_600_000);
  });
});

describe("Family sync Zod contracts", () => {
  const validUuid = "11111111-1111-4111-8111-111111111111";
  const recipientUuid = "22222222-2222-4222-8222-222222222222";

  it("validates create family, invitation, join, and note metadata", () => {
    expect(
      CreateFamilyInputSchema.safeParse({
        familyName: "Sharma family",
        displayName: "Rohan",
      }).success
    ).toBe(true);

    expect(
      CreateInvitationInputSchema.safeParse({
        familyId: validUuid,
        intendedLabel: "Dadi",
        expiresInHours: 24,
      }).success
    ).toBe(true);

    expect(
      JoinFamilyInputSchema.safeParse({
        token: "abcdefghijklmnop1234",
        displayName: "Dadi",
        preferredLocale: "hi-IN",
        simpleView: true,
        avatarKey: "dadi",
      }).success
    ).toBe(true);

    expect(
      SharePrivateNoteMetaSchema.safeParse({
        familyId: validUuid,
        recipientId: recipientUuid,
        transcript: "I might come home on Sunday.",
        sourceLocale: "en-IN",
        sourceType: "live-mic",
        durationSec: 12.4,
        clientRequestId: createClientRequestId(),
      }).success
    ).toBe(true);
  });

  it("rejects short invite tokens and oversized duration", () => {
    expect(
      JoinFamilyInputSchema.safeParse({
        token: "short",
        displayName: "Dadi",
      }).success
    ).toBe(false);

    expect(
      SharePrivateNoteMetaSchema.safeParse({
        familyId: validUuid,
        recipientId: recipientUuid,
        transcript: "Hello",
        sourceLocale: "en-IN",
        sourceType: "live-mic",
        durationSec: 90,
        clientRequestId: "req-12345678",
      }).success
    ).toBe(false);
  });
});

describe("Mode-aware storage disclosure & server auth guard", () => {
  it("keeps Demo tab-scoped copy distinct from Private persistent copy", () => {
    const demo = getStorageDisclosure({
      mode: "demo",
      locale: "en-IN",
      recipientLabel: "Dadi",
      hasAudio: true,
    });
    expect(demo).toContain("Demo");
    expect(demo).toContain("Cleared on reload");
    expect(demo).toContain("Includes original audio");

    const priv = getStorageDisclosure({
      mode: "private",
      locale: "en-IN",
      recipientLabel: "Dadi",
      hasAudio: true,
    });
    expect(priv).toContain("Private family");
    expect(priv).toContain("Dadi only");
    expect(priv).not.toContain("Cleared on reload");
  });

  it("rejects unauthenticated requests cleanly", async () => {
    const req = new Request("http://localhost:3000/api/family/notes");
    expect(await getAuthenticatedUserId(req)).toBeNull();
  });

  it("blocks private family API routes with 404 when feature flag is off", () => {
    const prev = process.env.NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED;
    delete process.env.NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED;
    const res = requirePrivateFamilyEnabled();
    expect(res?.status).toBe(404);
    process.env.NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED = "true";
    expect(requirePrivateFamilyEnabled()).toBeNull();
    if (prev === undefined) delete process.env.NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED;
    else process.env.NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED = prev;
  });
});

describe("Supabase migration SQL security hygiene", () => {
  const migrationPath = path.resolve(
    process.cwd(),
    "supabase/migrations/20261226000001_apna_private_family.sql"
  );
  const rollbackPath = path.resolve(
    process.cwd(),
    "supabase/rollbacks/20261226000001_apna_private_family.rollback.sql"
  );
  const legacyRollbackInMigrations = path.resolve(
    process.cwd(),
    "supabase/migrations/20261226000001_apna_private_family.rollback.sql"
  );

  it("enables RLS, atomic RPCs, triggers, grants, private bucket and external rollback", () => {
    expect(fs.existsSync(legacyRollbackInMigrations)).toBe(false);
    const sql = fs.readFileSync(migrationPath, "utf8");
    const rollback = fs.readFileSync(rollbackPath, "utf8");

    for (const table of [
      "profiles",
      "families",
      "family_members",
      "family_invitations",
      "voice_notes",
      "radio_editions",
    ]) {
      expect(sql).toContain(`alter table public.${table} enable row level security;`);
    }

    // Atomic RPCs + locked grants
    expect(sql).toContain("create or replace function public.create_family_with_owner");
    expect(sql).toContain("create or replace function public.remove_family_member");
    expect(sql).toContain("create or replace function public.mark_voice_note_read");
    expect(sql).toContain("create or replace function public.withdraw_voice_note");
    expect(sql).toContain("Cannot remove the last owner from a family");
    expect(sql).toContain("revoke all on function public.create_family_with_owner");
    expect(sql).toContain("grant execute on function public.create_family_with_owner");
    expect(sql).toContain("revoke all on function public.withdraw_voice_note");
    expect(sql).toContain("grant execute on function public.mark_voice_note_read");
    // Admin field protection & voice-note integrity triggers
    expect(sql).toContain("protect_family_member_admin_fields");
    expect(sql).toContain("validate_voice_note_integrity");
    expect(sql).toContain("Audio object path must match family and note ownership");
    expect(sql).toContain("Withdrawn notes cannot be restored");
    expect(sql).toContain("Reply parent note does not belong to this conversation");
    // No broad direct UPDATE policy on voice_notes
    expect(sql).not.toContain("voice_notes_update_sender_or_recipient");
    // Strict recipient-scoped SELECT policy
    expect(sql).toContain("auth.uid() = sender_id or auth.uid() = recipient_id");
    // Private bucket only (never public) + regex-guarded insert path
    expect(sql.replace(/\r\n/g, "\n")).toContain("'family-audio',\n  false,");
    expect(sql).toContain("^[0-9a-f-]{36}/[0-9a-f-]{36}\\.[a-z0-9]+$");
    // Safe publication rollback (no invalid DROP TABLE IF EXISTS syntax)
    expect(rollback).not.toContain("drop table if exists public.voice_notes\n");
    expect(rollback).toContain("alter publication supabase_realtime drop table public.voice_notes");
  });

  it("includes scoped Day 2.2E candidate grant revocation SQL (not yet applied)", () => {
    const grantFixPath = path.resolve(
      process.cwd(),
      "supabase/migrations/20261226000004_limit_family_table_grants.sql"
    );
    const sql = fs.readFileSync(grantFixPath, "utf8");
    expect(sql).toContain("revoke truncate, references, trigger on table");
    expect(sql).toContain("from anon, authenticated;");
    for (const table of [
      "profiles",
      "families",
      "family_members",
      "family_invitations",
      "voice_notes",
      "radio_editions",
    ]) {
      expect(sql).toContain(`public.${table}`);
    }
  });
});
