import type { SupportedLocale } from "./contracts";
import type { AppMode } from "./family-contracts";

/**
 * Mode-aware disclosure copy so Demo mode keeps honest tab-scoped language
 * while Private mode explains encrypted server persistence accurately.
 */
export function getStorageDisclosure(options: {
  mode: AppMode;
  locale: SupportedLocale;
  recipientLabel?: string;
  hasAudio: boolean;
}): string {
  const { mode, locale, recipientLabel, hasAudio } = options;
  const hi = locale === "hi-IN";

  if (mode === "demo") {
    if (hi) {
      return `डेमो · ${recipientLabel ?? "परिवार"} के लिए · सिर्फ़ इस टैब में। रीलोड पर मिटेगा।${
        hasAudio ? " मूल आवाज़ भी सुनाई देगी।" : ""
      }`;
    }
    return `Demo · ${
      recipientLabel ? "For " + recipientLabel : "This tab only"
    } · Cleared on reload${hasAudio ? " · Includes original audio" : ""}`;
  }

  if (hi) {
    return `निजी परिवार · ${recipientLabel ?? "सदस्य"} के लिए सुरक्षित सहेजा जाएगा।${
      hasAudio ? " आपकी असली रिकॉर्डिंग शामिल होगी।" : ""
    }`;
  }
  return `Private family · Saved for ${recipientLabel ?? "your recipient"} only${
    hasAudio ? " · Includes original recording" : ""
  }`;
}

/**
 * Generates a stable client request ID for idempotent retries.
 */
export function createClientRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}
