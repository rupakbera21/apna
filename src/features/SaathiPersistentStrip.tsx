"use client";

import type { SaathiLocale } from "@/lib/voice-saathi-constants";
import React from "react";
import { Mic, MicOff, Square } from "lucide-react";

import type { VoiceSessionStatus } from "@/lib/voice-agent-client";
import { getListeningLabel, SAATHI_STATUS_LABELS } from "@/lib/voice-saathi-constants";
import { ApnaVoiceAura } from "@/components/ApnaVoiceAura";

interface SaathiPersistentStripProps {
  isSharmaDadi: boolean;
  locale: SaathiLocale;
  status: VoiceSessionStatus;
  muted: boolean;
  audioLevel: number;
  goodbyeText?: string | null;
  idleSecondsLeft?: number | null;
  onExpand: () => void;
  onToggleMute: () => void;
  onStop: () => void;
}

/**
 * Compact persistent in-app APNA Saathi strip rendered on controlled
 * destinations (e.g. Yaadein or Dadi Home) while a hands-free session
 * continues with the SAME microphone stream and WebSocket.
 */
export function SaathiPersistentStrip({
  isSharmaDadi,
  locale,
  status,
  muted,
  audioLevel,
  goodbyeText,
  idleSecondsLeft,
  onExpand,
  onToggleMute,
  onStop,
}: SaathiPersistentStripProps) {
  const hindi = locale === "hi-IN";
  const labels = SAATHI_STATUS_LABELS[locale];
  const isEnded = status === "ended";

  const baseText = isEnded
    ? goodbyeText || labels.ended
    : status === "stopping"
      ? labels.stopping
      : status === "connecting"
        ? labels.connecting
        : status === "responding"
          ? labels.responding
          : status === "muted"
            ? labels.muted
            : getListeningLabel(locale, isSharmaDadi);

  const text =
    !isEnded &&
    status === "listening" &&
    typeof idleSecondsLeft === "number" &&
    idleSecondsLeft > 0 &&
    idleSecondsLeft <= 15
      ? hindi
        ? `${baseText} · ${idleSecondsLeft} से`
        : `${baseText} · ${idleSecondsLeft}s`
      : baseText;

  return (
    <div
      className="apna-saathi-strip"
      role="region"
      aria-label={
        isEnded
          ? hindi ? "अपना साथी बंद हो रहा है" : "APNA Saathi ending"
          : hindi ? "अपना साथी सक्रिय है" : "APNA Saathi active"
      }
      data-saathi-status={status}
    >
      <button
        type="button"
        onClick={onExpand}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          flex: 1,
          minWidth: 0,
          background: "transparent",
          border: 0,
          padding: 0,
          cursor: "pointer",
          color: "inherit",
          textAlign: "left",
        }}
      >
        <ApnaVoiceAura volume={isEnded ? 0 : audioLevel} state={status} variant="compact" />
        <span className="apna-saathi-strip-label">{text}</span>
      </button>

      {!isEnded && (
        <button
          type="button"
          className="apna-icon-btn"
          aria-label={
            muted
              ? hindi ? "माइक चालू करें" : "Unmute microphone"
              : hindi ? "माइक म्यूट करें" : "Mute microphone"
          }
          onClick={onToggleMute}
          style={{ minWidth: "48px", minHeight: "48px", flexShrink: 0 }}
        >
          {muted ? <Mic size={18} /> : <MicOff size={18} />}
        </button>
      )}

      <button
        type="button"
        aria-label={hindi ? "अपना साथी बंद करें" : "Stop APNA Saathi"}
        onClick={onStop}
        style={{
          minWidth: "48px",
          minHeight: "48px",
          borderRadius: "999px",
          border: 0,
          background: "var(--saathi-stop, var(--record))",
          color: "#fff",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          flexShrink: 0,
        }}
      >
        <Square size={14} fill="currentColor" />
      </button>
    </div>
  );
}
