import { NextResponse } from "next/server";
import { isPrivateFamilyEnabled } from "@/lib/family-contracts";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/server/sarvam/security";

export function requirePrivateFamilyEnabled(): NextResponse | null {
  if (!isPrivateFamilyEnabled()) {
    return NextResponse.json(
      {
        error: "Private family mode is currently disabled.",
        code: "CONFIG_MISSING",
        retryable: false,
      },
      { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
  return null;
}

export class SupabaseConfigError extends Error {
  public readonly status = 503;
  constructor(message = "Private family storage is not configured on this server.") {
    super(message);
    this.name = "SupabaseConfigError";
  }
}

export function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !publishableKey || !secretKey) {
    return null;
  }
  return { url, publishableKey, secretKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

export function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const match = header.match(/^Bearer\s+([^\s]+)$/i);
  return match ? match[1] : null;
}

/**
 * Verifies the caller's Supabase Auth JWT server-side via `/auth/v1/user`.
 * Never trusts client-supplied senderId or demo actor IDs.
 */
export async function getAuthenticatedUserId(request: Request): Promise<string | null> {
  const token = extractBearerToken(request);
  const cfg = getSupabaseConfig();
  if (!token || !cfg) return null;

  try {
    const res = await fetch(`${cfg.url}/auth/v1/user`, {
      headers: {
        apikey: cfg.publishableKey,
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { id?: unknown };
    return typeof data.id === "string" && data.id.length > 0 ? data.id : null;
  } catch {
    return null;
  }
}

/**
 * Executes a Supabase REST/Storage request with the caller's JWT so RLS
 * policies enforce every access control rule.
 */
export async function supabaseUserFetch(
  path: string,
  jwt: string,
  init: RequestInit = {}
): Promise<Response> {
  const cfg = getSupabaseConfig();
  if (!cfg) throw new SupabaseConfigError();
  const headers = new Headers(init.headers);
  headers.set("apikey", cfg.publishableKey);
  headers.set("Authorization", `Bearer ${jwt}`);
  return fetch(`${cfg.url}${path}`, { ...init, headers, cache: "no-store" });
}

/**
 * Server-only privileged fetch for strictly controlled operations such as
 * orphan cleanup or short-lived signed URLs AFTER caller auth is verified.
 */
export async function supabaseServiceFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const cfg = getSupabaseConfig();
  if (!cfg) throw new SupabaseConfigError();
  const headers = new Headers(init.headers);
  headers.set("apikey", cfg.secretKey);
  headers.set("Authorization", `Bearer ${cfg.secretKey}`);
  return fetch(`${cfg.url}${path}`, { ...init, headers, cache: "no-store" });
}
