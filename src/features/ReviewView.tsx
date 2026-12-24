"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Pause, Play, RefreshCw, Send, Users } from "lucide-react";
import type { FamilyMember } from "@/lib/contracts";
import { SANDBOX_FAMILY_NAME, formatClock } from "@/lib/sample-data";
import { FamilyAvatar } from "@/components/FamilyAvatar";
import { WaveformBars } from "@/components/WaveformBars";
import type { DraftCapture } from "./RecordView";

interface ReviewViewProps {
  member: FamilyMember;
  draft: DraftCapture;
  isSubmitting: boolean;
  submitError: string | null;
  onBack: () => void;
  onRecordAgain: () => void;
  onRetryTranscribe: () => void;
  onShare: (editedTranscript: string) => void;
}

export function ReviewView({
  member,
  draft,
  isSubmitting,
  submitError,
  onBack,
  onRecordAgain,
  onRetryTranscribe,
  onShare,
}: ReviewViewProps) {
  const [text, setText] = useState(draft.transcript);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setText(draft.transcript);
  }, [draft.transcript]);

  useEffect(() => {
    const audioEl = audioRef.current;
    return () => {
      if (audioEl) {
        audioEl.pause();
      }
    };
  }, []);

  const isEdited =
    Boolean(draft.originalTranscript) &&
    text.trim() !== draft.originalTranscript.trim();
  const hasTentativeWord = /\b(might|maybe|not confirmed|isn['’]t confirmed|pending|शायद|पक्का नहीं)\b/i.test(
    text
  );

  const togglePlayOriginal = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  return (
    <div className="apna-content no-nav">
      <header className="apna-subpage-header">
        <button
          type="button"
          className="apna-icon-btn"
          aria-label="Back to recorder"
          disabled={isSubmitting}
          onClick={onBack}
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="apna-subpage-title">Check your update</h1>
        <span aria-hidden="true" />
      </header>

      <h2 className="apna-heading">Ready to share?</h2>

      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <FamilyAvatar member={member} size={50} />
        <div>
          <p className="apna-person-name" style={{ fontSize: "16px" }}>
            {member.name}
          </p>
          <p className="apna-muted" style={{ fontSize: "13px" }}>
            {draft.source === "live-mic"
              ? "Original recording"
              : draft.source === "sample"
                ? "Labelled sample note"
                : "Typed note"}{" "}
            · {draft.languageCode === "hi-IN" ? "Hindi" : "English"} ·{" "}
            {draft.durationSec} sec
            {draft.isLiveTranscript && draft.sttModelId
              ? ` · ${draft.sttModelId}`
              : ""}
          </p>
        </div>
      </div>

      {draft.audioUrl ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            padding: "10px 14px",
            borderRadius: "14px",
            border: "1px solid var(--rule)",
            background: "var(--paper-elevated)",
          }}
        >
          <audio
            ref={audioRef}
            src={draft.audioUrl}
            preload="metadata"
            onEnded={() => setIsPlaying(false)}
          />
          <button
            type="button"
            className="apna-play-circle"
            style={{ width: "44px", height: "44px" }}
            aria-label={isPlaying ? "Pause original clip" : "Play original clip"}
            onClick={togglePlayOriginal}
          >
            {isPlaying ? <Pause size={18} /> : <Play size={18} fill="currentColor" />}
          </button>
          <div style={{ flex: 1 }}>
            <p style={{ margin: 0, fontWeight: 600, fontSize: "14px" }}>
              Play your original clip
            </p>
            <p className="apna-muted" style={{ fontSize: "12px" }}>
              {formatClock(draft.durationSec)} · Stored in this browser tab only
            </p>
          </div>
        </div>
      ) : (
        <WaveformBars active={false} />
      )}

      {draft.transcribeError && (
        <div className="apna-error-callout" role="alert">
          <p style={{ margin: "0 0 8px" }}>{draft.transcribeError}</p>
          {draft.blob && (
            <button
              type="button"
              className="apna-btn-secondary"
              style={{ minHeight: "40px", fontSize: "14px" }}
              onClick={onRetryTranscribe}
            >
              <RefreshCw size={15} />
              Retry transcription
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
            Transcript
          </label>
          {isEdited && (
            <span style={{ fontSize: "12px", color: "var(--record)", fontWeight: 600 }}>
              Edited from original speech
            </span>
          )}
        </div>
        <textarea
          id="review-transcript"
          className="apna-textarea"
          value={text}
          placeholder="Check or edit your words before sharing…"
          onChange={(e) => setText(e.target.value)}
        />
      </div>

      {hasTentativeWord && (
        <div className="apna-callout">
          “Might” or pending details stay in the bulletin so your family hears
          the exact certainty.
        </div>
      )}

      {submitError && (
        <div className="apna-error-callout" role="alert">
          {submitError}
        </div>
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
          {SANDBOX_FAMILY_NAME} ·{" "}
          {draft.audioUrl ? "Includes your recording" : "Text edition preview"}
        </span>
      </div>

      <button
        type="button"
        className="apna-btn-primary"
        disabled={isSubmitting || !text.trim()}
        onClick={() => onShare(text.trim())}
      >
        <Send size={18} />
        {isSubmitting ? "Preparing Family Radio…" : "Share & open radio"}
      </button>

      <div style={{ textAlign: "center" }}>
        <button
          type="button"
          className="apna-btn-danger-link"
          disabled={isSubmitting}
          onClick={onRecordAgain}
        >
          Record again
        </button>
      </div>
    </div>
  );
}
