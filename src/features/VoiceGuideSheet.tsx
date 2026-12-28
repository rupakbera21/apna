"use client";

import type { SaathiLocale } from "@/lib/voice-saathi-constants";
import React, { useEffect, useRef, useState } from "react";
import { Check, Mic, MicOff, Play, Square } from "lucide-react";
import type { ActorId, FamilyMember } from "@/lib/contracts";
import { inferNavigation, canAskForNavigation, asNavigation, singleContact } from "@/lib/voice-navigation";
import { resolveVoiceIntent, type VoiceActionProposal } from "@/lib/voice-intent";
import {
  createVoiceAgentSession,
  type VoiceClientHandle,
  type VoiceSessionStatus,
} from "@/lib/voice-agent-client";
import {
  getListeningLabel,
  getSaathiGoodbye,
  SAATHI_STATUS_LABELS,
} from "@/lib/voice-saathi-constants";
import { Pihu } from "@/components/Pihu";
import { BottomSheet } from "@/components/BottomSheet";

interface VoiceGuideSheetProps {
  scene?: string;
  screen: string;
  onVoiceHint: (message: string) => void;
  open: boolean;
  locale: SaathiLocale;
  viewerId: ActorId;
  members: Record<ActorId, FamilyMember>;
  allowedMemberIds?: readonly ActorId[];
  memberAliases?: Partial<Record<ActorId, readonly string[]>>;
  isSharmaDadi: boolean;
  isPrivateMode: boolean;
  canPlayCurrentPrompt: boolean;
  isGeneratingCallsAudio: boolean;
  onClose: () => void;
  onBeforeStartVoice?: () => void;
  onPlayCurrentPrompt: () => void;
  onAskPihu?: () => void;
  onOpenYaadein: () => void;
  onExecuteProposal: (proposal: VoiceActionProposal) => void;
  /** Called when a reversible hands-free command executes so the sheet can minimize to compact strip without ending the session. */
  onMinimizeForNavigation?: () => void;
  /** Optional shared status sink for the persistent compact strip. */
  onCompactStateChange?: (state: {
    active: boolean;
    status: VoiceSessionStatus;
    muted: boolean;
    audioLevel: number;
    goodbyeText: string | null;
    idleSecondsLeft: number | null;
    stop: () => void;
    toggleMute: () => void;
  }) => void;
  /** Optional external stop signal (e.g. persona switch, reset, logout). */
  stopSignal?: number;
}

export function VoiceGuideSheet({
  scene,
  screen,
  onVoiceHint,
  open,
  locale,
  viewerId,
  members,
  allowedMemberIds,
  memberAliases,
  isSharmaDadi,
  isPrivateMode,
  canPlayCurrentPrompt,
  isGeneratingCallsAudio,
  onClose,
  onBeforeStartVoice,
  onPlayCurrentPrompt,
  onAskPihu,
  onOpenYaadein,
  onExecuteProposal,
  onMinimizeForNavigation,
  onCompactStateChange,
  stopSignal,
}: VoiceGuideSheetProps) {
  const hindi = locale === "hi-IN";
  const labels = SAATHI_STATUS_LABELS[locale];
  // Speech preference is scoped to this viewer. UI language stays independent.
  const [voiceChoice, setVoiceChoice] = useState<{ viewer: ActorId; value: SaathiLocale } | null>(null);
  const speechLocale = voiceChoice?.viewer === viewerId ? voiceChoice.value : locale;
  const [readiness, setReadiness] = useState<"checking" | "enabled" | "disabled">("checking");
  const [status, setStatus] = useState<VoiceSessionStatus>("idle");
  const [muted, setMuted] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [goodbyeText, setGoodbyeText] = useState<string | null>(null);
  const [idleSecondsLeft, setIdleSecondsLeft] = useState<number | null>(null);
  const [lastUserCaption, setLastUserCaption] = useState("");
  const [lastUserCapturedAt, setLastUserCapturedAt] = useState<number | null>(null);
  const [lastAgentCaption, setLastAgentCaption] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [docked, setDocked] = useState(false);
  const [proposal, setProposal] = useState<VoiceActionProposal | null>(null);

  const sessionGenRef = useRef(0);
  const handleRef = useRef<VoiceClientHandle | null>(null);
  const startingRef = useRef(false);
  const mutedRef = useRef(false);
  const pendingNavTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleDeadlinePerfRef = useRef<number | null>(null);
  // The SDK subscribes once. Later commands must use the current screen,
  // viewer-visible notes and privacy decisions, even in the compact strip.
  const screenRef = useRef(screen);
  const [inferring,setInferring]=useState(false);
  const modelRef = useRef<AbortController | null>(null);
  const recentRef = useRef<{ id: ActorId; at: number } | null>(null);
  const dispatchRef = useRef(onExecuteProposal);
  React.useLayoutEffect(() => { dispatchRef.current = onExecuteProposal; }, [onExecuteProposal]);

  const clearPendingNav = () => {
    setInferring(false);
    modelRef.current?.abort();
    modelRef.current = null;
    if (pendingNavTimerRef.current) {
      clearTimeout(pendingNavTimerRef.current);
      pendingNavTimerRef.current = null;
    }
  };

  React.useLayoutEffect(() => {
    screenRef.current = screen;
    clearPendingNav();
    recentRef.current = null;
  }, [screen]);

  const stopAndClear = async (keepReview = false) => {
    sessionGenRef.current += 1;
    startingRef.current = false;
    mutedRef.current = false;
    clearPendingNav();
    idleDeadlinePerfRef.current = null;
    setIdleSecondsLeft(null);
    const h = handleRef.current;
    handleRef.current = null;
    setMuted(false);
    setAudioLevel(0);
    if (!keepReview) {
      setLastUserCaption("");
      setLastUserCapturedAt(null);
      setLastAgentCaption("");
      setProposal(null);
      setErrorMsg(null);
      setGoodbyeText(null);
    }
    if (h) {
      if (!keepReview) setStatus("stopping");
      await h.stop();
    }
    if (!keepReview) {
      setStatus("idle");
    }
  };

  const stopAndClearRef = useRef(stopAndClear);
  stopAndClearRef.current = stopAndClear;

  const finishSession = () => {
    clearPendingNav();
    if (!handleRef.current?.finish()) void stopAndClearRef.current(false);
  };

  // Permanent lifecycle listeners owned for the lifetime of the stable sheet owner.
  // Works identically in full sheet, compact strip, muted, pending permission/signing, and farewell.
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) {
        void stopAndClearRef.current(false);
      }
    };
    const onPageHide = () => {
      void stopAndClearRef.current(false);
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
      void stopAndClearRef.current(false);
    };
  }, []);

  // Tick remaining idle seconds smoothly from the monotonic deadline (no per-second aria-live spam).
  useEffect(() => {
    if (status !== "listening" || idleDeadlinePerfRef.current === null) {
      return;
    }
    const id = window.setInterval(() => {
      const deadline = idleDeadlinePerfRef.current;
      if (deadline === null) {
        setIdleSecondsLeft(null);
        return;
      }
      const rem = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
      setIdleSecondsLeft(rem);
    }, 500);
    return () => window.clearInterval(id);
  }, [status, idleSecondsLeft]);

  const toggleMute = () => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    if (next) {
      recentRef.current = null;
      clearPendingNav();
      idleDeadlinePerfRef.current = null;
      setIdleSecondsLeft(null);
      setAudioLevel(0);
    }
    setMuted(next);
    handleRef.current?.setMuted(next);
  };

  // External hard stop (persona switch, logout, reset, private entry)
  useEffect(() => {
    if (stopSignal && stopSignal > 0) {
      setVoiceChoice(null);
      void stopAndClear(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopSignal]);

  // Publish live session state (and visible farewell when ended) to the compact persistent strip in ApnaApp
  useEffect(() => {
    const isSessionActive =
      status === "connecting" ||
      status === "listening" ||
      status === "responding" ||
      status === "muted" ||
      status === "stopping" ||
      (status === "ended" && Boolean(goodbyeText));
    onCompactStateChange?.({
      active: isSessionActive,
      status,
      muted,
      audioLevel,
      goodbyeText,
      idleSecondsLeft,
      stop: finishSession,
      toggleMute,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, muted, audioLevel, goodbyeText, idleSecondsLeft, onCompactStateChange]);

  // Readiness check strictly scoped to sheet open / private mode.
  // Never detaches pagehide / visibilitychange listeners when minimized.
  useEffect(() => {
    if (!open) {
      setDocked(false);
      return;
    }
    if (isPrivateMode) {
      setReadiness("disabled");
      return;
    }
    let cancelled = false;
    if (readiness === "checking") {
      void fetch("/api/assistant/voice-session", { method: "POST" })
        .then((res) => (cancelled || !res.ok ? null : res.json()))
        .then((data: { enabled?: boolean } | null) => {
          if (!cancelled) {
            setReadiness(data?.enabled ? "enabled" : "disabled");
          }
        })
        .catch(() => {
          if (!cancelled) setReadiness("disabled");
        });
    }
    return () => {
      cancelled = true;
    };
  }, [open, isPrivateMode, readiness]);

  const handleStart = async () => {
    if (
      readiness !== "enabled" ||
      startingRef.current ||
      status === "connecting" ||
      status === "listening" ||
      status === "responding" ||
      status === "stopping"
    ) {
      return;
    }
    startingRef.current = true;
    const prevHandle = handleRef.current;
    handleRef.current = null;
    if (prevHandle) await prevHandle.stop();
    onBeforeStartVoice?.();

    const gen = ++sessionGenRef.current;
    recentRef.current = null;
    mutedRef.current = false;
    clearPendingNav();
    idleDeadlinePerfRef.current = null;
    setIdleSecondsLeft(null);
    setMuted(false);
    setErrorMsg(null);
    setGoodbyeText(null);
    setLastUserCaption("");
    setLastUserCapturedAt(null);
    setLastAgentCaption("");
    setProposal(null);
    setAudioLevel(0);
    setDocked(true);
    setStatus("connecting");

    const h = createVoiceAgentSession({
      locale: speechLocale,
      senior: members[viewerId]?.simpleView,
      isCurrent: () => sessionGenRef.current === gen,
      onStatus: (next) => {
        if (sessionGenRef.current !== gen) return;
        if (next === "muted") mutedRef.current = true;
        else if (next === "listening" && !mutedRef.current) mutedRef.current = false;
        setStatus(next);
      },
      onAudioLevel: (lvl) => {
        if (sessionGenRef.current === gen) setAudioLevel(lvl);
      },
      onIdleDeadlineChange: (remainingMs) => {
        if (sessionGenRef.current !== gen) return;
        if (remainingMs === null) {
          idleDeadlinePerfRef.current = null;
          setIdleSecondsLeft(null);
        } else {
          idleDeadlinePerfRef.current = performance.now() + remainingMs;
          setIdleSecondsLeft(Math.max(0, Math.ceil(remainingMs / 1000)));
        }
      },
      onGoodbye: (resolvedFarewell) => {
        if (sessionGenRef.current === gen) {
          clearPendingNav();
          idleDeadlinePerfRef.current = null;
          setIdleSecondsLeft(null);
          setErrorMsg(null);
          setGoodbyeText(resolvedFarewell || getSaathiGoodbye(speechLocale, isSharmaDadi));
          setAudioLevel(0);
          setStatus("ended");
        }
      },
      onTranscript: (ev) => {
        if (sessionGenRef.current !== gen) return;
        if (ev.role === "user") {
          // Defense in depth: strictly ignore delayed user transcripts while muted.
          if (mutedRef.current) return;
          const trimmed = ev.content.trim();
          if (!trimmed) return;
          setErrorMsg(null);
          setLastUserCaption(trimmed);
          setLastUserCapturedAt(Date.now());
          const resolved = resolveVoiceIntent({
            utterance: trimmed,
            viewerId,
            members,
            allowedMemberIds,
            memberAliases,
            locale: speechLocale,
            now: new Date(),
          });
          const hint = (message: string) => {
            if (document.querySelector('[data-saathi-guide]')) setErrorMsg(message);
            else onVoiceHint(message);
          };
          // Explicit STOP wins immediately — cancel any pending navigation and tear down.
          if (resolved.kind === "STOP") {
            clearPendingNav();
            finishSession();
            return;
          }
          // Negation / cancellation cancels any buffered navigation and keeps session alive.
          if (resolved.kind === "CANCEL_ACTION") {
            recentRef.current = null;
            clearPendingNav();
            return;
          }
          // Short correction window for reversible navigation only. A replacement
          // transcript (including a clarification) invalidates the pending action.
          clearPendingNav();
          // Keep only a single local contact hint for one short follow-up.
          // No previous turn, family data or agent speech is sent to the model.
          const prior = recentRef.current;
          recentRef.current = null;
          if (resolved.kind === "NONE") {
            if (!canAskForNavigation(trimmed)) {
              hint(hindi ? "कृपया एक पन्ने या बटन का नाम बोलें।" : "Say the name of a page or control.");
              return;
            }
            const initialDialog = voiceDialogContext();
            if (initialDialog && initialDialog !== "guide") return;
            const navScope = { members, allowedMemberIds, memberAliases };
            const mentioned = singleContact(trimmed, viewerId, navScope);
            const recent = prior && performance.now() - prior.at < 15000 ? prior.id : undefined;
            if (mentioned) recentRef.current = { id: mentioned, at: performance.now() };
            const activeScreen = screenRef.current;
            pendingNavTimerRef.current = setTimeout(async () => {
              pendingNavTimerRef.current = null;
              if (sessionGenRef.current !== gen || mutedRef.current || activeScreen !== screenRef.current) return;
              const controller = new AbortController();
              setInferring(true);
              modelRef.current = controller;
              const timeout = setTimeout(() => controller.abort(), 5000);
              const action = await inferNavigation({
                text: trimmed, screen: activeScreen, locale: speechLocale, hasRecentContact: !!recent,
              }, controller.signal).catch(() => null);
              clearTimeout(timeout);
              if(controller===modelRef.current)setInferring(false);
              if (controller !== modelRef.current || sessionGenRef.current !== gen ||
                  mutedRef.current || activeScreen !== screenRef.current) return;
              modelRef.current = null;
              if (voiceDialogContext() !== initialDialog) return;
              const target = controller.signal.aborted ? null : asNavigation(action, trimmed, viewerId, recent, navScope);
              if (!target) {
                hint(hindi ? "कहाँ चलें? घर, यादें, कॉल्स या परिवार?" : "Where to? Home, memories, Calls or family?");
                return;
              }
              if (target.kind === "STOP") { finishSession(); return; }
              dispatchRef.current(target);
              onMinimizeForNavigation?.();
            }, 180);
            return;
          }
          if (resolved.kind === "CLARIFY") {
            hint(resolved.message);
            return;
          }
          // A draft opens review only. Confirmation is a separate explicit turn
          // on that same dialog. Never carry a command across a changed sheet.
          const initialDialog = voiceDialogContext();
          const initialScreen = screenRef.current;
          pendingNavTimerRef.current = setTimeout(() => {
            pendingNavTimerRef.current = null;
            if (sessionGenRef.current !== gen || mutedRef.current) return;
            if (screenRef.current !== initialScreen || voiceDialogContext() !== initialDialog) return;
            dispatchRef.current(resolved);
            onMinimizeForNavigation?.();
          }, 180);
        } else {
          setLastAgentCaption(ev.content);
        }
      },
      onError: (code) => {
        if (sessionGenRef.current !== gen) return;
        clearPendingNav();
        startingRef.current = false;
        handleRef.current = null;
        idleDeadlinePerfRef.current = null;
        setIdleSecondsLeft(null);
        setAudioLevel(0);
        setStatus("error");
        const map: Record<string, string> = hindi
          ? {
              "mic-denied": "माइक्रोफ़ोन की अनुमति नहीं मिली। नीचे दिए बटन से आगे बढ़ें।",
              offline: "इंटरनेट बंद है। नीचे बटन से काम करें।",
              unsupported: "यह ब्राउज़र लाइव वॉयस को सपोर्ट नहीं करता।",
              timeout: "कनेक्ट होने में समय लगा। फिर कोशिश करें या नीचे बटन चुनें।",
              "session-cap": "लंबी बातचीत पूरी हुई। फिर से बोलने के लिए बटन दबाएँ।",
              disconnected: "वॉयस कनेक्शन बंद हो गया। फिर कोशिश करें या नीचे बटन चुनें।",
              "connect-failed": "अभी वॉयस सहायक से बात नहीं हो सकी। नीचे बटन चुनें।",
            }
          : {
              "mic-denied": "Microphone permission was denied. Use the tap shortcuts below.",
              offline: "You appear to be offline. Use the tap shortcuts below.",
              unsupported: "This browser does not support live voice sessions.",
              timeout: "Voice connection timed out. Try again or use the tap buttons below.",
              "session-cap": "Session reached the maximum length. Tap Start voice to talk again.",
              disconnected: "Voice connection dropped. Try again or use the tap buttons below.",
              "connect-failed": "Could not start the voice assistant right now. Use the buttons below.",
            };
        setErrorMsg(map[code] ?? map["connect-failed"]);
      },
      isDadi: isSharmaDadi,
      onEnd: () => {
        if (sessionGenRef.current === gen) {
          clearPendingNav();
          startingRef.current = false;
          handleRef.current = null;
          idleDeadlinePerfRef.current = null;
          setIdleSecondsLeft(null);
          setAudioLevel(0);
          setGoodbyeText(null);
          setLastUserCaption("");
          setLastAgentCaption("");
          setStatus("idle");
        }
      },
    });
    startingRef.current = false;
    handleRef.current = h;
  };

  const handleFinishAndReview = async () => {
    const caption = lastUserCaption.trim();
    const utteranceTime = lastUserCapturedAt ? new Date(lastUserCapturedAt) : new Date();
    await stopAndClear(true);
    const resolved = resolveVoiceIntent({
      utterance: caption,
      viewerId,
      members,
      allowedMemberIds,
      memberAliases,
      locale,
      now: utteranceTime,
    });
    setProposal(resolved);
    setStatus("review");
  };

  const active =
    status === "connecting" ||
    status === "listening" ||
    status === "responding" ||
    status === "muted" ||
    status === "stopping";
  const captureActive = status === "listening" || status === "responding" || status === "muted";

  const statusText =
    status === "stopping"
      ? labels.stopping
      : status === "connecting"
        ? labels.connecting
        : status === "responding"
          ? labels.responding
          : status === "muted"
            ? labels.muted
            : getListeningLabel(locale, isSharmaDadi);

  // Keep the live controls on the actual page. Expanding never reacquires the mic.
  if (open && captureActive && docked) {
    return <section className="pihu-dock" role="dialog" aria-modal="false" aria-label="Pihu"
      onKeyDown={e=>{if(e.key==="Escape"){e.stopPropagation();finishSession()}}}>
      <div data-saathi-guide="">
        <button type="button" className="pihu-more" onClick={()=>setDocked(false)}
          aria-label={hindi?"पीहू का पूरा पैनल खोलें":"Expand Pihu controls"}>
          <Pihu scene={scene} size={46} level={muted?0:audioLevel}
            mood={muted?"muted":inferring?"thinking":status}/>
          <span>
            <strong role="status">{inferring&&!muted?SAATHI_STATUS_LABELS[locale].thinking:statusText}</strong>
            <small>{errorMsg || (idleSecondsLeft && idleSecondsLeft<=15 ? idleSecondsLeft+"s" :
              lastUserCaption || (hindi?"विवरण देखें":"Show details"))}</small>
          </span>
        </button>
        <button type="button" className="pihu-toggle" onClick={toggleMute}
          aria-label={muted?(hindi?"माइक चालू":"Unmute"):(hindi?"म्यूट":"Mute")}>
          {muted?<MicOff size={19}/>:<Mic size={19}/>}
        </button>
        <button type="button" className="pihu-end" onClick={finishSession} aria-label={hindi?"बंद करें":"Stop"}>
          <Square size={15} fill="currentColor"/>
        </button>
      </div>
    </section>
  }

  return (
    <BottomSheet
      open={open}
      title={hindi ? "पीहू · APNA" : "Pihu · APNA"}
      onClose={() => {
        void stopAndClear(false);
        onClose();
      }}
    >
      {captureActive && <button type="button" className="apna-btn-secondary" onClick={()=>setDocked(true)}>
        {hindi?"पीहू को छोटा करें":"Minimize Pihu"}
      </button>}
      <div style={{display:"grid",placeItems:"center"}}>
        <Pihu scene={scene} level={muted?0:audioLevel} mood={muted?"muted":inferring?"thinking":status==="review"?"happy":status} size={readiness==="enabled"?132:98}/>
      </div>
      {readiness !== "enabled" ? (
        <div>
          <p role="status" className="apna-muted">{readiness === "checking"
            ? (hindi ? "आवाज़ जाँच रहे हैं…" : "Checking voice availability…")
            : (hindi ? "लाइव बातचीत अभी उपलब्ध नहीं है। नीचे कोई विकल्प चुनें।" : "Live conversation is unavailable. Choose a shortcut below.")}</p>
          {readiness === "disabled" && onAskPihu && <button className="apna-btn-primary" onClick={onAskPihu}>
            {hindi ? "पीहू से एक सवाल पूछें" : "Ask Pihu one question"}
          </button>}
        </div>
      ) : (
        <div data-saathi-guide="" style={{ display: "grid", gap: "12px", justifyItems: "center" }}>


          <p className="apna-muted" style={{ fontSize: "13px", margin: 0, textAlign: "center" }}>
            {hindi
              ? "पीहू एक एआई साथी है। आवाज़ और टेक्स्ट Sarvam AI के पास रह सकते हैं। नए निर्देश समझने के लिए टेक्स्ट Sarvam 105B को भेजा जाता है। सिर्फ़ डेमो की बातें बोलें। कहें “मेरी यादें खोलो”, “नीचे स्क्रॉल करो” या “वापस चलो”।"
              : "Pihu is an AI companion. Sarvam may store voice and text. New requests go to Sarvam 105B as text. Use demo details only. Try “Open my memories”, “Scroll down” or “Go back”."}
          </p>

          {status === "error" && onAskPihu && <button className="apna-btn-secondary" onClick={onAskPihu}>
            {hindi ? "पीहू से एक सवाल पूछें" : "Ask Pihu one question"}
          </button>}
          {goodbyeText && (
            <div className="apna-callout" role="status" style={{ width: "100%", textAlign: "center" }}>
              <p style={{ margin: 0, fontSize: "14.5px", fontWeight: 600 }}>{goodbyeText}</p>
            </div>
          )}

          {(status === "idle" || status === "error") && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between",
              gap: "8px", flexWrap: "wrap", width: "100%" }}>
              <span className="apna-muted" id="saathi-reply-language">
                {hindi ? "जवाब की भाषा" : "Reply language"}
              </span>
              <div className="apna-text-size-toggle" role="group" aria-labelledby="saathi-reply-language">
                {(["hi-IN", "en-IN"] as const).map(value => (
                  <button key={value} type="button" lang={value}
                    className={`apna-size-btn${value === speechLocale ? " active" : ""}`}
                    style={{ minHeight: 48 }}
                    aria-pressed={value === speechLocale}
                    onClick={() => setVoiceChoice({ viewer: viewerId, value })}>
                    {value === "hi-IN" ? "हिन्दी" : "English"}
                  </button>
                ))}
              </div>
            </div>
          )}
          {(status === "idle" || status === "error" || status === "ended") && (
            <button
              type="button"
              className="apna-btn-primary"
              onClick={() => void handleStart()}
            >
              <Mic size={18} />
              <span>{hindi ? "बोलना शुरू करें" : "Start voice"}</span>
            </button>
          )}

          {active && (
            <div className="apna-callout" style={{ width: "100%", display: "grid", gap: "8px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                <strong role="status" aria-live="polite" style={{ fontSize: "14.5px" }}>
                  {inferring&&!muted?SAATHI_STATUS_LABELS[locale].thinking:statusText}
                </strong>
                {status === "listening" &&
                  typeof idleSecondsLeft === "number" &&
                  idleSecondsLeft > 0 &&
                  idleSecondsLeft <= 15 && (
                    <span className="apna-muted" style={{ fontSize: "12.5px" }} aria-live="off">
                      {hindi ? `${idleSecondsLeft} सेकंड शेष` : `${idleSecondsLeft}s left`}
                    </span>
                  )}
              </div>
              {lastUserCaption && (
                <p style={{ margin: 0, fontSize: "13.5px" }}>
                  <strong>{hindi ? "आप: " : "You: "}</strong>
                  {lastUserCaption}
                </p>
              )}
              {lastAgentCaption && (
                <p style={{ margin: 0, fontSize: "13.5px" }}>
                  <strong>APNA: </strong>
                  {lastAgentCaption}
                </p>
              )}
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                <button
                  type="button"
                  className="apna-btn-secondary"
                  disabled={!captureActive}
                  style={{ width: "auto", minHeight: "48px", padding: "0 14px" }}
                  onClick={toggleMute}
                >
                  {muted ? <Mic size={16} /> : <MicOff size={16} />}
                  <span>{muted ? (hindi ? "माइक चालू" : "Unmute") : (hindi ? "म्यूट" : "Mute")}</span>
                </button>
                <button
                  type="button"
                  className="apna-btn-primary"
                  disabled={!lastUserCaption.trim() || status === "stopping"}
                  style={{ width: "auto", minHeight: "48px", padding: "0 14px" }}
                  onClick={() => void handleFinishAndReview()}
                >
                  <Check size={16} />
                  <span>{hindi ? "पूरा करके देखें" : "Finish & review"}</span>
                </button>
                <button
                  type="button"
                  className="apna-btn-danger-link"
                  style={{ minHeight: "48px" }}
                  disabled={status === "stopping"}
                  onClick={finishSession}
                >
                  <Square size={14} fill="currentColor" />
                  <span>{hindi ? "बंद करें" : "Stop"}</span>
                </button>
              </div>
            </div>
          )}

          {status === "review" && proposal && (
            <div className="apna-callout" style={{ width: "100%", display: "grid", gap: "8px" }}>
              <p style={{ margin: 0, fontSize: "14px", fontWeight: 600 }}>{proposal.message}</p>
              {proposal.kind !== "CANCEL_ACTION" && proposal.kind !== "NONE" && proposal.kind !== "STOP" && proposal.kind !== "CLARIFY" && (
                <button
                  type="button"
                  className="apna-btn-primary"
                  onClick={() => {
                    void stopAndClear(false);
                    onClose();
                    onExecuteProposal(proposal);
                  }}
                >
                  <Check size={16} />
                  <span>
                    {proposal.kind === "OPEN_MEMORIES"
                      ? hindi ? "यादें खोलें" : "Open memories"
                      : proposal.kind === "PLAY_UPDATE"
                        ? hindi ? "ख़बर सुनें" : "Play update"
                        : proposal.kind === "OPEN_CONVERSATION"
                          ? hindi ? "अधूरी बात खोलें" : "Open conversation"
                          : proposal.kind === "GO_HOME"
                            ? hindi ? "घर चलें" : "Go home"
                            : proposal.kind === "GO_BACK"
                              ? hindi ? "वापस चलें" : "Go back"
                              : proposal.kind === "DRAFT_REMINDER"
                                ? hindi ? "रिमाइंडर देखें" : "Review reminder"
                                : proposal.message}
                  </span>
                </button>
              )}
              <button
                type="button"
                className="apna-btn-secondary"
                onClick={() => void stopAndClear(false)}
              >
                <span>{hindi ? "फिर कोशिश करें" : "Try again"}</span>
              </button>
            </div>
          )}

          {errorMsg && (
            <p role="alert" className="apna-muted" style={{ fontSize: "13px", margin: 0 }}>
              {errorMsg}
            </p>
          )}
        </div>
      )}

      <div style={{ display: "grid", gap: "10px" }}>
        <button
          type="button"
          className="apna-btn-primary"
          disabled={!canPlayCurrentPrompt || isGeneratingCallsAudio}
          onClick={() => {
            void stopAndClear(false);
            onClose();
            onPlayCurrentPrompt();
          }}
        >
          <Play size={18} fill="currentColor" />
          <span>{hindi ? "ताज़ा सवाल सुनें" : "Play current prompt"}</span>
        </button>
        <button
          type="button"
          className="apna-btn-secondary"
          onClick={() => {
            void stopAndClear(false);
            onClose();
            onOpenYaadein();
          }}
        >
          <span>{hindi ? "मेरी यादें खोलें" : "Open Yaadein"}</span>
        </button>
      </div>
    </BottomSheet>
  );
}

// The full sheet and live dock are two views of one session. Actual review
// dialogs must keep their own identity, even if the dock is earlier in the DOM.
function voiceDialogContext() {
  const dialogs = Array.from(document.querySelectorAll('[role="dialog"],dialog[open]'));
  return dialogs.reverse().find(el => !el.querySelector("[data-saathi-guide]")) ??
    (dialogs.length ? "guide" : null);
}
