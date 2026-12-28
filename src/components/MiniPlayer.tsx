"use client";
import { playbackLabels } from "@/lib/i18n/playback";

import React from "react";
import { AudioLines, Pause, Play, X } from "lucide-react";
import {reading} from "@/lib/i18n/reading";
import {getUiCatalog} from "@/lib/i18n/messages";
import type { SupportedLocale, FamilyMember } from "@/lib/contracts";
import { formatClock } from "@/lib/sample-data";
import { FamilyAvatar } from "./FamilyAvatar";

interface MiniPlayerProps {
  locale: SupportedLocale;
  speakerMember?: FamilyMember;
  title: string;
  subtitle: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  onTogglePlay: () => void;
  onExpand: () => void;
  onDismiss: () => void;
}

/**
 * Persistent docked mini-player floating above BottomNav when audio is loaded
 * and the user is browsing away from the full Radio screen.
 */
export function MiniPlayer({
  locale, speakerMember,
  title,
  subtitle,
  isPlaying,
  currentTime,
  duration,
  onTogglePlay,
  onExpand,
  onDismiss,
}: MiniPlayerProps) {
  const hasValidDuration = Number.isFinite(duration) && duration > 0;
  const progressPct = hasValidDuration
    ? Math.min(100, Math.round((Math.min(currentTime, duration) / duration) * 100))
    : 0;

  return (
    <div
      className="apna-mini-player"
      role="region"
      aria-label={locale==="en-IN"?"Now playing mini player":playbackLabels(locale).expand}
    >
      <div className="apna-mini-progress" aria-hidden="true">
        <div
          className="apna-mini-progress-fill"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <button
        type="button"
        className="apna-mini-expand"
        onClick={onExpand}
        aria-label={`${playbackLabels(locale).expand} · ${title}`}
      >
        {speakerMember ? <FamilyAvatar member={speakerMember} size={36} /> : <AudioLines aria-hidden="true" />}
        <div className="apna-mini-copy">
          <p className="apna-mini-title">{title}</p>
          <p className="apna-mini-sub">
            {subtitle} · {hasValidDuration ? `${formatClock(currentTime)} / ${formatClock(duration)}` : formatClock(currentTime)}
          </p>
        </div>
      </button>

      <div className="apna-mini-actions">
        <button
          type="button"
          className="apna-mini-play"
          aria-label={locale!=="en-IN" ? (isPlaying ? reading[locale].pause : reading[locale].listen) : isPlaying ? "Pause audio" : "Play audio"}
          onClick={onTogglePlay}
        >
          {isPlaying ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}
        </button>

        <button
          type="button"
          className="apna-mini-close"
          aria-label={locale==="en-IN"?"Dismiss mini player":getUiCatalog(locale).language.close}
          onClick={onDismiss}
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
