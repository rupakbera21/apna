"use client";
import { useState, useEffect, useRef } from "react";
import { refineClipWithDictate } from "@/lib/transcription";
import type { SupportedLocale } from "@/lib/contracts";
import { suggestBreaks } from "@/lib/virasat";

export function VoiceLines({
  clip,
  locale,
  text,
  apply,
}: {
  clip: Blob;
  locale: SupportedLocale;
  text: string;
  apply: (next: string) => void;
}) {
  const hi = locale === "hi-IN";
  const [busy, setBusy] = useState(false),
    [result, setResult] = useState<string | null>(null),
    [notice, setNotice] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function suggest() {
    if (controller.current) return;
    const request = new AbortController();
    controller.current = request;
    setBusy(true);
    setNotice("");
    const r = await refineClipWithDictate(clip, locale, request.signal);
    if (request.signal.aborted) return;
    controller.current = null;
    setBusy(false);
    const next = !r.error && r.text && suggestBreaks(text, r.text);
    if (next) setResult(next);
    else
      setNotice(
        r.error ||
          (hi
            ? "पंक्तियाँ खुद अलग करें। आपके शब्द सुरक्षित हैं।"
            : "No reliable line breaks found. Your words are unchanged. Use Enter to split lines."),
      );
  }
  return (
    <section className="virasat-review">
      <strong>
        {hi ? "विरासत · बोलकर लिखें" : "Virasat · From your voice"}
      </strong>
      {result ? (
        <>
          <p style={{ whiteSpace: "pre-wrap" }}>{result}</p>
          <button
            type="button"
            className="apna-btn-primary"
            onClick={() => apply(result)}
          >
            {hi ? "ये पंक्तियाँ रखें" : "Use these line breaks"}
          </button>
          <button
            type="button"
            className="apna-text-link"
            onClick={() => setResult(null)}
          >
            {hi ? "मूल रखें" : "Keep my text"}
          </button>
        </>
      ) : (
        <>
          <small>
            {hi
              ? "पंक्तियाँ सुझाने के लिए यह रिकॉर्डिंग Sarvam Dictate को भेजें। शब्द नहीं बदलेंगे।"
              : "Send this recording to Sarvam Dictate for suggested line breaks. Only spacing can change."}
          </small>
          <button
            type="button"
            className="apna-btn-secondary"
            disabled={busy}
            onClick={suggest}
          >
            {busy
              ? hi
                ? "जाँच रहे हैं…"
                : "Checking…"
              : hi
                ? "पंक्तियाँ सुझाएँ"
                : "Suggest line breaks"}
          </button>
        </>
      )}
      {notice && <small role="status">{notice}</small>}
    </section>
  );
}
