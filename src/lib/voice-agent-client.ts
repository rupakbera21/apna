"use client";
import { pihuPlaybackTone } from "./pihu-tone";


import type { SaathiLocale } from "@/lib/voice-saathi-constants";
import {
  getSaathiGoodbye,
  SAATHI_CONNECT_TIMEOUT_SECONDS,
  SAATHI_GREETINGS,
  SAATHI_IDLE_TIMEOUT_MS,
  SAATHI_LANGUAGE_NAME,
  SAATHI_SAFETY_CAP_MS,
  speakGoodbyeOnce,
} from "./voice-saathi-constants";

// Visual gain only. Do not amplify, record or re-open the audio stream.
// A soft knee makes quiet speech visible while keeping room noise near rest.
export function saathiMicEnergy(rms: number): number {
  if (!Number.isFinite(rms) || rms <= 0.003) return 0;
  const signal = rms - 0.003;
  return Math.min(1, 1.16 * signal / (signal + 0.04));
}

export const VOICE_RUNTIME_HEADER_NAME = "X-APNA-Voice-Request";
export const VOICE_RUNTIME_HEADER_VALUE = "1";
export const VOICE_IDLE_TIMEOUT_MS = SAATHI_IDLE_TIMEOUT_MS;
export const VOICE_MAX_SESSION_MS = SAATHI_SAFETY_CAP_MS;
export const VOICE_CONNECT_TIMEOUT_SECONDS = SAATHI_CONNECT_TIMEOUT_SECONDS;

export type VoiceSessionStatus =
  | "idle"
  | "connecting"
  | "listening"
  | "responding"
  | "muted"
  | "stopping"
  | "ended"
  | "review"
  | "error";

export type VoiceErrorCode =
  | "mic-denied"
  | "offline"
  | "unsupported"
  | "timeout"
  | "session-cap"
  | "disconnected"
  | "connect-failed";

export interface VoiceTranscriptEvent {
  role: "user" | "agent";
  content: string;
}

export interface VoiceClientHandle {
  /** End an established conversation politely. Returns false during setup. */
  finish: () => boolean;
  stop: () => Promise<void>;
  setMuted: (muted: boolean) => void;
}

interface StartVoiceOptions {
  locale: SaathiLocale;
  isDadi?: boolean;
  senior?: boolean;
  onStatus: (status: VoiceSessionStatus) => void;
  onTranscript: (ev: VoiceTranscriptEvent) => void;
  onAudioLevel?: (level: number, direction: "input" | "output") => void;
  onIdleDeadlineChange?: (remainingMs: number | null) => void;
  onGoodbye?: (text: string) => void;
  onError: (code: VoiceErrorCode) => void;
  onEnd: () => void;
  isCurrent: () => boolean;
}

export function isVoiceBrowserSupported(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(
    window.isSecureContext &&
      Boolean(navigator?.mediaDevices?.getUserMedia) &&
      typeof WebSocket !== "undefined" &&
      (window.AudioContext || (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext)
  );
}

function stopStreamTracks(stream: MediaStream | null | undefined) {
  if (!stream) return;
  try {
    for (const track of stream.getTracks()) {
      try {
        track.stop();
      } catch {
        // Ignore individual track stop errors
      }
    }
  } catch {
    // Ignore
  }
}

function isTerminalMicError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const name = (err as { name?: string }).name ?? "";
  return name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError";
}

/**
 * Synchronously creates a cancellable Voice Agent session controller BEFORE
 * any dynamic import, signing fetch, or microphone permission prompt awaits.
 *
 * Guarantees:
 * - Pre-acquires ONE MediaStream before opening a WebSocket (so denial never
 *   opens a socket, retries 3×, or leaks a page error).
 * - Immediately stops late MediaStreamTracks if Stop fires during getUserMedia.
 * - Subscribes to `waitForDisconnect()` so remote socket close (e.g. 1011)
 *   tears down the mic immediately without waiting for the 15s idle timeout.
 * - Clears the SDK's `_apnaFlushInterval` on stop/disconnect.
 */
export function createVoiceAgentSession(opts: StartVoiceOptions): VoiceClientHandle {
  let cancelled = false;
  let captureReady = false;
  let transportConnected = false;
  let stopped = false;
  let isMuted = false;
  let stopPromise: Promise<void> | null = null;
  let idleTimer: ReturnType<typeof setTimeout> | null = null;
  let maxTimer: ReturnType<typeof setTimeout> | null = null;
  let cancelGoodbye: (() => void) | null = null;
  let preAcquiredStream: MediaStream | null = null;
  let lastMeterAt = -Infinity;
  let peakSinceFrame = 0;
  let wasSpeaking = false;
  let idleArmed = false;
  let lastUserTranscript = "";
  let lastTranscriptAt = -Infinity;
  let sessionStartPerf = 0;

  const pauseIdleWindow = () => {
    if (idleTimer) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
    idleArmed = false;
    opts.onIdleDeadlineChange?.(null);
  };

  const armIdleWindow = (force = false) => {
    if (stopped || cancelled || isMuted || (!force && idleArmed)) return;
    if (idleTimer) clearTimeout(idleTimer);
    idleArmed = true;
    const elapsed = sessionStartPerf > 0 ? performance.now() - sessionStartPerf : 0;
    const capRemaining = Math.max(0, VOICE_MAX_SESSION_MS - elapsed);
    const waitMs = Math.min(VOICE_IDLE_TIMEOUT_MS, capRemaining);
    opts.onIdleDeadlineChange?.(waitMs);
    idleTimer = setTimeout(() => { finish(); }, waitMs);
  };
  let activeAgent: {
    stop: () => Promise<void>;
    mute: () => void;
    unmute: () => void;
    _apnaFlushInterval?: ReturnType<typeof setInterval> | null;
  } | null = null;
  const trackedStreams = new Set<MediaStream>();

  const clearTimers = () => {
    if (idleTimer) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
    if (maxTimer) {
      clearTimeout(maxTimer);
      maxTimer = null;
    }
    if (activeAgent?._apnaFlushInterval) {
      clearInterval(activeAgent._apnaFlushInterval);
      activeAgent._apnaFlushInterval = null;
    }
    opts.onIdleDeadlineChange?.(null);
    opts.onAudioLevel?.(0, "input");
  };

  const stopAllStreams = () => {
    stopStreamTracks(preAcquiredStream);
    preAcquiredStream = null;
    for (const stream of trackedStreams) {
      stopStreamTracks(stream);
    }
    trackedStreams.clear();
  };

  const cleanup = (abortGoodbye = true): Promise<void> => {
    cancelled = true;
    captureReady = false;
    transportConnected = false;
    if (abortGoodbye && cancelGoodbye) {
      cancelGoodbye();
      cancelGoodbye = null;
    }
    clearTimers();
    stopAllStreams();
    if (stopPromise) return stopPromise;
    stopped = true;
    stopPromise = (async () => {
      try {
        if (activeAgent) {
          await activeAgent.stop();
        }
      } catch {
        // Idempotent cleanup — ignore partial teardown errors
      } finally {
        clearTimers();
        stopAllStreams();
      }
    })();
    return stopPromise;
  };

  // Announce normal endings exactly once. Teardown stops every mic track
  // synchronously. A privacy exit, teardown during setup or error stays silent.
  const finish = (): boolean => {
    if (stopped || cancelled || !opts.isCurrent() || !transportConnected || !captureReady) return false;
    const farewell = getSaathiGoodbye(opts.locale, Boolean(opts.isDadi));
    const closing = cleanup(false);
    opts.onStatus("ended");
    opts.onGoodbye?.(farewell);
    void closing.then(() => {
      if (!opts.isCurrent()) return;
      cancelGoodbye = speakGoodbyeOnce(opts.locale, () => {
        cancelGoodbye = null;
        if (opts.isCurrent()) opts.onEnd();
      }, farewell);
    });
    return true;
  };

  const handle: VoiceClientHandle = {
    finish,
    stop: cleanup,
    setMuted: (muted: boolean) => {
      if (stopped || cancelled) return;
      isMuted = muted;
      if (muted) {
        peakSinceFrame = 0;
        lastUserTranscript = "";
        pauseIdleWindow();
        opts.onAudioLevel?.(0, "input");
        if (captureReady && activeAgent) activeAgent.mute();
        opts.onStatus("muted");
      } else {
        if (captureReady && activeAgent) activeAgent.unmute();
        if (captureReady && transportConnected) {
          opts.onStatus("listening");
          armIdleWindow(true);
        } else {
          opts.onStatus("connecting");
        }
      }
    },
  };

  void (async () => {
    if (!navigator.onLine) {
      await cleanup();
      if (opts.isCurrent()) opts.onError("offline");
      return;
    }
    if (!isVoiceBrowserSupported()) {
      await cleanup();
      if (opts.isCurrent()) opts.onError("unsupported");
      return;
    }

    opts.onStatus("connecting");

    // 1. Pre-acquire ONE microphone stream BEFORE minting any session or opening a socket.
    //    NotAllowedError / SecurityError is immediately terminal (zero retries, zero sockets).
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      trackedStreams.add(stream);
      if (cancelled || !opts.isCurrent()) {
        stopStreamTracks(stream);
        trackedStreams.delete(stream);
        await cleanup();
        return;
      }
      preAcquiredStream = stream;
    } catch (err) {
      const wasCancelled = cancelled;
      await cleanup();
      if (!wasCancelled && opts.isCurrent()) {
        opts.onError(isTerminalMicError(err) ? "mic-denied" : "connect-failed");
      }
      return;
    }

    // 2. Lazily import the browser SDK AFTER mic is granted and still active.
    let sdk: typeof import("@sarvam/voice-agents-sdk/browser");
    try {
      sdk = await import("@sarvam/voice-agents-sdk/browser");
    } catch {
      const wasCancelled = cancelled;
      await cleanup();
      if (!wasCancelled && opts.isCurrent()) opts.onError("connect-failed");
      return;
    }
    if (cancelled || !opts.isCurrent()) {
      await cleanup();
      return;
    }

    const audioInterface = new sdk.BrowserAudioInterface();
    const internal = audioInterface as unknown as {
      mediaStream?: MediaStream;
      playbackContext?: AudioContext;
      decodeInt16PCM?: (packet: Uint8Array) => Float32Array;
      nextPlayTime?: number;
      getMicStreamWithFallback: () => Promise<MediaStream>;
      start: (cb: (data: Uint8Array) => void) => Promise<void>;
      stop: () => Promise<void>;
    };

    internal.getMicStreamWithFallback = async () => {
      if (cancelled || !opts.isCurrent() || !preAcquiredStream) {
        throw new Error("Voice session cancelled before audio start");
      }
      return preAcquiredStream;
    };

    // SDK 0.0.42 schedules PCM immediately. Place only the first packet
    // slightly ahead on the same Web Audio timeline to absorb startup jitter.
    // Its interrupt() still cancels all scheduled sources, including this one.
    // SDK 0.0.42 decodes only the incoming playback stream here.
    const decode = internal.decodeInt16PCM?.bind(audioInterface);
    if (decode) {
      const tone = pihuPlaybackTone();
      internal.decodeInt16PCM = packet => tone(decode(packet));
    }
    const output = audioInterface.output.bind(audioInterface);
    let firstOutput = true;
    audioInterface.output = async (audio, sampleRate) => {
      if (cancelled || stopped || !opts.isCurrent()) return;
      const context = internal.playbackContext;
      if (firstOutput && audio.length && context && typeof internal.nextPlayTime === "number") {
        firstOutput = false;
        internal.nextPlayTime = Math.max(internal.nextPlayTime, context.currentTime + 0.15);
      }
      await output(audio, sampleRate);
    };

    const origStart = internal.start.bind(audioInterface);
    internal.start = async (cb: (data: Uint8Array) => void) => {
      if (cancelled || !opts.isCurrent()) {
        throw new Error("Voice session cancelled");
      }
      const guardedCb = (data: Uint8Array) => {
        if (cancelled || stopped || !opts.isCurrent()) return;
        cb(data);
      };
      try {
        await origStart(guardedCb);
        if (cancelled || !opts.isCurrent()) {
          stopStreamTracks(internal.mediaStream);
          stopAllStreams();
          throw new Error("Voice session cancelled after audio init");
        }
        captureReady = true;
        if (transportConnected && opts.isCurrent() && !wasSpeaking) {
          opts.onStatus("listening");
        }
      } catch (err) {
        captureReady = false;
        stopStreamTracks(internal.mediaStream);
        stopAllStreams();
        throw err;
      }
    };

    const origStop = internal.stop.bind(audioInterface);
    internal.stop = async () => {
      captureReady = false;
      stopStreamTracks(internal.mediaStream);
      stopAllStreams();
      try {
        await origStop();
      } finally {
        stopStreamTracks(internal.mediaStream);
        stopAllStreams();
      }
    };

    const agent = new sdk.ConversationAgent({
      apiKey: "",
      baseUrl: `${window.location.origin}/api/assistant/voice-runtime/`,
      customHeaders: {
        [VOICE_RUNTIME_HEADER_NAME]: VOICE_RUNTIME_HEADER_VALUE,
      },
      config: {
        org_id: "apna",
        workspace_id: "demo",
        app_id: "guide",
        user_identifier: crypto.randomUUID(),
        user_identifier_type: "custom",
        interaction_type: sdk.InteractionType.CALL,
        input_sample_rate: 16000,
        output_sample_rate: 16000,
        initial_language_name: SAATHI_LANGUAGE_NAME[opts.locale] as never,
        initial_bot_message: opts.senior
          ? opts.locale === "hi-IN" ? "नमस्ते! मैं पीहू हूँ, अपना की एआई साथी। आप कैसे हैं? घर की खबर सुनें?" : "Namaste, I’m Pihu, APNA’s AI guide. Would you like to hear from home?"
          : SAATHI_GREETINGS[opts.locale],
      },
      audioInterface,
      audioLevelCallback: (level: { direction?: string; rms?: number }) => {
        if (stopped || cancelled || !opts.isCurrent()) return;
        if (isMuted) return;
        const output = level?.direction === "output";
        const rms = Number(level?.rms ?? 0);
        if (!Number.isFinite(rms)) return;
        const energy = output ? Math.min(1, Math.max(0, rms * 3.2)) : saathiMicEnergy(rms);
        // Collapse fast SDK callbacks to the canvas cadence, retaining syllable peaks.
        const now = performance.now();
        peakSinceFrame = Math.max(peakSinceFrame, energy);
        if (now - lastMeterAt < 30) return;
        opts.onAudioLevel?.(peakSinceFrame, output ? "output" : "input");
        lastMeterAt = now;
        peakSinceFrame = 0;
      },
      stateCallback: (state: string) => {
        if (stopped || cancelled || !opts.isCurrent()) return;
        if (state === sdk.AgentState.LISTENING) {
          if (isMuted) {
            // Muting must NEVER unmute itself on a LISTENING state update.
            opts.onStatus("muted");
            return;
          }
          if (transportConnected && captureReady) {
            opts.onStatus("listening");
            if (wasSpeaking) {
              wasSpeaking = false;
              armIdleWindow(true);
            } else {
              armIdleWindow(false);
            }
          } else {
            opts.onStatus("connecting");
          }
        } else if (state === sdk.AgentState.SPEAKING) {
          wasSpeaking = true;
          pauseIdleWindow();
          if (!isMuted) opts.onStatus("responding");
        } else if (state === sdk.AgentState.CONNECTING) {
          if (!isMuted) opts.onStatus("connecting");
        }
      },
      transcriptCallback: async (msg: { role: string; content: string }) => {
        if (stopped || cancelled || !opts.isCurrent() || !msg?.content?.trim()) return;
        const clean = msg.content.trim().slice(0, 240);
        // Strictly ignore delayed USER transcripts while muted (no forward, no timer reset, no state change).
        if (msg.role === "user") {
          if (isMuted) return;
          // Ignore transport duplicates, but a deliberate repeated scroll is a new turn.
          const now = performance.now();
          if (clean === lastUserTranscript && now - lastTranscriptAt < 360) return;
          lastUserTranscript = clean;
          lastTranscriptAt = now;
          armIdleWindow(true);
        }
        opts.onTranscript({
          role: msg.role === "user" ? "user" : "agent",
          content: clean,
        });
      },
      endCallback: async () => {
        if (stopped || finish()) return;
        await cleanup();
        if (opts.isCurrent()) opts.onEnd();
      },
    });

    activeAgent = agent as unknown as typeof activeAgent;

    sessionStartPerf = performance.now();
    maxTimer = setTimeout(() => {
      if (!stopped && !cancelled && opts.isCurrent() && !finish()) {
        void cleanup();
        opts.onError("session-cap");
      }
    }, VOICE_MAX_SESSION_MS);

    try {
      await agent.start();
      if (stopped || cancelled || !opts.isCurrent()) {
        await cleanup();
        return;
      }

      // Immediately watch for remote socket close (even code 1011 with no interaction_end!)
      void agent
        .waitForDisconnect()
        .then(async () => {
          if (stopped || cancelled) return;
          await cleanup();
          if (opts.isCurrent()) opts.onError("disconnected");
        })
        .catch(async () => {
          if (stopped || cancelled) return;
          await cleanup();
          if (opts.isCurrent()) opts.onError("disconnected");
        });

      const connected = await agent.waitForConnect(VOICE_CONNECT_TIMEOUT_SECONDS);
      if (!connected || stopped || cancelled || !opts.isCurrent()) {
        const wasCancelled = cancelled;
        await cleanup();
        if (!wasCancelled && opts.isCurrent()) opts.onError("timeout");
        return;
      }
      transportConnected = true;
      if (captureReady && opts.isCurrent() && !wasSpeaking) {
        opts.onStatus("listening");
        armIdleWindow(false);
      }
    } catch (err) {
      const wasCancelled = cancelled;
      await cleanup();
      if (!wasCancelled && opts.isCurrent()) {
        opts.onError(isTerminalMicError(err) ? "mic-denied" : "connect-failed");
      }
    }
  })();

  return handle;
}
