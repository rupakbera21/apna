"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Mic, MicOff, Play, Square } from "lucide-react";
import type { ActorId, FamilyMember, SupportedLocale } from "@/lib/contracts";
import { resolveVoiceIntent, type VoiceActionProposal } from "@/lib/voice-intent";
import {
  createVoiceAgentSession,
  type VoiceClientHandle,
  type VoiceSessionStatus,
} from "@/lib/voice-agent-client";
import {
  SAATHI_GOODBYE,
  SAATHI_STATUS_LABELS,
} from "@/lib/voice-saathi-constants";
import { ApnaVoiceAura } from "@/components/ApnaVoiceAura";
import { BottomSheet } from "@/components/BottomSheet";

interface VoiceGuideSheetProps {
  open: boolean;
  locale: SupportedLocale;
  viewerId: ActorId;
  members: Record<ActorId, FamilyMember>;
  isPrivateMode: boolean;
  canPlayCurrentPrompt: boolean;
  isGeneratingCallsAudio: boolean;
  onClose: () => void;
  onBeforeStartVoice?: () => void;
  onPlayCurrentPrompt: () => void;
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
    stop: () => void;
    toggleMute: () => void;
  }) => void;
  /** Optional external stop signal (e.g. persona switch, reset, logout). */
  stopSignal?: number;
}

export function VoiceGuideSheet({
  open,
  locale,
  viewerId,
  members,
  isPrivateMode,
  canPlayCurrentPrompt,
  isGeneratingCallsAudio,
  onClose,
  onBeforeStartVoice,
  onPlayCurrentPrompt,
  onOpenYaadein,
  onExecuteProposal,
  onMinimizeForNavigation,
  onCompactStateChange,
  stopSignal,
}: VoiceGuideSheetProps) {
  const hindi = locale === "hi-IN";
  const labels = SAATHI_STATUS_LABELS[locale];
  const [readiness, setReadiness] = useState<"checking" | "enabled" | "disabled">("checking");
  const [status, setStatus] = useState<VoiceSessionStatus>("idle");
  const [muted, setMuted] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [goodbyeText, setGoodbyeText] = useState<string | null>(null);
  const [lastUserCaption, setLastUserCaption] = useState("");
  const [lastUserCapturedAt, setLastUserCapturedAt] = useState<number | null>(null);
  const [lastAgentCaption, setLastAgentCaption] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [proposal, setProposal] = useState<VoiceActionProposal | null>(null);

  const sessionGenRef = useRef(0);
  const handleRef = useRef<VoiceClientHandle | null>(null);
  const startingRef = useRef(false);
  const lastDispatchedUtteranceRef = useRef<string>("");
  const mountedInSessionRef = useRef(false);

  const stopAndClear = async (keepReview = false) => {
    sessionGenRef.current += 1;
    startingRef.current = false;
    lastDispatchedUtteranceRef.current = "";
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

  // External hard stop (persona switch, logout, reset)
  useEffect(() => {
    if (stopSignal && stopSignal > 0) {
      void stopAndClear(false);
    }
  }, [stopSignal]);

  // Publish live session state to the compact persistent strip in ApnaApp
  useEffect(() => {
    const isSessionActive =
      status === "connecting" ||
      status === "listening" ||
      status === "responding" ||
      status === "muted" ||
      status === "stopping";
    onCompactStateChange?.({
      active: isSessionActive,
      status,
      muted,
      audioLevel,
      stop: () => void stopAndClear(false),
      toggleMute: () => {
        const next = !muted;
        setMuted(next);
        handleRef.current?.setMuted(next);
      },
    });
  }, [status, muted, audioLevel, onCompactStateChange]);

  useEffect(() => {
    if (!open) {
      // Do NOT tear down an active hands-free session when minimized to compact strip.
      if (!mountedInSessionRef.current) {
        void stopAndClear(false);
      }
      return;
    }
    if (isPrivateMode) {
      setReadiness("disabled");
      return;
    }
    let cancelled = false;
    if (readiness === "checking") {
      void fetch("/api/assistant/voice-session", { method: "POST" })
        .then((res) => (cancelled ? null : res.json()))
        .then((data: { enabled?: boolean } | null) => {
          if (!cancelled) {
            setReadiness(data?.enabled ? "enabled" : "disabled");
          }
        })
        .catch(() => {
          if (!cancelled) setReadiness("disabled");
        });
    }

    const onHide = () => {
      if (document.hidden) {
        mountedInSessionRef.current = false;
        void stopAndClear(false);
      }
    };
    const onPageHide = () => {
      mountedInSessionRef.current = false;
      void stopAndClear(false);
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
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
    setErrorMsg(null);
    setGoodbyeText(null);
    setLastUserCaption("");
    setLastUserCapturedAt(null);
    setLastAgentCaption("");
    setProposal(null);
    setAudioLevel(0);
    setStatus("connecting");

    const h = createVoiceAgentSession({
      locale,
      isCurrent: () => sessionGenRef.current === gen,
      onStatus: (next) => {
        if (sessionGenRef.current === gen) setStatus(next);
      },
      onAudioLevel: (lvl) => {
        if (sessionGenRef.current === gen) setAudioLevel(lvl);
      },
      onGoodbye: () => {
        if (sessionGenRef.current === gen) {
          setGoodbyeText(SAATHI_GOODBYE[locale]);
          setAudioLevel(0);
        }
      },
      onTranscript: (ev) => {
        if (sessionGenRef.current !== gen) return;
        if (ev.role === "user") {
          setLastUserCaption(ev.content);
          setLastUserCapturedAt(Date.now());
          const trimmed = ev.content.trim();
          if (trimmed && trimmed !== lastDispatchedUtteranceRef.current) {
            const resolved = resolveVoiceIntent({
              utterance: trimmed,
              viewerId,
              members,
              locale,
              now: new Date(),
            });
            // Explicit STOP takes immediate precedence — release mic & socket right away.
            if (resolved.kind === "STOP") {
              lastDispatchedUtteranceRef.current = trimmed;
              mountedInSessionRef.current = false;
              void stopAndClear(false);
              return;
            }
            // Reversible navigation acts hands-free WITHOUT closing the mic session.
            if (
              resolved.kind === "OPEN_MEMORIES" ||
              resolved.kind === "GO_HOME" ||
              resolved.kind === "GO_BACK" ||
              resolved.kind === "OPEN_CONVERSATION"
            ) {
              lastDispatchedUtteranceRef.current = trimmed;
              mountedInSessionRef.current = true;
              onExecuteProposal(resolved);
              onMinimizeForNavigation?.();
              return;
            }
          }
        } else {
          setLastAgentCaption(ev.content);
        }
      },
      onError: (code) => {
        if (sessionGenRef.current !== gen) return;
        startingRef.current = false;
        handleRef.current = null;
        setAudioLevel(0);
        setStatus("error");
        const map: Record<string, string> = hindi
          ? {
              "mic-denied": "माइक्रोफ़ोन की अनुमति नहीं मिली। नीचे दिए बटन से आगे बढ़ें।",
              offline: "इंटरनेट बंद है। नीचे बटन से काम करें।",
              unsupported: "यह ब्राउज़र लाइव वॉयस को सपोर्ट नहीं करता।",
              timeout: "कनेक्ट होने में समय लगा। फिर कोशिश करें या नीचे बटन चुनें।",
              disconnected: "वॉयस कनेक्शन बंद हो गया। फिर कोशिश करें या नीचे बटन चुनें।",
              "connect-failed": "अभी वॉयस सहायक से बात नहीं हो सकी। नीचे बटन चुनें।",
            }
          : {
              "mic-denied": "Microphone permission was denied. Use the tap shortcuts below.",
              offline: "You appear to be offline. Use the tap shortcuts below.",
              unsupported: "This browser does not support live voice sessions.",
              timeout: "Voice connection timed out. Try again or use the tap buttons below.",
              disconnected: "Voice connection dropped. Try again or use the tap buttons below.",
              "connect-failed": "Could not start the voice assistant right now. Use the buttons below.",
            };
        setErrorMsg(map[code] ?? map["connect-failed"]);
      },
      isDadi: viewerId === "dadi",
      onEnd: () => {
        if (sessionGenRef.current === gen) {
          mountedInSessionRef.current = false;
          startingRef.current = false;
          handleRef.current = null;
          setAudioLevel(0);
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
            : labels.listening;

  return (
    <BottomSheet
      open={open}
      title={hindi ? "अपना साथी" : "APNA Saathi"}
      onClose={() => {
        void stopAndClear(false);
        onClose();
      }}
    >
      {readiness !== "enabled" ? (
        <p className="apna-muted" style={{ fontSize: "14px", margin: 0 }}>
          {hindi
            ? "लाइव वॉयस एजेंट अभी इस सर्वर पर कॉन्फ़िगर नहीं है। आप नीचे बड़े बटन से वही सभी काम कर सकते हैं।"
            : "Live Voice Agents are not configured on this server yet. Use the direct tap shortcuts below."}
        </p>
      ) : (
        <div style={{ display: "grid", gap: "12px", justifyItems: "center" }}>
          <ApnaVoiceAura volume={audioLevel} state={status} variant="full" />

          <p className="apna-muted" style={{ fontSize: "13px", margin: 0, textAlign: "center" }}>
            {hindi
              ? "आवाज़ और बातचीत का टेक्स्ट Sarvam AI के पास रह सकता है। सिर्फ़ डेमो की बातें बोलें। उदाहरण: “मेरी यादें खोलो”।"
              : "APNA uses Sarvam AI for voice. Audio and transcripts may be stored by Sarvam. Use demo details only. Try: “Open my memories”."}
          </p>

          {goodbyeText && (
            <div className="apna-callout" role="status" style={{ width: "100%", textAlign: "center" }}>
              <p style={{ margin: 0, fontSize: "14.5px", fontWeight: 600 }}>{goodbyeText}</p>
            </div>
          )}

          {(status === "idle" || status === "error") && (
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
              <strong role="status" aria-live="polite" style={{ fontSize: "14.5px" }}>
                {statusText}
              </strong>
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
                  onClick={() => {
                    const next = !muted;
                    setMuted(next);
                    handleRef.current?.setMuted(next);
                  }}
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
                  onClick={() => void stopAndClear(false)}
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
              {proposal.kind !== "NONE" && proposal.kind !== "STOP" && proposal.kind !== "CLARIFY" && (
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
                              : hindi ? "रिमाइंडर देखें" : "Review reminder"}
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
