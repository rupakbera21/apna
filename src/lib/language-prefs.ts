import { isSupportedLocale, type SupportedLocale } from "./languages";

const STORAGE_PREFIX = "apna.lang.v1";

export interface ScopedLanguagePrefs {
  version: 1;
  displayLocale: SupportedLocale;
  listeningLocale: SupportedLocale;
  captureLocale: SupportedLocale | "auto";
}

function buildKey(familyId: string, actorId: string): string {
  return `${STORAGE_PREFIX}:${familyId}:${actorId}`;
}

export function loadLanguagePrefs(
  familyId: string,
  actorId: string,
  fallbackLocale: SupportedLocale
): ScopedLanguagePrefs {
  const defaults: ScopedLanguagePrefs = {
    version: 1,
    displayLocale: fallbackLocale,
    listeningLocale: fallbackLocale,
    captureLocale: fallbackLocale,
  };
  if (typeof window === "undefined") return defaults;
  try {
    const raw = window.localStorage.getItem(buildKey(familyId, actorId));
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<ScopedLanguagePrefs>;
    if (!parsed || parsed.version !== 1) return defaults;
    const displayLocale = isSupportedLocale(parsed.displayLocale)
      ? parsed.displayLocale
      : fallbackLocale;
    const listeningLocale = isSupportedLocale(parsed.listeningLocale)
      ? parsed.listeningLocale
      : displayLocale;
    const captureLocale =
      parsed.captureLocale === "auto"
        ? "auto"
        : isSupportedLocale(parsed.captureLocale)
          ? parsed.captureLocale
          : displayLocale;
    return {
      version: 1,
      displayLocale,
      listeningLocale,
      captureLocale,
    };
  } catch {
    return defaults;
  }
}

export function saveLanguagePrefs(
  familyId: string,
  actorId: string,
  prefs: ScopedLanguagePrefs
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(buildKey(familyId, actorId), JSON.stringify(prefs));
  } catch {
    // Storage quota or privacy mode — fail silently without breaking UI
  }
}

export function clearLanguagePrefs(familyId: string, actorId?: string): void {
  if (typeof window === "undefined") return;
  try {
    if (actorId) {
      window.localStorage.removeItem(buildKey(familyId, actorId));
      return;
    }
    const prefix = `${STORAGE_PREFIX}:${familyId}:`;
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k?.startsWith(prefix)) toRemove.push(k);
    }
    for (const k of toRemove) window.localStorage.removeItem(k);
  } catch {
    // Ignore storage errors
  }
}
