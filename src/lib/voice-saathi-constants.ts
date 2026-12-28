import { tunePihuClip } from "./pihu-tone";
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

// Only fixed UI copy is sent. Reuse the short clip in memory for this page.
const goodbyes = new Map<string, string>();
export function speakGoodbyeOnce(
  locale: SaathiLocale,
  onDone: () => void,
  text = SAATHI_GOODBYE[locale],
): () => void {
  const controller = new AbortController();
  const key = locale + text;
  let audio: HTMLAudioElement | undefined;
  let finished = false;
  const finish = (notify = true) => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    controller.abort();
    if (audio) {
      audio.onended = audio.onerror = null;
      audio.pause();
      audio.removeAttribute("src");
    }
    if (notify) onDone();
  };
  let timer = setTimeout(() => finish(), 4000);
  const textOnly = () => {
    if (finished) return;
    clearTimeout(timer);
    timer = setTimeout(() => finish(), 2200);
  };
  void (async () => {
    let clip = goodbyes.get(key);
    if (!clip) {
      const response = await fetch("/api/narrate", {
        method: "POST", signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actorId: "pihu", languageCode: locale, text }),
      });
      if (!response.ok) return textOnly();
      const result = await response.json();
      if (finished) return;
      if (result.speaker !== "aparna_hi_kyc" || !result.audioBase64?.startsWith("UklGR")) return textOnly();
      clip = "data:audio/wav;base64," + result.audioBase64;
      goodbyes.set(key, clip);
    }
    if (finished) return;
    clearTimeout(timer);
    timer = setTimeout(() => finish(), 9000);
    audio = new Audio(clip);
    tunePihuClip(audio);
    audio.onended = () => finish();
    audio.onerror = textOnly;
    await audio.play();
  })().catch(textOnly);
  return () => finish(false);
}
