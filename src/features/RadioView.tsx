"use client";

import React from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Ear,
  Languages,
  Mic,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import type { FamilyMember, StoredEdition } from "@/lib/contracts";
import { formatClock } from "@/lib/sample-data";
import { FamilyAvatar } from "@/components/FamilyAvatar";
import { ProcessingWave } from "@/components/MotionPrimitives";
import { TransistorHero } from "@/components/TransistorHero";

interface RadioViewProps {
  speakerMember: FamilyMember;
  edition: StoredEdition;
  activeSource: "narration" | "original";
  hasOriginalAudio: boolean;
  hasActiveAudio: boolean;
  isPlaying: boolean;
  isCompleted: boolean;
  currentTime: number;
  duration: number;
  narrationError: string | null;
  isGeneratingAudio: boolean;
  pendingLanguage: StoredEdition["languageCode"] | null;
  retryLanguage: StoredEdition["languageCode"] | null;
  canReply: boolean;
  sample: boolean;
  onBack: () => void;
  onSwitchLanguage: (lang: "en-IN" | "hi-IN") => void;
  onToggleSource: () => void;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onReplay: () => void;
  onReply: () => void;
}

export function RadioView({
  speakerMember,
  edition,
  activeSource,
  hasOriginalAudio,
  hasActiveAudio,
  isPlaying,
  isCompleted,
  currentTime,
  duration,
  narrationError,
  isGeneratingAudio,
  pendingLanguage, retryLanguage, canReply, sample,
  onBack,
  onSwitchLanguage,
  onToggleSource,
  onTogglePlay,
  onSeek,
  onReplay,
  onReply,
}: RadioViewProps) {
  const safeDuration = duration > 0 ? duration : 12;
  const progressPct = Math.min(
    100,
    Math.round((Math.min(currentTime, safeDuration) / safeDuration) * 100)
  );

  const isTranslation = edition.modelId === "mayura:v1";
  const nextLang = (pendingLanguage ?? edition.languageCode) === "hi-IN" ? "en-IN" : "hi-IN";
  const nextLangLabel = nextLang === "hi-IN" ? "हिन्दी" : "English";

  return (
    <div className="apna-content no-nav apna-trans-forward">
      <header className="apna-subpage-header">
        <button
          type="button"
          className="apna-icon-btn"
          aria-label="Back to Ghar"
          onClick={onBack}
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="apna-subpage-title">
          {edition.languageCode === "hi-IN" ? (
            <span className="apna-hindi">घर की खबरें</span>
          ) : (
            "Family radio"
          )}
        </h1>
        <span aria-hidden="true" />
      </header>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <FamilyAvatar member={speakerMember} size={48} />
          <div>
            <p className="apna-person-name">{edition.speaker}</p>
            <p className="apna-muted" style={{ fontSize: "13px" }}>
              Radio · {edition.languageCode === "hi-IN" ? "हिन्दी" : "English"}
              {sample && " · Sample"}
              {isTranslation ? " · Mayura" : edition.isLiveModel ? " · Sarvam 105B"
                : edition.noteTextFallback ? " · Reviewed text" : ""}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="apna-text-link"
          onClick={() => onSwitchLanguage(nextLang)}
          style={{ color: "var(--record)", fontWeight: 700 }}
        >
          <Languages size={17} />
          {nextLangLabel}
        </button>
      </div>

      <div className="apna-radio-art-card">
        <TransistorHero showBackdrop isPlaying={isPlaying} />
      </div>

      <div>
        <div
          className={`apna-source-pill ${
            activeSource === "original"
              ? "original"
              : hasActiveAudio
                ? "narration"
                : "text"
          }`}
        >
          <span className="apna-source-dot" aria-hidden="true" />
          <span>
            {activeSource === "original"
              ? `Original voice · ${edition.speaker}`
              : hasActiveAudio
                ? `${edition.languageCode === "hi-IN" ? "Hindi" : "English"} edition · Bulbul`
                : isTranslation
                  ? (edition.languageCode === "hi-IN" ? "मूल संदेश का अनुवाद" : "Translated note")
                : edition.isLiveModel
                  ? `${edition.languageCode === "hi-IN" ? "Hindi" : "English"} edition · Text`
                  : sample ? "Sample edition · Text preview" : "Reviewed transcript"}
          </span>
        </div>

        <p
          className={edition.languageCode === "hi-IN" ? "apna-hindi" : undefined}
          style={{
            margin: 0,
            fontSize: "20px",
            lineHeight: 1.45,
            fontWeight: 500,
            color: "var(--ink)",
          }}
        >
          {edition.spokenScript}
        </p>

        {edition.certaintyNote && (
          <p className="apna-muted" style={{ marginTop: "8px", fontSize: "13px" }}>
            {edition.certaintyNote}
          </p>
        )}
      </div>

      <div className="apna-progress-row">
        <button
          type="button"
          className="apna-play-circle"
          aria-label={
            isPlaying
              ? "Pause audio"
              : hasActiveAudio
                ? "Play audio"
                : "Generate spoken radio audio"
          }
          disabled={isGeneratingAudio || Boolean(pendingLanguage)}
          onClick={onTogglePlay}
        >
          {isPlaying ? <Pause size={24} /> : <Play size={24} fill="currentColor" />}
        </button>

        <div className="apna-progress-track">
          <div className="apna-scrubber-wrap">
            <input
              type="range"
              min={0}
              max={safeDuration}
              step={0.1}
              value={Math.min(currentTime, safeDuration)}
              disabled={!hasActiveAudio}
              aria-label="Seek playback position"
              className="apna-scrubber"
              onChange={(e) => onSeek(Number(e.target.value))}
              style={{
                background: `linear-gradient(to right, var(--primary) 0%, var(--primary) ${progressPct}%, var(--rule-strong) ${progressPct}%, var(--rule-strong) 100%)`,
              }}
            />
          </div>
          <div className="apna-progress-meta">
            <span>
              {formatClock(currentTime)} / {formatClock(safeDuration)}
            </span>
            <span className={isGeneratingAudio ? "apna-status-pulse" : undefined}>
              {isGeneratingAudio
                ? "Generating voice…"
                : activeSource === "original"
                  ? "Original voice"
                  : hasActiveAudio
                    ? "Generated narration · Bulbul"
                    : "Tap play to generate voice"}
            </span>
          </div>
        </div>

        <button
          type="button"
          className="apna-replay-circle"
          aria-label="Replay from start"
          disabled={!hasActiveAudio}
          onClick={onReplay}
        >
          <RotateCcw size={18} />
        </button>
      </div>

      {(isGeneratingAudio || pendingLanguage) && (
        <div style={{ display: "flex", justifyContent: "center" }}>
          <ProcessingWave label={pendingLanguage === "hi-IN" ? "खबरें तैयार हो रही हैं…" : "Getting your radio ready…"} />
        </div>
      )}

      {isCompleted && !isPlaying && (
        <div className="apna-completed-note" role="status">
          <CheckCircle2 size={16} />
          <span>Finished listening. Replay anytime or send a reply.</span>
        </div>
      )}

      {retryLanguage && (
        <div className="apna-callout" role="status">
          {retryLanguage === "hi-IN" ? "अभी मूल संदेश दिख रहा है। " : "Showing the reviewed note. "}
          <button type="button" className="apna-text-link" onClick={() => onSwitchLanguage(retryLanguage)}>
            {retryLanguage === "hi-IN" ? "खबरों के लिए फिर कोशिश करें" : "Retry radio"}
          </button>
        </div>
      )}

      {narrationError && (
        <div className="apna-callout" role="status">
          {narrationError}
        </div>
      )}

      {hasOriginalAudio && (
        <button
          type="button"
          className="apna-btn-secondary"
          onClick={onToggleSource}
        >
          <Ear size={18} />
          {activeSource === "original"
            ? "Back to generated bulletin"
            : `Listen to ${edition.speaker}’s original voice`}
        </button>
      )}

      {canReply && <button type="button" className="apna-btn-primary" onClick={onReply}>
        <Mic size={18} />
        {edition.languageCode === "hi-IN" ? (
          <span className="apna-hindi">जवाब दें</span>
        ) : (
          "Reply with your voice"
        )}
      </button>}
    </div>
  );
}
