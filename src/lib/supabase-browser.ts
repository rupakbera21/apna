import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isPrivateFamilyEnabled } from "./family-contracts";

let cachedClient: SupabaseClient | null = null;

/**
 * Lazily creates the browser Supabase client ONLY when private family mode is
 * enabled and public URL/publishable key are configured.
 * Uses only the public publishable key — never privileged secrets.
 */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  if (!isPrivateFamilyEnabled()) return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (url?.endsWith(".invalid") || !url || !key) return null;

  if (!cachedClient) {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      realtime: {
        params: { eventsPerSecond: 5 },
      },
    });
  }
  return cachedClient;
}
