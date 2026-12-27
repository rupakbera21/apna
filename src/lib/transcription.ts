import { extensionForMimeType } from "./audio";
import type { SupportedLocale } from "./contracts";
import { normalizeLocaleTag } from "./languages";

export async function transcribeClip(blob: Blob, locale: SupportedLocale, signal: AbortSignal) {
  const form = new FormData();
  form.append("file", blob, "note." + extensionForMimeType(blob.type));
  form.append("language_code", locale);
  const request = new AbortController();
  const stop = () => request.abort();
  signal.addEventListener("abort", stop, { once: true });
  const timeout = setTimeout(stop, 45_000);
  try {
    const response = await fetch("/api/notes/transcribe", { method: "POST", body: form, signal: request.signal });
    if (response.ok) {
      const result = await response.json();
      if (typeof result.transcript === "string" && result.transcript.trim()) {
        const languageCode: SupportedLocale =
          normalizeLocaleTag(result.languageCode) ?? locale;
        return {
          transcript: result.transcript.trim() as string,
          originalTranscript: result.transcript.trim() as string,
          languageCode,
          isLiveTranscript: Boolean(result.isLive),
          sttModelId: result.modelId as string | undefined,
          transcribeError: undefined,
        };
      }
    }
  } catch {
    // Keep the clip editable on offline, non-JSON and empty responses.
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", stop);
  }
  return {
    transcript: "", originalTranscript: "", languageCode: locale, isLiveTranscript: false,
    transcribeError: locale === "hi-IN"
      ? "रिकॉर्डिंग यहीं है। फिर से कोशिश करें या अपना जवाब लिखें।"
      : "Your clip is still here. Retry transcription or type your words below.",
  };
}

export interface DictateRefinementResult {
  transcript: string;
  text: string;
  languageCode: SupportedLocale;
  modelId?: string;
  isLive: boolean;
  error?: string;
}

export async function refineClipWithDictate(
  blob: Blob,
  locale: SupportedLocale,
  signal: AbortSignal,
  memberNames: string[] = []
): Promise<DictateRefinementResult> {
  const form = new FormData();
  form.append("file", blob, "note." + extensionForMimeType(blob.type));
  form.append("language_code", locale);
  if (memberNames.length > 0) {
    form.append("family_members", JSON.stringify(memberNames));
  }

  const request = new AbortController();
  const stop = () => request.abort();
  signal.addEventListener("abort", stop, { once: true });
  const timeout = setTimeout(stop, 45_000);
  try {
    const response = await fetch("/api/notes/dictate", {
      method: "POST",
      body: form,
      signal: request.signal,
    });
    if (response.ok) {
      const result = await response.json();
      // An HTTP success can still be an unfinished, raw transcript.
      if (result.degraded != null && result.degraded !== false) {
        return {
          transcript: "", text: "", languageCode: locale, isLive: false,
          error: locale === "hi-IN"
            ? "पाठ साफ़ नहीं हो पाया। आपका जवाब सुरक्षित है। फिर कोशिश करें।"
            : "Refinement didn’t finish. Your text is unchanged. Try again.",
        };
      }
      if (typeof result.text === "string" && result.text.trim() && result.text.trim().length <= 2000) {
        const languageCode: SupportedLocale =
          result.languageCode === "hi-IN" || result.languageCode === "en-IN"
            ? result.languageCode
            : locale;
        return {
          transcript:
            typeof result.transcript === "string"
              ? result.transcript.trim()
              : result.text.trim(),
          text: result.text.trim(),
          languageCode,
          modelId:
            typeof result.modelId === "string" ? result.modelId : undefined,
          isLive: Boolean(result.isLive),
        };
      }
    }
  } catch {
    // Keep original clip and user edits intact on offline/timeout/invalid responses.
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", stop);
  }
  return {
    transcript: "",
    text: "",
    languageCode: locale,
    isLive: false,
    error:
      locale === "hi-IN"
        ? "पाठ साफ़ नहीं हो पाया। आपकी रिकॉर्डिंग सुरक्षित है — फिर कोशिश करें।"
        : "Couldn’t refine the transcript right now. Your recording is safe to retry.",
  };
}
