"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Pause, Play, RefreshCw, Send, Sparkles, Users } from "lucide-react";
import type { ActorId, FamilyMember } from "@/lib/contracts";
import { SHARMA_MEMBERS, formatClock } from "@/lib/sample-data";
import { FamilyAvatar } from "@/components/FamilyAvatar";
import { ProcessingWave } from "@/components/MotionPrimitives";
import { WaveformBars } from "@/components/WaveformBars";
import { hasUncertainty, reviewableEnding } from "@/lib/transcript-review";
import { refineClipWithDictate } from "@/lib/transcription";
import { suggestedRecipient } from "@/lib/selection";
import type { DraftCapture } from "./RecordView";

interface ReviewViewProps {
  member: FamilyMember;
  draft: DraftCapture;
  replyTo?: ActorId;
  retrying: boolean;
  onBack: () => void;
  onRecordAgain: () => void;
  onRetryTranscribe: () => void;
  onShare: (editedTranscript: string, recipient: ActorId) => void;
}

export function ReviewView({
  member,
  draft,
  replyTo,
  retrying,
  onBack,
  onRecordAgain,
  onRetryTranscribe,
  onShare,
}: ReviewViewProps) {
  const hindi = member.locale === "hi-IN";
  const [edited, setEdited] = useState<string | null>(null);
  const text = edited ?? draft.transcript;
  const [choice, setChoice] = useState<ActorId | undefined>();
  const recipient = replyTo ?? choice ?? suggestedRecipient(text, member.id);
  const locked = retrying;
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const dictateAbortRef = useRef<AbortController | null>(null);
  const [refining, setRefining] = useState(false);
  const [refinedText, setRefinedText] = useState<string | null>(null);
  const [refineError, setRefineError] = useState<string | null>(null);
  const [appliedRefined, setAppliedRefined] = useState(false);
  const [beforeRefineSnapshot, setBeforeRefineSnapshot] = useState<string | null>(null);

  useEffect(() => {
    const audioEl = audioRef.current;
    return () => {
      if (audioEl) {
        audioEl.pause();
      }
      dictateAbortRef.current?.abort();
    };
  }, []);

  const handleRefineTranscript = async () => {
    if (!draft.blob || refining || locked) return;
    // Reuse cached refined text without repeating the API call.
    if (refinedText) {
      setRefineError(null);
      return;
    }
    dictateAbortRef.current?.abort();
    const controller = new AbortController();
    dictateAbortRef.current = controller;
    setRefining(true);
    setRefineError(null);
    const names = Object.values(SHARMA_MEMBERS).flatMap((m) => [m.name, m.hindiName]);
    const result = await refineClipWithDictate(
      draft.blob,
      draft.languageCode,
      controller.signal,
      names
    );
    if (controller.signal.aborted) return;
    setRefining(false);
    if (result.error || !result.text) {
      setRefineError(
        result.error ??
          (hindi ? "पाठ साफ़ नहीं हो पाया। फिर कोशिश करें।" : "Couldn’t refine the transcript. Try again.")
      );
      return;
    }
    setRefinedText(result.text);
  };

  const isEdited =
    Boolean(draft.originalTranscript) &&
    text.trim() !== draft.originalTranscript.trim();
  const suggestion = draft.source === "live-mic" && draft.audioUrl
    ? reviewableEnding(draft.originalTranscript)
    : null;
  const canTrim = suggestion && text === draft.originalTranscript;
  const [trimmed, setTrimmed] = useState(false);
  const [playFailed, setPlayFailed] = useState(false);

  const togglePlayOriginal = () => {
    const audio = audioRef.current;
    if (!audio) return;
    setPlayFailed(false);
    if (audio.paused) {
      void audio.play().catch((error) => {
        if (error?.name !== "AbortError") setPlayFailed(true);
      });
    } else {
      audio.pause();
    }
  };

  return (
    <div className="apna-content no-nav apna-trans-forward">
      <header className="apna-subpage-header">
        <button
          type="button"
          className="apna-icon-btn"
          aria-label={hindi ? "वापस जाएँ" : "Back to recorder"}
          disabled={locked}
          onClick={onBack}
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="apna-subpage-title">{hindi ? "अपना जवाब जाँचें" : "Check your update"}</h1>
        <span aria-hidden="true" />
      </header>

      <h2 className="apna-heading">{hindi ? "जवाब भेजें?" : "Ready to share?"}</h2>

      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <FamilyAvatar member={member} size={50} />
        <div>
          <p className="apna-person-name" style={{ fontSize: "16px" }}>
            {hindi ? member.hindiName : member.name}
          </p>
          <p className="apna-muted" style={{ fontSize: "13px" }}>
            {draft.source === "live-mic"
              ? (hindi ? "मूल रिकॉर्डिंग" : "Original recording")
              : draft.source === "sample"
                ? (hindi ? "उदाहरण" : "Labelled sample note")
                : (hindi ? "लिखा हुआ जवाब" : "Typed note")}
            {draft.audioUrl && ` · ${formatClock(draft.durationSec)}`}
          </p>
        </div>
      </div>

      {draft.audioUrl ? (
        <div className="apna-clip-card">
          <audio
            ref={audioRef}
            src={draft.audioUrl}
            preload="metadata"
            onPlaying={() => { setPlayFailed(false); setIsPlaying(true); }}
            onPause={() => setIsPlaying(false)}
            onError={() => { setIsPlaying(false); setPlayFailed(true); }}
            onEnded={() => setIsPlaying(false)}
          />
          <button
            type="button"
            className="apna-play-circle"
            style={{ width: "44px", height: "44px" }}
            aria-label={hindi ? (isPlaying ? "रोकें" : "अपनी आवाज़ सुनें") : isPlaying ? "Pause original clip" : "Play original clip"}
            onClick={togglePlayOriginal}
          >
            {isPlaying ? <Pause size={18} /> : <Play size={18} fill="currentColor" />}
          </button>
          <div style={{ flex: 1 }}>
            <p style={{ margin: 0, fontWeight: 600, fontSize: "14px" }}>
              {hindi ? "अपनी आवाज़ सुनें" : "Play your original clip"}
            </p>
            <p className="apna-muted" style={{ fontSize: "12px" }}>
              {formatClock(draft.durationSec)} · {hindi ? "सिर्फ़ इस टैब में" : "Stored in this browser tab only"}
            </p>
          </div>
        </div>
      ) : (
        <WaveformBars active={false} />
      )}

      {playFailed && (
        <div role="alert" className="apna-error-callout">
          {hindi ? "आवाज़ नहीं चली। दोबारा चलाएँ या फिर से रिकॉर्ड करें।" : "Couldn’t play the clip. Tap play again or record a new note."}
        </div>
      )}

      {draft.transcribeError && (
        <div className="apna-error-callout" role="alert">
          <p style={{ margin: "0 0 8px" }}>{draft.transcribeError}</p>
          {draft.blob && (
            <button
              type="button"
              className="apna-btn-secondary"
              style={{ minHeight: "40px", fontSize: "14px" }}
              onClick={() => { if (!text.trim()) setEdited(null); onRetryTranscribe(); }}
            >
              <RefreshCw size={15} />
              {hindi ? "फिर से कोशिश करें" : "Retry transcription"}
            </button>
          )}
        </div>
      )}

      <div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            marginBottom: "6px",
          }}
        >
          <label
            htmlFor="review-transcript"
            style={{ fontSize: "14px", fontWeight: 600 }}
          >
            {hindi ? "आपका जवाब" : "Transcript"}
          </label>
          {isEdited && (
            <span style={{ fontSize: "12px", color: "var(--record)", fontWeight: 600 }}>
              {hindi ? "बदला हुआ पाठ" : "Edited from original speech"}
            </span>
          )}
        </div>
        <textarea
          id="review-transcript"
          className="apna-textarea"
          value={text}
          placeholder={hindi ? "भेजने से पहले पढ़ें या बदलें…" : "Check or edit your words before sharing…"}
          maxLength={2000}
          onChange={(e) => { setTrimmed(false); setEdited(e.target.value); }}
        />
      </div>

      {draft.blob && draft.source === "live-mic" && (
        <div style={{ display: "grid", gap: "10px" }}>
          {!refinedText && !appliedRefined && (
            <button
              type="button"
              className="apna-btn-secondary"
              disabled={locked || refining}
              onClick={() => void handleRefineTranscript()}
            >
              <Sparkles size={16} />
              {refining
                ? hindi
                  ? "पाठ साफ़ हो रहा है…"
                  : "Refining transcript…"
                : hindi
                  ? "पाठ साफ़ करें"
                  : "Refine transcript"}
            </button>
          )}

          {refineError && (
            <div className="apna-error-callout" role="alert">
              <p style={{ margin: "0 0 8px" }}>{refineError}</p>
              <button
                type="button"
                className="apna-text-link"
                onClick={() => void handleRefineTranscript()}
              >
                {hindi ? "फिर से कोशिश करें" : "Retry refinement"}
              </button>
            </div>
          )}

          {refinedText && !appliedRefined && (
            <div className="apna-callout" style={{ display: "grid", gap: "8px" }} role="status">
              <strong style={{ fontSize: "13px" }}>
                {refinedText.trim() === text.trim()
                  ? hindi
                    ? "आपका पाठ पहले से साफ़ है।"
                    : "Your transcript already looks clean."
                  : hindi
                    ? "सुधरा हुआ पाठ देखें"
                    : "Compare original and refined text"}
              </strong>
              {refinedText.trim() !== text.trim() && (
                <>
                  <div style={{ fontSize: "13px", color: "var(--ink-muted)" }}>
                    <strong>{hindi ? "मूल:" : "Original:"}</strong> {text}
                  </div>
                  <div style={{ fontSize: "14px", color: "var(--ink)" }}>
                    <strong>{hindi ? "सुधरा हुआ:" : "Refined:"}</strong> {refinedText}
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
                    <button
                      type="button"
                      className="apna-btn-primary"
                      style={{ minHeight: "40px", fontSize: "14px", width: "auto", padding: "0 16px" }}
                      onClick={() => {
                        setBeforeRefineSnapshot(text);
                        setEdited(refinedText);
                        setTrimmed(false);
                        setAppliedRefined(true);
                      }}
                    >
                      {hindi ? "यह पाठ अपनाएँ" : "Use refined text"}
                    </button>
                    <button
                      type="button"
                      className="apna-text-link"
                      onClick={() => setRefinedText(null)}
                    >
                      {hindi ? "मूल पाठ रखें" : "Keep original"}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {appliedRefined && beforeRefineSnapshot !== null && (
            <div className="apna-callout" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }} role="status">
              <span style={{ fontSize: "13px" }}>
                {hindi ? "सुधरा हुआ पाठ लागू है। मूल आवाज़ सुरक्षित है।" : "Refined text applied. Original audio unchanged."}
              </span>
              <button
                type="button"
                className="apna-btn-danger-link"
                onClick={() => {
                  setEdited(beforeRefineSnapshot);
                  setAppliedRefined(false);
                  setBeforeRefineSnapshot(null);
                }}
              >
                {hindi ? "मूल पाठ वापस लाएँ" : "Restore original"}
              </button>
            </div>
          )}
        </div>
      )}

      {suggestion && (canTrim || trimmed) ? (
        <div className="apna-callout">
          <div role="status">
            {trimmed
              ? (hindi ? "आखिरी वाक्य हटा दिया। मूल रिकॉर्डिंग सुरक्षित है।" : "Last sentence removed. Your recording is unchanged.")
              : (hindi ? "रिकॉर्डिंग के अंत में ये शब्द हैं?" : "Did the recording end with these words?")}
            {!trimmed && <strong> “{suggestion.ending}”</strong>}
          </div>
          <button
            type="button"
            className="apna-btn-danger-link"
            disabled={locked}
            onClick={() => {
              setEdited(trimmed ? null : suggestion.before);
              setTrimmed(!trimmed);
            }}
          >
            {trimmed
              ? (hindi ? "वापस लाएँ" : "Undo removal")
              : (hindi ? "आखिरी वाक्य हटाएँ" : "Remove last sentence")}
          </button>
        </div>
      ) : hasUncertainty(text) && (
        <div className="apna-callout">
          {hindi ? "कृपया जाँच लें कि क्या अभी तय नहीं हुआ है।" : "Check which details are still uncertain before sharing."}
        </div>
      )}

      {!replyTo && (
        <label className="apna-muted">
          {hindi ? "किसे भेजें?" : "Who is this for?"}
          <select className="apna-textarea" style={{ minHeight: 46, marginTop: 6 }}
            disabled={locked} value={recipient ?? ""}
            onChange={e => setChoice(e.target.value as ActorId)}>
            <option disabled value="">{hindi ? "सदस्य चुनें" : "Choose a family member"}</option>
            {Object.values(SHARMA_MEMBERS).filter(m => m.id !== member.id).map(m =>
              <option key={m.id} value={m.id}>{hindi ? m.hindiName : m.name}</option>
            )}
          </select>
        </label>
      )}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          color: "var(--ink-muted)",
          fontSize: "14px",
        }}
      >
        <Users size={18} />
        <span>
          {hindi
            ? `डेमो · ${recipient ? SHARMA_MEMBERS[recipient].hindiName : "परिवार"} के लिए · सिर्फ़ इस टैब में। रीलोड पर मिटेगा।`
            : `Demo · ${recipient ? "For " + SHARMA_MEMBERS[recipient].name : "This tab only"} · Cleared on reload`}
          {draft.audioUrl && (hindi ? " मूल आवाज़ भी सुनाई देगी।" : " · Includes original audio")}
        </span>
      </div>

      {locked && (
        <div style={{ display: "flex", justifyContent: "center" }}>
          <ProcessingWave label={hindi ? "कृपया रुकें…" : "Listening again…"} />
        </div>
      )}

      <button
        type="button"
        className="apna-btn-primary"
        disabled={locked || !recipient || !text.trim() || text.trim().length > 2000}
        onClick={() => recipient && onShare(text.trim(), recipient)}
      >
        <Send size={18} />
        {hindi ? "सिर्फ़ जवाब भेजें" : "Share & open radio"}
      </button>

      <div style={{ textAlign: "center" }}>
        <button
          type="button"
          className="apna-btn-danger-link"
          disabled={locked}
          onClick={onRecordAgain}
        >
          {hindi ? "फिर से रिकॉर्ड करें" : "Record again"}
        </button>
      </div>
    </div>
  );
}
