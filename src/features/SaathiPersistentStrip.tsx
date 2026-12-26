"use client";

import React from "react";
import { Mic, MicOff, Square } from "lucide-react";
import type { SupportedLocale } from "@/lib/contracts";
import type { VoiceSessionStatus } from "@/lib/voice-agent-client";
import { SAATHI_STATUS_LABELS } from "@/lib/voice-saathi-constants";
import { ApnaVoiceAura } from "@/components/ApnaVoiceAura";

interface SaathiPersistentStripProps {
  locale: SupportedLocale;
  status: VoiceSessionStatus;
  muted: boolean;
  audioLevel: number;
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
  locale,
  status,
  muted,
  audioLevel,
  onExpand,
  onToggleMute,
  onStop,
}: SaathiPersistentStripProps) {
  const hindi = locale === "hi-IN";
  const labels = SAATHI_STATUS_LABELS[locale];

  const text =
    status === "stopping"
      ? labels.stopping
      : status === "connecting"
        ? labels.connecting
        : status === "responding"
          ? labels.responding
          : status === "muted"
            ? labels.muted
            : labels.listening;

  return (
    <div
      className="apna-saathi-strip"
      role="region"
      aria-label={hindi ? "अपना साथी सक्रिय है" : "APNA Saathi active"}
    >
      <button
        type="button"
        onClick={onExpand}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "10px",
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
        <ApnaVoiceAura volume={audioLevel} state={status} variant="compact" />
        <span className="apna-saathi-strip-label">{text}</span>
      </button>

      <button
        type="button"
        className="apna-icon-btn"
        aria-label={muted ? (hindi ? "माइक चालू करें" : "Unmute microphone") : (hindi ? "माइक म्यूट करें" : "Mute microphone")}
        onClick={onToggleMute}
        style={{ minWidth: "40px", minHeight: "40px" }}
      >
        {muted ? <Mic size={18} /> : <MicOff size={18} />}
      </button>

      <button
        type="button"
        aria-label={hindi ? "अपना साथी बंद करें" : "Stop APNA Saathi"}
        onClick={onStop}
        style={{
          minWidth: "40px",
          minHeight: "40px",
          borderRadius: "999px",
          border: 0,
          background: "var(--saathi-stop, var(--record))",
          color: "#fff",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
        }}
      >
        <Square size={14} fill="currentColor" />
      </button>
    </div>
  );
}
