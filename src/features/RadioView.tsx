"use client";
import { playbackLabels } from "@/lib/i18n/playback";

import {labels} from "@/components/Interface";
import { getUiCatalog } from "@/lib/i18n/messages";
import { reading } from "@/lib/i18n/reading";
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
import type { FamilyMember, StoredEdition, SupportedLocale } from "@/lib/contracts";
import { getLanguageMeta } from "@/lib/languages";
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
  /** Real private speaker name override (prevents Sharma avatar-name leak). */
  speakerNameOverride?: string;
  originalAudioError?: string | null;
  onRetryOriginalAudio?: () => void;
  onBack: () => void;
  onSwitchLanguage: (lang: SupportedLocale) => void;
  /** Optional 11-locale picker opener (falls back to cycling EN/HI when omitted). */
  onOpenLanguageSheet?: () => void;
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
  speakerNameOverride,
  originalAudioError,
  onRetryOriginalAudio,
  onBack,
  onSwitchLanguage,
  onOpenLanguageSheet,
  onToggleSource,
  onTogglePlay,
  onSeek,
  onReplay,
  onReply,
}: RadioViewProps) {
  const hasValidDuration = Number.isFinite(duration) && duration > 0;
  const safeMax = hasValidDuration ? duration : 0;
  const progressPct = hasValidDuration
    ? Math.min(100, Math.round((Math.min(currentTime, duration) / duration) * 100))
    : 0;

  const copy = reading[edition.languageCode];
  const ui = getUiCatalog(edition.languageCode);
  const player = playbackLabels(edition.languageCode);
  const regional = edition.languageCode !== "en-IN" && edition.languageCode !== "hi-IN";
  const isHindi = edition.languageCode === "hi-IN";
  const isTranslation = edition.modelId === "mayura:v1";
  const nextLang = (pendingLanguage ?? edition.languageCode) === "hi-IN" ? "en-IN" : "hi-IN";
  const nextLangLabel = nextLang === "hi-IN" ? "हिन्दी" : "English";
  const speakerDisplayName =
    speakerNameOverride ?? (isHindi ? speakerMember.hindiName : edition.speaker);

  const sourcePillLabel = regional
    ? (activeSource === "original" ? ui.common.originalRecording : hasActiveAudio ? ui.common.aiNarration : sample ? copy.sample : ui.home.familyRadio)
    :
    activeSource === "original"
      ? isHindi
        ? `${speakerDisplayName} की असली रिकॉर्डिंग`
        : `${speakerDisplayName}’s original recording`
      : hasActiveAudio
        ? isHindi
          ? "फ़ैमिली रेडियो · AI आवाज़"
          : "Family Radio · AI narration"
        : isTranslation
          ? isHindi
            ? "मूल संदेश का अनुवाद · टेक्स्ट"
            : "Translated update · Text"
          : edition.isLiveModel
            ? isHindi
              ? "फ़ैमिली रेडियो · टेक्स्ट"
              : "Family Radio · Text"
            : sample
              ? isHindi
                ? "उदाहरण संदेश · टेक्स्ट"
                : "Sample update · Text preview"
              : isHindi
                ? "समीक्षित संदेश · टेक्स्ट"
                : "Reviewed note · Text";

  const statusText = !isHindi && edition.languageCode !== "en-IN" ? (isGeneratingAudio || pendingLanguage ? ui.common.loading : activeSource === "original" ? ui.common.originalRecording : hasActiveAudio ? ui.common.aiNarration : copy.listen) : isGeneratingAudio
    ? isHindi
      ? "आवाज़ तैयार हो रही है…"
      : "Preparing your radio…"
    : pendingLanguage
      ? pendingLanguage === "hi-IN"
        ? "घर की खबरें तैयार हो रही हैं…"
        : "Getting your family update ready…"
      : activeSource === "original"
        ? isHindi
          ? "असली रिकॉर्डिंग"
          : "Original recording"
        : hasActiveAudio
          ? isHindi
            ? "AI आवाज़"
            : "AI narration"
          : isHindi
            ? "सुनने के लिए प्ले दबाएँ"
            : "Tap play to listen";

  return (
    <div className="apna-content no-nav apna-trans-forward">
      <header className="apna-subpage-header">
        <button
          type="button"
          className="apna-icon-btn"
          aria-label={edition.languageCode==="en-IN"?"Back to Ghar":ui.common.back}
          onClick={onBack}
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="apna-subpage-title">
          {isHindi ? (
            <span className="apna-hindi">घर की खबरें</span>
          ) : (
            ui.home.familyRadio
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
            <p className={`apna-person-name ${isHindi ? "apna-hindi" : ""}`}>
              {speakerDisplayName}
            </p>
            <p className="apna-muted" style={{ fontSize: "13px" }}>
              {isHindi
                ? "रेडियो · हिन्दी"
                : `Radio · ${getLanguageMeta(edition.languageCode).nativeName}`}
              {sample ? (" · " + copy.sample) : ""}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="apna-text-link"
          aria-label={
            regional ? ui.language.chooseLanguage + " · " + getLanguageMeta(edition.languageCode).nativeName : onOpenLanguageSheet
              ? `Change radio language (current: ${getLanguageMeta(edition.languageCode).nativeName})`
              : `Switch radio language to ${nextLangLabel}`
          }
          disabled={Boolean(pendingLanguage)}
          onClick={() => (onOpenLanguageSheet ? onOpenLanguageSheet() : onSwitchLanguage(nextLang))}
          style={{ color: "var(--record)", fontWeight: 700, minHeight: "48px" }}
        >
          <Languages size={17} />
          {onOpenLanguageSheet ? getLanguageMeta(edition.languageCode).nativeName : nextLangLabel}
        </button>
      </div>

      <div className="apna-radio-art-card">
        <TransistorHero showBackdrop isPlaying={isPlaying} />
        <div aria-hidden="true" className="play-ribbon" data-active={isPlaying}>{Array.from({length:46},(_,i)=><i key={i} style={{height:6+Math.round(Math.abs(Math.sin(i*1.9)*Math.cos(i*.28))*23),opacity:progressPct>i*100/46?1:.35,animationDelay:-(i%7)*.12+"s"}}/>)}</div>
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
          <span>{edition.languageCode !== "en-IN" && !isHindi && sample && activeSource !== "original" ? (hasActiveAudio ? ui.common.aiNarration : copy.sample) : sourcePillLabel}</span>
        </div>

        <p
          lang={edition.languageCode} className={isHindi ? "apna-hindi" : undefined}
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

      <div
        className="apna-progress-row"
        aria-busy={isGeneratingAudio || Boolean(pendingLanguage)}
      >
        <button
          type="button"
          className="apna-play-circle"
          aria-label={edition.languageCode !== "en-IN" && !isHindi ? (isPlaying ? copy.pause : copy.listen) :
            isPlaying
              ? isHindi
                ? "ऑडियो रोकें"
                : "Pause audio"
              : hasActiveAudio
                ? isHindi
                  ? "ऑडियो चलाएँ"
                  : "Play audio"
                : isHindi
                  ? "रेडियो आवाज़ तैयार करें"
                  : "Prepare family radio audio"
          }
          aria-pressed={isPlaying}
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
              max={safeMax}
              step={0.1}
              value={hasValidDuration ? Math.min(currentTime, duration) : 0}
              disabled={!hasActiveAudio || !hasValidDuration}
              aria-label={player.seek}
              className="apna-scrubber"
              onChange={(e) => onSeek(Number(e.target.value))}
              style={{
                background: `linear-gradient(to right, var(--primary) 0%, var(--primary) ${progressPct}%, var(--rule-strong) ${progressPct}%, var(--rule-strong) 100%)`,
              }}
            />
          </div>
          <div className="apna-progress-meta">
            <span>
              {formatClock(currentTime)} / {hasValidDuration ? formatClock(duration) : "—:—"}
            </span>
            <span
              className={
                isGeneratingAudio || pendingLanguage
                  ? "apna-status-pulse"
                  : undefined
              }
            >
              {pendingLanguage || isGeneratingAudio ? null : statusText}
            </span>
          </div>
        </div>

        <button
          type="button"
          className="apna-replay-circle"
          aria-label={player.replay}
          disabled={!hasActiveAudio}
          onClick={onReplay}
        >
          <RotateCcw size={18} />
        </button>
      </div>

      {(isGeneratingAudio || pendingLanguage) && (
        <div
          style={{ display: "flex", justifyContent: "center" }}
          role="status"
          aria-live="polite"
        >
          <ProcessingWave
            label={
              regional ? ui.common.loading : pendingLanguage === "hi-IN" || (isGeneratingAudio && isHindi)
                ? "घर की खबरें तैयार हो रही हैं…"
                : "Getting your family update ready…"
            }
          />
        </div>
      )}

      {isCompleted && !isPlaying && !pendingLanguage && !isGeneratingAudio && (
        <div className="apna-completed-note" role="status">
          <CheckCircle2 size={16} />
          <span>
            {isHindi
              ? "संदेश पूरा हुआ। दोबारा सुनें या जवाब भेजें।"
              : labels[edition.languageCode][1]}
          </span>
        </div>
      )}

      {retryLanguage && (
        <div className="apna-callout" role="status">
          {regional ? player.reviewed : retryLanguage === "hi-IN"
            ? "अभी मूल संदेश दिख रहा है। "
            : "Showing the reviewed note. "}
          <button
            type="button"
            className="apna-text-link"
            onClick={() => onSwitchLanguage(retryLanguage)}
          >
            {regional ? ui.common.tryAgain : retryLanguage === "hi-IN"
              ? "खबरों के लिए फिर कोशिश करें"
              : "Retry radio"}
          </button>
        </div>
      )}

      {narrationError && (
        <div className="apna-callout" role="alert" style={{ display: "grid", gap: "8px" }}>
          <span>{regional ? player.unavailable : narrationError}</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
            <button
              type="button"
              className="apna-text-link"
              onClick={onTogglePlay}
            >
              {ui.common.tryAgain}
            </button>
            {hasOriginalAudio && activeSource !== "original" && (
              <button
                type="button"
                className="apna-text-link"
                onClick={onToggleSource}
              >
                {regional ? ui.common.originalRecording : isHindi ? "असली रिकॉर्डिंग सुनें" : "Listen to original recording"}
              </button>
            )}
          </div>
        </div>
      )}

      {hasOriginalAudio && (
        <button
          type="button"
          className="apna-btn-secondary"
          onClick={onToggleSource}
        >
          <Ear size={18} />
          {regional ? (activeSource === "original" ? ui.common.aiNarration : ui.common.originalRecording) : activeSource === "original"
            ? isHindi
              ? "AI रेडियो आवाज़ पर वापस जाएँ"
              : "Back to Family Radio narration"
            : isHindi
              ? `${speakerDisplayName} की असली रिकॉर्डिंग सुनें`
              : `Listen to ${speakerDisplayName}’s original recording`}
        </button>
      )}

      {!hasOriginalAudio && originalAudioError && (
        <div className="apna-callout" role="alert" style={{ display: "grid", gap: "8px" }}>
          <span>{originalAudioError}</span>
          {onRetryOriginalAudio && (
            <button
              type="button"
              className="apna-text-link"
              onClick={onRetryOriginalAudio}
            >
              {isHindi ? "असली रिकॉर्डिंग फिर लोड करें" : "Retry original recording"}
            </button>
          )}
        </div>
      )}

      {canReply && (
        <button type="button" className="apna-btn-primary" onClick={onReply}>
          <Mic size={18} />
          {isHindi ? (
            <span className="apna-hindi">जवाब दें</span>
          ) : (
            edition.languageCode === "en-IN" ? "Reply with your voice" : ui.dadi.reply
          )}
        </button>
      )}
    </div>
  );
}
