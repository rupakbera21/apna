"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BookHeart,
  ChevronRight,
  Mic,
  Phone,
  Play,
  RotateCcw,
  X,
} from "lucide-react";
import type {
  ActorId,
  FamilyNote,
  StoredEdition,
} from "@/lib/contracts";
import { base64ToBlobUrl, extensionForMimeType } from "@/lib/audio";
import {
  SANDBOX_FAMILY_ID,
  SANDBOX_FAMILY_NAME,
  SHARMA_MEMBERS,
  createInitialSampleEdition,
  createInitialSampleNotes,
  formatDisplayDate,
  formatRelativeNoteTime,
  getTimeAwareGreeting,
} from "@/lib/sample-data";
import { BrandLogo } from "@/components/BrandLogo";
import { FamilyAvatar } from "@/components/FamilyAvatar";
import { TransistorHero } from "@/components/TransistorHero";
import { BottomNav, type NavTab } from "@/components/BottomNav";
import { BottomSheet } from "@/components/BottomSheet";
import { MiniPlayer } from "@/components/MiniPlayer";
import { SplashScreen } from "@/components/SplashScreen";
import { ToastNotice } from "@/components/MotionPrimitives";
import { RecordView, type DraftCapture } from "./RecordView";
import { ReviewView } from "./ReviewView";
import { RadioView } from "./RadioView";

type ActiveScreen =
  | "ghar"
  | "record"
  | "review"
  | "radio"
  | "yaadein"
  | "calls"
  | "family"
  | "dadi-home";

type TransitionMode = "stagger" | "forward" | "back" | "tab";

export function ApnaApp() {
  const [showSplash, setShowSplash] = useState(true);
  const [screen, setScreen] = useState<ActiveScreen>("ghar");
  const [transitionMode, setTransitionMode] =
    useState<TransitionMode>("stagger");
  const hasPlayedHomeEntranceRef = useRef(false);

  const [activeActor, setActiveActor] = useState<ActorId>("rohan");
  const [notes, setNotes] = useState<FamilyNote[]>(() =>
    createInitialSampleNotes()
  );
  const [edition, setEdition] = useState<StoredEdition>(() =>
    createInitialSampleEdition()
  );
  const [draft, setDraft] = useState<DraftCapture | null>(null);
  const [latestOriginalUrl, setLatestOriginalUrl] = useState<string | null>(
    null
  );
  const [latestOriginalAuthorId, setLatestOriginalAuthorId] =
    useState<ActorId | null>(null);
  const [replyParentNoteId, setReplyParentNoteId] = useState<string | null>(
    null
  );
  const [narrationAudioUrl, setNarrationAudioUrl] = useState<string | null>(
    null
  );

  // Stale-request & tab-local edition cache guards (keyed by note revisions + target locale)
  const editionReqSeqRef = useRef(0);
  const editionCacheRef = useRef<Map<string, StoredEdition>>(new Map());
  const narrationReqSeqRef = useRef(0);

  // Single shared audio state across the entire app (zero duplicate <audio> instances)
  const sharedAudioRef = useRef<HTMLAudioElement | null>(null);
  const [activeAudioSource, setActiveAudioSource] = useState<
    "narration" | "original"
  >("narration");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(12);
  const [miniDismissed, setMiniDismissed] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [narrationError, setNarrationError] = useState<string | null>(null);
  const [sarvamConfigured, setSarvamConfigured] = useState<boolean | null>(
    null
  );

  // Reusable iOS-style bottom sheets
  const [callSheetTarget, setCallSheetTarget] = useState<string | null>(null);
  const [resetSheetOpen, setResetSheetOpen] = useState(false);

  // V4: Dadi Reading Mode (A / A+) persisted in localStorage
  const [dadiLargeText, setDadiLargeText] = useState(false);

  // V4: Non-destructive pull-to-refresh state on Ghar
  const pullStartYRef = useRef<number | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    try {
      setDadiLargeText(
        window.localStorage.getItem("apna-dadi-large-text") === "1"
      );
    } catch {
      // Ignore storage restriction
    }
  }, []);

  const toggleDadiTextSize = (large: boolean) => {
    setDadiLargeText(large);
    try {
      window.localStorage.setItem("apna-dadi-large-text", large ? "1" : "0");
    } catch {
      // Ignore storage restriction
    }
  };

  const refreshHealthStatus = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      const data = (await res.json()) as { sarvamConfigured?: boolean };
      setSarvamConfigured(Boolean(data.sarvamConfigured));
      setAnnouncement("Family radio refreshed.");
    } catch {
      // Preserve existing state silently on transient failure
    } finally {
      window.setTimeout(() => {
        setIsRefreshing(false);
        setPullDistance(0);
      }, 420);
    }
  }, []);

  const currentMember = SHARMA_MEMBERS[activeActor];
  const activeAudioUrl =
    activeAudioSource === "original" ? latestOriginalUrl : narrationAudioUrl;

  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json())
      .then((data: { sarvamConfigured?: boolean }) => {
        setSarvamConfigured(Boolean(data.sarvamConfigured));
      })
      .catch(() => setSarvamConfigured(false));
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const pauseSharedAudio = useCallback(() => {
    const el = sharedAudioRef.current;
    if (el && !el.paused) {
      el.pause();
    }
    setIsPlaying(false);
  }, []);

  const navigateTo = useCallback(
    (next: ActiveScreen, mode: TransitionMode) => {
      // Never let recording and radio playback compete for audio
      if (next === "record") {
        pauseSharedAudio();
      }
      if (next === "ghar") {
        hasPlayedHomeEntranceRef.current = true;
      }
      setTransitionMode(mode);
      setScreen(next);
    },
    [pauseSharedAudio]
  );

  const requestNarration = useCallback(
    async (text: string, languageCode: "en-IN" | "hi-IN") => {
      const reqId = ++narrationReqSeqRef.current;
      setIsGeneratingAudio(true);
      setNarrationError(null);
      setAnnouncement("Generating spoken family radio audio.");
      try {
        const res = await fetch("/api/narrate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, languageCode }),
        });
        if (reqId !== narrationReqSeqRef.current) return;
        const payload = (await res.json()) as {
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        };
        if (!res.ok || !payload.audioBase64) {
          setNarrationError(
            payload.error ??
              "Spoken voice is unavailable right now. You can read the bulletin text below."
          );
          return;
        }
        const nextUrl = base64ToBlobUrl(
          payload.audioBase64,
          payload.mimeType ?? "audio/wav"
        );
        setNarrationAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return nextUrl;
        });
        setActiveAudioSource("narration");
        setMiniDismissed(false);
        setIsCompleted(false);
        setCurrentTime(0);
        setAnnouncement("Radio audio ready to play.");
      } catch {
        if (reqId !== narrationReqSeqRef.current) return;
        setNarrationError(
          "Could not reach narration service. Your bulletin text is still ready."
        );
      } finally {
        if (reqId === narrationReqSeqRef.current) {
          setIsGeneratingAudio(false);
        }
      }
    },
    []
  );

  const toggleSharedPlay = useCallback(() => {
    if (!activeAudioUrl) {
      if (activeAudioSource === "narration") {
        void requestNarration(edition.spokenScript, edition.languageCode);
      }
      return;
    }
    const el = sharedAudioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
      setAnnouncement("Audio paused.");
    } else {
      el.play()
        .then(() => {
          setIsCompleted(false);
          setMiniDismissed(false);
          setIsPlaying(true);
          setAnnouncement("Playing family radio.");
        })
        .catch(() => setIsPlaying(false));
    }
  }, [activeAudioSource, activeAudioUrl, edition.languageCode, edition.spokenScript, isPlaying, requestNarration]);

  const handleSeek = useCallback((time: number) => {
    const el = sharedAudioRef.current;
    if (!el) return;
    el.currentTime = time;
    setCurrentTime(time);
    setIsCompleted(false);
  }, []);

  const handleReplay = useCallback(() => {
    const el = sharedAudioRef.current;
    if (!el) return;
    el.currentTime = 0;
    setCurrentTime(0);
    setIsCompleted(false);
    el.play()
      .then(() => {
        setIsPlaying(true);
        setAnnouncement("Replaying from the start.");
      })
      .catch(() => setIsPlaying(false));
  }, []);

  // Reset playback state when source URL changes
  useEffect(() => {
    const el = sharedAudioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    setIsPlaying(false);
    setIsCompleted(false);
    setCurrentTime(0);
  }, [activeAudioUrl]);

  // Global keyboard shortcuts (avoid conflicts with text inputs & open sheets)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showSplash || callSheetTarget || resetSheetOpen) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.code === "Space" && screen === "radio" && tag !== "button") {
        e.preventDefault();
        toggleSharedPlay();
      } else if (e.key === "Escape") {
        if (screen === "review") {
          navigateTo("record", "back");
        } else if (screen === "radio" || screen === "record") {
          navigateTo(activeActor === "dadi" ? "dadi-home" : "ghar", "back");
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeActor,
    callSheetTarget,
    navigateTo,
    resetSheetOpen,
    screen,
    showSplash,
    toggleSharedPlay,
  ]);

  const handleRetryTranscribe = async () => {
    if (!draft?.blob) return;
    setDraft((prev) => (prev ? { ...prev, transcribeError: undefined } : prev));
    try {
      const formData = new FormData();
      const ext = extensionForMimeType(draft.mimeType);
      formData.append("file", draft.blob, `note.${ext}`);
      formData.append("language_code", draft.languageCode);

      const res = await fetch("/api/notes/transcribe", {
        method: "POST",
        body: formData,
      });
      const payload = (await res.json()) as {
        transcript?: string;
        languageCode?: string;
        modelId?: string;
        isLive?: boolean;
        error?: string;
      };
      if (!res.ok || typeof payload.transcript !== "string") {
        setDraft((prev) =>
          prev
            ? {
                ...prev,
                transcribeError:
                  payload.error ??
                  "Transcription still unavailable. You can type your words below.",
              }
            : prev
        );
        return;
      }
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              transcript: payload.transcript ?? "",
              originalTranscript: payload.transcript ?? "",
              isLiveTranscript: Boolean(payload.isLive),
              sttModelId: payload.modelId,
              transcribeError: undefined,
            }
          : prev
      );
    } catch {
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              transcribeError: "Network error while retrying transcription.",
            }
          : prev
      );
    }
  };

  const handleShareNote = async (editedTranscript: string) => {
    if (!draft || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);

    const newNoteId = `note-${Date.now()}`;
    const newNote: FamilyNote = {
      id: newNoteId,
      familyId: SANDBOX_FAMILY_ID,
      authorId: activeActor,
      authorName: currentMember.name,
      locale: draft.languageCode,
      transcript: editedTranscript,
      originalTranscript: draft.originalTranscript || editedTranscript,
      edited:
        Boolean(draft.originalTranscript) &&
        editedTranscript !== draft.originalTranscript,
      durationSec: draft.durationSec,
      createdAt: new Date().toISOString(),
      parentNoteId: replyParentNoteId ?? undefined,
      isSample: draft.source === "sample",
      source: draft.source,
      summaryLine:
        editedTranscript.length > 56
          ? `${editedTranscript.slice(0, 56).trim()}…`
          : editedTranscript,
      clientRequestId: `req-${Date.now()}`,
    };

    const updatedNotes = [newNote, ...notes].slice(0, 12);
    setNotes(updatedNotes);
    setReplyParentNoteId(null);
    if (draft.audioUrl) {
      setLatestOriginalUrl(draft.audioUrl);
      setLatestOriginalAuthorId(activeActor);
    } else {
      setLatestOriginalUrl(null);
      setLatestOriginalAuthorId(null);
    }
    narrationReqSeqRef.current += 1;
    setNarrationAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setActiveAudioSource("narration");

    // Invalidate cached editions when a new note arrives
    editionCacheRef.current.clear();

    const contextNotes = updatedNotes.slice(0, 3).map((n) => ({
      id: n.id,
      authorId: n.authorId,
      authorName: n.authorName,
      locale: n.locale,
      transcript: n.transcript,
      createdAt: n.createdAt,
    }));

    const cacheKey = `${currentMember.locale}:${contextNotes
      .map((n) => `${n.id}:${n.transcript}`)
      .join("|")}`;
    const reqId = ++editionReqSeqRef.current;

    try {
      const res = await fetch("/api/edition", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          familyId: SANDBOX_FAMILY_ID,
          targetLanguage: currentMember.locale,
          notes: contextNotes,
        }),
      });
      if (reqId !== editionReqSeqRef.current) return;
      const payload = (await res.json()) as StoredEdition & { error?: string };

      if (res.ok && payload.spokenScript) {
        const nextEdition: StoredEdition = {
          ...payload,
          speakerId: payload.speakerId ?? activeActor,
          isLiveModel: true,
          isLiveAudio: false,
        };
        editionCacheRef.current.set(cacheKey, nextEdition);
        setEdition(nextEdition);
        setNarrationError(null);
      } else {
        setEdition({
          id: `edition-local-${Date.now()}`,
          familyId: SANDBOX_FAMILY_ID,
          headline: newNote.summaryLine ?? "New family update",
          spokenScript: editedTranscript,
          speaker: currentMember.name,
          speakerId: activeActor,
          certainty: /\b(might|maybe|not confirmed|pending|शायद|पक्का नहीं)\b/i.test(
            editedTranscript
          )
            ? "tentative"
            : "confirmed",
          certaintyNote:
            payload.error ??
            "Showing your reviewed note directly while live radio edition is offline.",
          sourceIds: [newNote.id],
          languageCode: draft.languageCode,
          sourceRevisions: [newNote.id],
          createdAt: new Date().toISOString(),
          isLiveModel: false,
          isLiveAudio: false,
        });
        setNarrationError(payload.error ?? null);
      }
      setToastMsg("Shared to Family Radio");
      setAnnouncement("Your update was shared to Family Radio.");
      navigateTo("radio", "forward");
    } catch {
      setSubmitError(
        "Could not generate the radio edition. Your note is saved in this tab—retry or open it directly."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSwitchLanguage = useCallback(
    async (targetLanguage: "en-IN" | "hi-IN") => {
      const contextNotes = notes.slice(0, 3).map((n) => ({
        id: n.id,
        authorId: n.authorId,
        authorName: n.authorName,
        locale: n.locale,
        transcript: n.transcript,
        createdAt: n.createdAt,
      }));
      const cacheKey = `${targetLanguage}:${contextNotes
        .map((n) => `${n.id}:${n.transcript}`)
        .join("|")}`;

      const cached = editionCacheRef.current.get(cacheKey);
      if (cached) {
        pauseSharedAudio();
        narrationReqSeqRef.current += 1;
        setNarrationAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return null;
        });
        setEdition(cached);
        setNarrationError(null);
        setAnnouncement(
          targetLanguage === "hi-IN"
            ? "Hindi edition ready."
            : "English edition ready."
        );
        return;
      }

      const reqId = ++editionReqSeqRef.current;
      setNarrationError(null);
      setIsGeneratingAudio(true);

      try {
        const res = await fetch("/api/edition", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            familyId: SANDBOX_FAMILY_ID,
            targetLanguage,
            notes: contextNotes,
          }),
        });
        if (reqId !== editionReqSeqRef.current) return;
        const payload = (await res.json()) as StoredEdition & {
          error?: string;
        };
        if (res.ok && payload.spokenScript) {
          pauseSharedAudio();
          narrationReqSeqRef.current += 1;
          setNarrationAudioUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return null;
          });
          const nextEdition: StoredEdition = {
            ...payload,
            isLiveModel: true,
            isLiveAudio: false,
          };
          editionCacheRef.current.set(cacheKey, nextEdition);
          setEdition(nextEdition);
          setAnnouncement(
            targetLanguage === "hi-IN"
              ? "Hindi edition ready."
              : "English edition ready."
          );
        } else {
          // NEVER relabel old text to the failed target language!
          setNarrationError(
            payload.error ??
              "Could not switch language right now. Showing your previous edition."
          );
        }
      } catch {
        if (reqId !== editionReqSeqRef.current) return;
        setNarrationError(
          "Network error switching language. Showing your previous edition."
        );
      } finally {
        if (reqId === editionReqSeqRef.current) {
          setIsGeneratingAudio(false);
        }
      }
    },
    [notes, pauseSharedAudio]
  );

  const handleNav = (tab: NavTab) => {
    if (tab === "ghar") {
      navigateTo(activeActor === "dadi" ? "dadi-home" : "ghar", "tab");
    }
    if (tab === "yaadein") navigateTo("yaadein", "tab");
    if (tab === "calls") navigateTo("calls", "tab");
    if (tab === "family") navigateTo("family", "tab");
  };

  const getTransitionClass = (fallback: string) => {
    if (transitionMode === "back") return "apna-trans-back";
    if (transitionMode === "forward") return "apna-trans-forward";
    if (transitionMode === "tab") return "apna-trans-tab";
    return fallback;
  };

  const confirmResetSampleData = () => {
    pauseSharedAudio();
    editionReqSeqRef.current += 1;
    narrationReqSeqRef.current += 1;
    editionCacheRef.current.clear();
    setNotes(createInitialSampleNotes());
    setEdition(createInitialSampleEdition());
    setLatestOriginalUrl(null);
    setLatestOriginalAuthorId(null);
    setReplyParentNoteId(null);
    setNarrationAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setActiveActor("rohan");
    setResetSheetOpen(false);
    setToastMsg("Sample family reset");
    navigateTo("ghar", "tab");
  };

  const showBottomNav =
    screen === "ghar" ||
    screen === "yaadein" ||
    screen === "calls" ||
    screen === "family";

  const showMiniPlayer =
    showBottomNav && Boolean(activeAudioUrl) && !miniDismissed;

  const activeNavTab: NavTab =
    screen === "yaadein" || screen === "calls" || screen === "family"
      ? screen
      : "ghar";

  const editionSpeakerMember =
    (edition.speakerId ? SHARMA_MEMBERS[edition.speakerId] : undefined) ??
    Object.values(SHARMA_MEMBERS).find(
      (m) =>
        m.name.toLowerCase() === edition.speaker.toLowerCase() ||
        m.hindiName === edition.speaker
    ) ??
    currentMember;

  const hasMatchingOriginalAudio =
    Boolean(latestOriginalUrl) &&
    latestOriginalAuthorId !== null &&
    editionSpeakerMember.id === latestOriginalAuthorId;

  const latestNote = notes[0];
  const heroSubtitle = edition.headline || latestNote?.summaryLine || "";

  const renderGhar = () => {
    const recentNotes = notes.slice(1, 3);
    const activeDurationLabel = latestNote
      ? `0:${String(latestNote.durationSec).padStart(2, "0")}`
      : "0:12";

    const homeAnimClass = hasPlayedHomeEntranceRef.current
      ? getTransitionClass("apna-trans-tab")
      : "apna-stagger-in";

    return (
      <div
        className={`apna-content ${homeAnimClass} ${showMiniPlayer ? "has-mini" : ""}`}
        onTouchStart={(e) => {
          if (window.scrollY <= 0 && !isRefreshing) {
            pullStartYRef.current = e.touches[0]?.clientY ?? null;
          }
        }}
        onTouchMove={(e) => {
          if (pullStartYRef.current === null || isRefreshing) return;
          const delta = (e.touches[0]?.clientY ?? 0) - pullStartYRef.current;
          if (delta > 0 && window.scrollY <= 0) {
            setPullDistance(Math.min(72, Math.round(delta * 0.5)));
          }
        }}
        onTouchEnd={() => {
          if (pullStartYRef.current === null) return;
          pullStartYRef.current = null;
          if (pullDistance >= 52 && !isRefreshing) {
            void refreshHealthStatus();
          } else {
            setPullDistance(0);
          }
        }}
      >
        {(pullDistance > 6 || isRefreshing) && (
          <div
            className="apna-pull-indicator"
            style={{
              height: `${isRefreshing ? 36 : Math.min(44, pullDistance * 0.7)}px`,
              opacity: isRefreshing ? 1 : Math.min(1, pullDistance / 48),
            }}
            aria-live="polite"
          >
            <span className="apna-processing-bars" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span>{isRefreshing ? "Refreshing…" : "Release to refresh"}</span>
          </div>
        )}
        <header className="apna-header">
          <button
            type="button"
            className="apna-header-brand"
            aria-label="APNA home"
            onClick={() => navigateTo("ghar", "tab")}
          >
            <BrandLogo variant="dark" height={30} />
          </button>

          <button
            type="button"
            className="apna-header-right"
            aria-label="Open family settings"
            onClick={() => navigateTo("family", "tab")}
          >
            <span className="apna-family-label">{SANDBOX_FAMILY_NAME}</span>
            <FamilyAvatar member={currentMember} size={40} />
          </button>
        </header>

        <section className="apna-greeting-block">
          <p className="apna-kicker">{formatDisplayDate()}</p>
          <h1 className="apna-heading">
            {getTimeAwareGreeting(
              currentMember.name,
              currentMember.hindiName,
              currentMember.locale
            )}
          </h1>
        </section>

        <section
          className={`apna-hero-card ${isPlaying ? "is-playing" : ""}`}
          aria-label="Family Radio"
        >
          <div className="apna-hero-glow" aria-hidden="true" />
          <div className="apna-hero-copy">
            <p className="apna-hero-kicker">Family Radio</p>
            <h2 className="apna-hero-title">
              Ghar ki
              <br />
              khabar
            </h2>
            {heroSubtitle && (
              <p className="apna-hero-subtitle">{heroSubtitle}</p>
            )}
          </div>

          <button
            type="button"
            className="apna-listen-btn"
            aria-label={
              isPlaying
                ? "Family radio is playing, tap to expand player"
                : `Listen to Family Radio, ${activeDurationLabel}`
            }
            onClick={() => navigateTo("radio", "forward")}
          >
            {isPlaying ? (
              <>
                <span className="apna-mini-bars" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span>Playing…</span>
              </>
            ) : (
              <>
                <Play size={16} fill="currentColor" />
                <span>Listen · {activeDurationLabel}</span>
              </>
            )}
          </button>

          <TransistorHero className="apna-hero-art" isPlaying={isPlaying} />
        </section>

        <section>
          <div className="apna-section-head">
            <h2 className="apna-section-title">Adhuri baat</h2>
            <button
              type="button"
              className="apna-text-link"
              onClick={() => navigateTo("calls", "tab")}
            >
              See all
            </button>
          </div>

          <div className="apna-row-list">
            <button
              type="button"
              className="apna-person-row"
              onClick={() => navigateTo("calls", "forward")}
            >
              <FamilyAvatar member={SHARMA_MEMBERS.dadi} size={50} />
              <div className="apna-person-body">
                <p className="apna-person-name">Dadi</p>
                <p className="apna-person-text">
                  {edition.suggestedQuestion ??
                    "When does the masala go in the mango pickle?"}
                </p>
              </div>
              <ChevronRight size={18} className="apna-chevron" />
            </button>
          </div>
        </section>

        <section>
          <div className="apna-section-head">
            <h2 className="apna-section-title">Ghar se</h2>
          </div>

          <div className="apna-row-list">
            {(recentNotes.length > 0 ? recentNotes : notes.slice(0, 2)).map(
              (note) => {
                const author =
                  SHARMA_MEMBERS[note.authorId] ?? SHARMA_MEMBERS.rohan;
                return (
                  <button
                    key={note.id}
                    type="button"
                    className="apna-person-row"
                    onClick={() => navigateTo("radio", "forward")}
                  >
                    <FamilyAvatar member={author} size={50} />
                    <div className="apna-person-body">
                      <div className="apna-person-head">
                        <p className="apna-person-name">{note.authorName}</p>
                        <span className="apna-person-time">
                          {formatRelativeNoteTime(note.createdAt)}
                        </span>
                      </div>
                      <p className="apna-person-text">
                        {note.summaryLine ?? note.transcript}
                      </p>
                    </div>
                    <ChevronRight size={18} className="apna-chevron" />
                  </button>
                );
              }
            )}
          </div>
        </section>

        {sarvamConfigured === false && (
          <div className="apna-callout" style={{ fontSize: "13px" }}>
            Sample sandbox mode. Live voice generation turns on automatically
            when configured on the server.
          </div>
        )}
      </div>
    );
  };

  const renderDadiHome = () => (
    <div
      className={`apna-content no-nav ${getTransitionClass("apna-trans-tab")} ${
        dadiLargeText ? "apna-dadi-large" : ""
      }`}
    >
      <header className="apna-header">
        <BrandLogo variant="dark" height={30} />
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div
            className="apna-text-size-toggle"
            role="group"
            aria-label="Text size"
          >
            <button
              type="button"
              className={`apna-size-btn ${!dadiLargeText ? "active" : ""}`}
              aria-pressed={!dadiLargeText}
              onClick={() => toggleDadiTextSize(false)}
            >
              A
            </button>
            <button
              type="button"
              className={`apna-size-btn ${dadiLargeText ? "active" : ""}`}
              aria-pressed={dadiLargeText}
              onClick={() => toggleDadiTextSize(true)}
            >
              A+
            </button>
          </div>
          <button
            type="button"
            className="apna-btn-danger-link"
            style={{ padding: "6px 10px" }}
            onClick={() => {
              setActiveActor("rohan");
              navigateTo("ghar", "back");
            }}
          >
            <X size={18} />
            <span className="apna-hindi">बाहर</span>
          </button>
        </div>
      </header>

      <div style={{ marginTop: "8px" }}>
        <FamilyAvatar member={SHARMA_MEMBERS.dadi} size={82} />
      </div>

      <div>
        <h1 className="apna-heading apna-hindi" style={{ fontSize: "34px" }}>
          {getTimeAwareGreeting(
            SHARMA_MEMBERS.dadi.name,
            SHARMA_MEMBERS.dadi.hindiName,
            "hi-IN"
          )}
        </h1>
        <p
          className="apna-muted apna-hindi"
          style={{ marginTop: "4px", fontSize: "16px" }}
        >
          शर्मा परिवार
        </p>
      </div>

      <div style={{ display: "grid", gap: "14px", marginTop: "4px" }}>
        <button
          type="button"
          className="apna-simple-btn primary"
          onClick={() => {
            navigateTo("radio", "forward");
            if (edition.languageCode !== "hi-IN") {
              void handleSwitchLanguage("hi-IN");
            }
          }}
        >
          <Play size={22} fill="currentColor" />
          खबरें सुनें
        </button>

        <button
          type="button"
          className="apna-simple-btn outline"
          onClick={() => {
            setReplyParentNoteId(notes[0]?.id ?? null);
            navigateTo("record", "forward");
          }}
        >
          <Mic size={22} />
          जवाब भेजें
        </button>

        <button
          type="button"
          className="apna-simple-btn outline"
          onClick={() => setCallSheetTarget("Rohan")}
        >
          <Phone size={22} />
          रोहन को फ़ोन करें
        </button>
      </div>

      <p className="apna-muted apna-hindi" style={{ fontSize: "15px" }}>
        रोहन ने आपके लिए एक संदेश भेजा है।
      </p>
    </div>
  );

  const renderYaadein = () => (
    <div
      className={`apna-content apna-trans-tab ${showMiniPlayer ? "has-mini" : ""}`}
    >
      <header className="apna-header">
        <BrandLogo variant="dark" height={28} />
        <span className="apna-sandbox-note">{SANDBOX_FAMILY_NAME}</span>
      </header>

      <h1 className="apna-heading">Yaadein</h1>

      <div className="apna-empty-card">
        <div className="apna-empty-icon-wrap" aria-hidden="true">
          <BookHeart size={36} strokeWidth={1.65} />
        </div>
        <h2 className="apna-empty-title">
          Some voices deserve to stay forever.
        </h2>
        <p className="apna-empty-body">
          Save a family story and find it here whenever you miss home.
        </p>
        <button
          type="button"
          className="apna-btn-primary"
          style={{ marginTop: "8px", maxWidth: "240px" }}
          onClick={() => navigateTo("record", "forward")}
        >
          <Mic size={18} />
          Record a story
        </button>
      </div>
    </div>
  );

  const renderCalls = () => (
    <div
      className={`apna-content apna-trans-tab ${showMiniPlayer ? "has-mini" : ""}`}
    >
      <header className="apna-header">
        <BrandLogo variant="dark" height={28} />
        <span className="apna-sandbox-note">{SANDBOX_FAMILY_NAME}</span>
      </header>

      <h1 className="apna-heading">Adhuri baat</h1>

      <div
        className="apna-empty-card"
        style={{ justifyContent: "flex-start", paddingTop: "12px" }}
      >
        <FamilyAvatar member={SHARMA_MEMBERS.dadi} size={74} />
        <h2 className="apna-empty-title">
          {edition.suggestedQuestion ??
            "When does the masala go in the mango pickle?"}
        </h2>
        <p className="apna-empty-body">
          A gentle question saved from your family’s latest note for your next
          real call with Dadi.
        </p>
        <div
          style={{
            display: "grid",
            gap: "10px",
            width: "100%",
            marginTop: "8px",
          }}
        >
          <button
            type="button"
            className="apna-btn-primary"
            onClick={() => setCallSheetTarget("Dadi")}
          >
            <Phone size={18} />
            Call Dadi (preview)
          </button>
          <button
            type="button"
            className="apna-btn-secondary"
            onClick={() => navigateTo("radio", "forward")}
          >
            <Play size={16} />
            Listen to Family Radio
          </button>
        </div>
      </div>
    </div>
  );

  const renderFamily = () => (
    <div
      className={`apna-content apna-trans-tab ${showMiniPlayer ? "has-mini" : ""}`}
    >
      <header className="apna-header">
        <BrandLogo variant="dark" height={28} />
        <span className="apna-sandbox-note">Sample sandbox</span>
      </header>
      <h1 className="apna-heading">{SANDBOX_FAMILY_NAME}</h1>
      <p className="apna-muted">
        Switch between household views inside this sandbox to hear how APNA
        feels for Rohan and for Dadi.
      </p>

      <div className="apna-row-list">
        {(["rohan", "dadi", "anjali", "papa"] as ActorId[]).map((id) => {
          const m = SHARMA_MEMBERS[id];
          const isCurrent = id === activeActor;
          return (
            <button
              key={id}
              type="button"
              className="apna-person-row"
              onClick={() => {
                setActiveActor(id);
                setToastMsg(`Viewing as ${m.name}`);
                navigateTo(id === "dadi" ? "dadi-home" : "ghar", "tab");
              }}
            >
              <FamilyAvatar member={m} size={48} />
              <div className="apna-person-body">
                <p className="apna-person-name">
                  {m.name} {isCurrent ? "· Active" : ""}
                </p>
                <p className="apna-person-text">{m.role}</p>
              </div>
              <ChevronRight size={18} className="apna-chevron" />
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="apna-btn-secondary"
        onClick={() => setResetSheetOpen(true)}
      >
        <RotateCcw size={16} />
        Reset sample data
      </button>
    </div>
  );

  return (
    <div className="apna-viewport">
      {/* Screen-reader live announcements */}
      <div className="apna-sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* Single shared audio element for persistent playback */}
      {activeAudioUrl && (
        <audio
          ref={sharedAudioRef}
          src={activeAudioUrl}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onEnded={() => {
            setIsPlaying(false);
            setIsCompleted(true);
            setAnnouncement("Finished playing family radio.");
          }}
        />
      )}

      {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}

      <div className="apna-desktop-layout">
        <main className="apna-shell">
          {screen === "ghar" && renderGhar()}
          {screen === "dadi-home" && renderDadiHome()}
          {screen === "record" && (
            <RecordView
              member={currentMember}
              onBack={() =>
                navigateTo(activeActor === "dadi" ? "dadi-home" : "ghar", "back")
              }
              onComplete={(captured) => {
                setDraft(captured);
                setSubmitError(null);
                navigateTo("review", "forward");
              }}
            />
          )}
          {screen === "review" && draft && (
            <ReviewView
              member={currentMember}
              draft={draft}
              isSubmitting={isSubmitting}
              submitError={submitError}
              onBack={() => navigateTo("record", "back")}
              onRecordAgain={() => navigateTo("record", "back")}
              onRetryTranscribe={() => void handleRetryTranscribe()}
              onShare={(editedText) => void handleShareNote(editedText)}
            />
          )}
          {screen === "radio" && (
            <RadioView
              speakerMember={editionSpeakerMember}
              edition={edition}
              activeSource={activeAudioSource}
              hasOriginalAudio={hasMatchingOriginalAudio}
              hasActiveAudio={Boolean(activeAudioUrl)}
              isPlaying={isPlaying}
              isCompleted={isCompleted}
              currentTime={currentTime}
              duration={duration}
              narrationError={narrationError}
              isGeneratingAudio={isGeneratingAudio}
              onBack={() =>
                navigateTo(activeActor === "dadi" ? "dadi-home" : "ghar", "back")
              }
              onSwitchLanguage={(lang) => void handleSwitchLanguage(lang)}
              onToggleSource={() => {
                pauseSharedAudio();
                setActiveAudioSource((prev) =>
                  prev === "original" ? "narration" : "original"
                );
              }}
              onTogglePlay={toggleSharedPlay}
              onSeek={handleSeek}
              onReplay={handleReplay}
              onReply={() => {
                setReplyParentNoteId(edition.sourceIds[0] ?? notes[0]?.id ?? null);
                navigateTo("record", "forward");
              }}
            />
          )}
          {screen === "yaadein" && renderYaadein()}
          {screen === "calls" && renderCalls()}
          {screen === "family" && renderFamily()}

          {showMiniPlayer && (
            <MiniPlayer
              speakerMember={editionSpeakerMember}
              title={edition.headline || "Ghar ki khabar"}
              subtitle={
                activeAudioSource === "original"
                  ? `${edition.speaker}’s original voice`
                  : `${edition.speaker} · Family Radio`
              }
              isPlaying={isPlaying}
              currentTime={currentTime}
              duration={duration}
              onTogglePlay={toggleSharedPlay}
              onExpand={() => navigateTo("radio", "forward")}
              onDismiss={() => {
                pauseSharedAudio();
                setMiniDismissed(true);
              }}
            />
          )}

          {showBottomNav && (
            <BottomNav
              active={activeNavTab}
              onNavigate={handleNav}
              onRecord={() => {
                setReplyParentNoteId(null);
                navigateTo("record", "forward");
              }}
            />
          )}
        </main>

        {/* Quiet desktop companion rail (visible >= 960px) */}
        <aside className="apna-desktop-rail" aria-label="Sharma family overview">
          {latestNote && (
            <div className="apna-rail-card">
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <FamilyAvatar
                    member={
                      SHARMA_MEMBERS[latestNote.authorId] ?? SHARMA_MEMBERS.rohan
                    }
                    size={36}
                  />
                  <div>
                    <p className="apna-person-name" style={{ fontSize: "14px" }}>
                      Latest from {latestNote.authorName}
                    </p>
                    <p className="apna-muted" style={{ fontSize: "12px" }}>
                      {formatRelativeNoteTime(latestNote.createdAt)} ·{" "}
                      {latestNote.locale === "hi-IN" ? "Hindi" : "English"}
                    </p>
                  </div>
                </div>
              </div>
              <p className="apna-rail-transcript">“{latestNote.transcript}”</p>
              <button
                type="button"
                className="apna-btn-secondary"
                style={{ minHeight: "44px", fontSize: "14px" }}
                onClick={() => navigateTo("radio", "forward")}
              >
                <Play size={15} fill="currentColor" />
                Open in Family Radio
              </button>
            </div>
          )}

          <div className="apna-rail-card">
            <h2 className="apna-rail-title">{SANDBOX_FAMILY_NAME}</h2>
            <div className="apna-row-list">
              {(["rohan", "dadi", "anjali", "papa"] as ActorId[]).map((id) => {
                const m = SHARMA_MEMBERS[id];
                const isCurrent = id === activeActor;
                return (
                  <button
                    key={id}
                    type="button"
                    className="apna-person-row"
                    style={{ minHeight: "56px", padding: "8px 6px" }}
                    onClick={() => {
                      setActiveActor(id);
                      setToastMsg(`Viewing as ${m.name}`);
                      navigateTo(id === "dadi" ? "dadi-home" : "ghar", "tab");
                    }}
                  >
                    <FamilyAvatar member={m} size={38} />
                    <div className="apna-person-body">
                      <p
                        className="apna-person-name"
                        style={{ fontSize: "14.5px" }}
                      >
                        {m.name} {isCurrent ? "· Active" : ""}
                      </p>
                      <p className="apna-person-text" style={{ fontSize: "12.5px" }}>
                        {m.role}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* Reusable Bottom Sheet: Call Preview (safe — never dials a real number) */}
      <BottomSheet
        open={Boolean(callSheetTarget)}
        title={`Call ${callSheetTarget ?? ""}`}
        onClose={() => setCallSheetTarget(null)}
      >
        <p className="apna-muted" style={{ fontSize: "15px" }}>
          In real household mode, tapping below hands off to your phone app so
          you can call {callSheetTarget} directly. No real number is dialled in
          this sandbox preview.
        </p>
        <div className="apna-callout" style={{ fontSize: "13.5px" }}>
          APNA never records phone calls or dials automatically.
        </div>
        <button
          type="button"
          className="apna-btn-primary"
          onClick={() => {
            setCallSheetTarget(null);
            setToastMsg("Call preview dismissed");
          }}
        >
          Got it
        </button>
      </BottomSheet>

      {/* Reusable Bottom Sheet: Confirm Sample Reset */}
      <BottomSheet
        open={resetSheetOpen}
        title="Reset sample family?"
        onClose={() => setResetSheetOpen(false)}
      >
        <p className="apna-muted" style={{ fontSize: "15px" }}>
          This restores the initial Sharma family notes and clears any audio
          recorded in this browser tab.
        </p>
        <button
          type="button"
          className="apna-btn-primary"
          style={{ background: "var(--record)" }}
          onClick={confirmResetSampleData}
        >
          Reset sample data
        </button>
        <button
          type="button"
          className="apna-btn-secondary"
          onClick={() => setResetSheetOpen(false)}
        >
          Cancel
        </button>
      </BottomSheet>

      {toastMsg && <ToastNotice message={toastMsg} />}
    </div>
  );
}
