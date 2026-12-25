import { extensionForMimeType } from "./audio";
import type { SupportedLocale } from "./contracts";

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
        const languageCode: SupportedLocale = result.languageCode === "hi-IN" || result.languageCode === "en-IN"
          ? result.languageCode : locale;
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
