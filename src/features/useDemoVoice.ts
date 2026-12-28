import { useEffect, useRef, useState } from "react";
import { demoVoiceFamily } from "@/lib/voice-profiles";
import type { SupportedLocale } from "@/lib/languages";

// Only public, fictional welcome lines. Never send profile or recorded content.
export function useDemoVoice() {
  const [state, set] = useState<"idle" | "loading" | "playing" | "error">(
    "idle",
  );
  const current = useRef<AbortController | null>(null);
  const clips = useRef(new Map<string, string>());
  useEffect(() => () => current.current?.abort(), []);
  function stop() {
    current.current?.abort();
    current.current = null;
    set("idle");
  }
  async function play(
    text: string,
    languageCode: SupportedLocale,
    family: string,
  ) {
    stop();
    const request = new AbortController();
    current.current = request;
    const { signal } = request;
    const key = JSON.stringify([text, languageCode, family]);
    const audio = new Audio();
    const timer = window.setTimeout(() => {
      request.abort();
      set("error");
    }, 12000);
    signal.onabort = () => {
      clearTimeout(timer);
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    };
    set("loading");
    try {
      let url = clips.current.get(key);
      if (!url) {
        const response = await fetch("/api/narrate", {
          method: "POST",
          signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            languageCode,
            voiceFamily: demoVoiceFamily(family),
            actorId: "dadi",
            deliveryTone: "everyday",
            isMixedSource: false,
          }),
        });
        if (!response.ok) throw Error();
        const data = await response.json();
        if (!data.audioBase64) throw Error();
        url =
          "data:" +
          (data.mimeType || "audio/wav") +
          ";base64," +
          data.audioBase64;
        if (signal.aborted) return;
        clips.current.set(key, url);
      }
      audio.src = url;
      audio.onended = () => {
        if (!signal.aborted) set("idle");
      };
      audio.onerror = () => {
        if (!signal.aborted) {
          clips.current.delete(key);
          set("error");
        }
      };
      await audio.play();
      if (!signal.aborted) set("playing");
    } catch {
      if (!signal.aborted) set("error");
    } finally {
      clearTimeout(timer);
    }
  }
  return { state, play, stop };
}
