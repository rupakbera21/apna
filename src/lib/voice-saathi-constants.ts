import type { SupportedLocale } from "./contracts";

export type SaathiLocale = "hi-IN" | "en-IN";

// Keep the two supported live speech languages independent of display, Radio and recording preferences.
export function resolveSaathiLocale(locale: SupportedLocale, isDadi: boolean): SaathiLocale {
  if (locale === "hi-IN" || locale === "en-IN") return locale;
  return isDadi ? "hi-IN" : "en-IN";
}

export const SAATHI_IDLE_TIMEOUT_MS = 60_000;
export const SAATHI_SAFETY_CAP_MS = 110_000;
export const SAATHI_CONNECT_TIMEOUT_SECONDS = 10;

export const SAATHI_LANGUAGE_NAME: Record<SaathiLocale, "Hindi" | "English"> = {
  "hi-IN": "Hindi",
  "en-IN": "English",
};

export const SAATHI_GREETINGS: Record<SaathiLocale, string> = {
  "hi-IN": "हाय, मैं पीहू हूँ। घर की खबर सुनें?",
  "en-IN": "Hey, it’s Pihu! Want to hear what’s new at home?",
};

export function getPihuGreeting(locale: SaathiLocale, senior = false): string {
  if (!senior) return SAATHI_GREETINGS[locale];
  return locale === "hi-IN"
    ? "नमस्ते जी, मैं पीहू हूँ। आपको घर की खबर सुनाऊँ?"
    : "Namaste, it’s Pihu. Shall I read you the family news?";
}

export const SAATHI_GOODBYE: Record<SaathiLocale, string> = {
  "hi-IN": "दादी, अभी मैं चलती हूँ। जब मन हो, फिर से बात कीजिए।",
  "en-IN": "I’ll stop here for now. I’m here whenever you want to talk.",
};

export function getSaathiGoodbye(locale: SaathiLocale, isDadi: boolean): string {
  if (locale === "hi-IN") {
    return isDadi
      ? SAATHI_GOODBYE["hi-IN"]
      : "अभी मैं चलती हूँ। जब मन हो, फिर से बात कीजिए।";
  }
  return SAATHI_GOODBYE["en-IN"];
}

export function getListeningLabel(locale: SaathiLocale, isSharmaDadi: boolean): string {
  if (locale === "hi-IN" && !isSharmaDadi) return "आप बोलिए";
  return SAATHI_STATUS_LABELS[locale].listening;
}

export const SAATHI_STATUS_LABELS = {
  "hi-IN": {
    connecting: "जुड़ रहा है…",
    listening: "आप बोलिए, दादी",
    thinking: "समझ रही हूँ…",
    responding: "पीहू बोल रही है",
    muted: "माइक बंद है",
    stopping: "बंद हो रहा है…",
    ended: "बातचीत समाप्त",
  },
  "en-IN": {
    connecting: "Connecting…",
    listening: "I’m listening",
    thinking: "Understanding…",
    responding: "Pihu is speaking",
    muted: "Microphone muted",
    stopping: "Stopping…",
    ended: "Conversation ended",
  },
} as const;

/**
 * Plays the short localized farewell once via browser speechSynthesis when
 * available. Cancels cleanly via the returned cancel function. Never throws.
 */
export function speakGoodbyeOnce(
  locale: SaathiLocale,
  onDone: () => void,
  textOverride?: string
): () => void {
  let finished = false;
  let fallback: ReturnType<typeof setTimeout> | undefined;
  // Retain readable text if synthesis is missing or no voice is installed.
  const showText = () => {
    if (!finished && !fallback) fallback = setTimeout(finish, 1800);
  };
  const finish = () => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    clearTimeout(fallback);
    onDone();
  };

  const timer = setTimeout(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel errors
      }
    }
    finish();
  }, 5_000);

  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    showText();
    return () => {
      clearTimeout(timer);
      clearTimeout(fallback);
    };
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(textOverride ?? SAATHI_GOODBYE[locale]);
    utter.lang = locale;
    utter.rate = 0.96;
    utter.onend = finish;
    utter.onerror = showText;
    synth.speak(utter);
    return () => {
      finished = true;
      clearTimeout(timer);
      clearTimeout(fallback);
      try {
        synth.cancel();
      } catch {
        // Ignore cancel errors
      }
    };
  } catch {
    showText();
    return () => {
      clearTimeout(timer);
      clearTimeout(fallback);
    };
  }
}
