"use client";

import React, { useEffect, useRef, useState } from "react";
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
  originalAudioUrl: string | null;
  narrationAudioUrl: string | null;
  narrationError: string | null;
  isGeneratingAudio: boolean;
  onBack: () => void;
  onSwitchLanguage: (lang: "en-IN" | "hi-IN") => void;
  onGenerateNarration: () => void;
  onReply: () => void;
}

export function RadioView({
  speakerMember,
  edition,
  originalAudioUrl,
  narrationAudioUrl,
  narrationError,
  isGeneratingAudio,
  onBack,
  onSwitchLanguage,
  onGenerateNarration,
  onReply,
}: RadioViewProps) {
  const [activeSource, setActiveSource] = useState<"narration" | "original">(
    "narration"
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(12);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const activeUrl =
    activeSource === "original" ? originalAudioUrl : narrationAudioUrl;

  useEffect(() => {
    setIsPlaying(false);
    setIsCompleted(false);
    setCurrentTime(0);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [activeSource, activeUrl]);

  useEffect(() => {
    const audioEl = audioRef.current;
    return () => {
      if (audioEl) {
        audioEl.pause();
      }
    };
  }, []);

  const handleTogglePlay = () => {
    if (!activeUrl) {
      if (activeSource === "narration") {
        onGenerateNarration();
      }
      return;
    }
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      el.play()
        .then(() => {
          setIsCompleted(false);
          setIsPlaying(true);
        })
        .catch(() => setIsPlaying(false));
    }
  };

  const handleReplay = () => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = 0;
    setCurrentTime(0);
    setIsCompleted(false);
    el.play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  };

  const progressPct =
    duration > 0 ? Math.min(100, Math.round((currentTime / duration) * 100)) : 0;

  const nextLang = edition.languageCode === "hi-IN" ? "en-IN" : "hi-IN";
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
              {edition.isLiveModel ? " · Sarvam 105B" : " · Sample edition"}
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

      {activeUrl && (
        <audio
          ref={audioRef}
          src={activeUrl}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onEnded={() => {
            setIsPlaying(false);
            setIsCompleted(true);
          }}
        />
      )}

      <div className="apna-progress-row">
        <button
          type="button"
          className="apna-play-circle"
          aria-label={
            isPlaying
              ? "Pause audio"
              : activeUrl
                ? "Play audio"
                : "Generate spoken radio audio"
          }
          disabled={isGeneratingAudio}
          onClick={handleTogglePlay}
        >
          {isPlaying ? <Pause size={24} /> : <Play size={24} fill="currentColor" />}
        </button>

        <div className="apna-progress-track">
          <div className="apna-progress-bar">
            <div
              className="apna-progress-fill"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="apna-progress-meta">
            <span>
              {formatClock(currentTime)} / {formatClock(duration)}
            </span>
            <span className={isGeneratingAudio ? "apna-status-pulse" : undefined}>
              {isGeneratingAudio
                ? "Generating voice…"
                : activeSource === "original"
                  ? "Original voice"
                  : narrationAudioUrl
                    ? "Generated narration · Bulbul"
                    : "Tap play to generate voice"}
            </span>
          </div>
        </div>

        <button
          type="button"
          className="apna-replay-circle"
          aria-label="Replay from start"
          disabled={!activeUrl}
          onClick={handleReplay}
        >
          <RotateCcw size={18} />
        </button>
      </div>

      {isGeneratingAudio && (
        <div style={{ display: "flex", justifyContent: "center" }}>
          <ProcessingWave label="Getting your radio ready…" />
        </div>
      )}

      {isCompleted && !isPlaying && (
        <div className="apna-completed-note" role="status">
          <CheckCircle2 size={16} />
          <span>Finished listening. Replay anytime or send a reply.</span>
        </div>
      )}

      {narrationError && (
        <div className="apna-callout" role="status">
          {narrationError}
        </div>
      )}

      {originalAudioUrl && (
        <button
          type="button"
          className="apna-btn-secondary"
          onClick={() =>
            setActiveSource((prev) =>
              prev === "original" ? "narration" : "original"
            )
          }
        >
          <Ear size={18} />
          {activeSource === "original"
            ? "Back to generated bulletin"
            : `Listen to ${edition.speaker}’s original voice`}
        </button>
      )}

      <button type="button" className="apna-btn-primary" onClick={onReply}>
        <Mic size={18} />
        {edition.languageCode === "hi-IN" ? (
          <span className="apna-hindi">जवाब दें</span>
        ) : (
          "Reply with your voice"
        )}
      </button>
    </div>
  );
}
