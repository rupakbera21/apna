import { createHash, randomBytes } from "node:crypto";

/**
 * Generates a cryptographically strong single-use invitation token.
 * Only the SHA-256 hash is persisted in PostgreSQL; the raw token is returned
 * once to the family owner to share via a copyable invite link.
 */
export function generateInvitationToken(): {
  rawToken: string;
  tokenHash: string;
} {
  const rawToken = randomBytes(24).toString("base64url");
  return { rawToken, tokenHash: hashInvitationToken(rawToken) };
}

export function hashInvitationToken(rawToken: string): string {
  return createHash("sha256").update(rawToken.trim()).digest("hex");
}

export function buildExpiryIso(hoursFromNow: number): string {
  const clamped = Math.max(1, Math.min(168, Math.floor(hoursFromNow)));
  return new Date(Date.now() + clamped * 3_600_000).toISOString();
}
