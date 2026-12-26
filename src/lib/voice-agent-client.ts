"use client";

export const VOICE_RUNTIME_HEADER_NAME = "X-APNA-Voice-Request";
export const VOICE_RUNTIME_HEADER_VALUE = "1";
export const VOICE_IDLE_TIMEOUT_MS = 15_000;
export const VOICE_MAX_SESSION_MS = 45_000;
export const VOICE_CONNECT_TIMEOUT_SECONDS = 10;

export type VoiceSessionStatus =
  | "idle"
  | "connecting"
  | "listening"
  | "responding"
  | "muted"
  | "stopping"
  | "review"
  | "error";

export interface VoiceTranscriptEvent {
  role: "user" | "agent";
  content: string;
}

export interface VoiceClientHandle {
  stop: () => Promise<void>;
  setMuted: (muted: boolean) => void;
}

interface StartVoiceOptions {
  onStatus: (status: VoiceSessionStatus) => void;
  onTranscript: (ev: VoiceTranscriptEvent) => void;
  onError: (code: "mic-denied" | "offline" | "unsupported" | "timeout" | "connect-failed") => void;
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

/**
 * Stops every track on a MediaStream safely and idempotently.
 */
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

/**
 * Lazily imports `@sarvam/voice-agents-sdk/browser` and starts ONE bounded
 * browser conversation via APNA's same-origin proxy route.
 *
 * Uses a session-owned cancellation wrapper around BrowserAudioInterface so
 * any late `getUserMedia` resolution after Stop/close/pagehide immediately
 * stops every MediaStreamTrack and never leaves the microphone open.
 */
export async function startVoiceAgentSession(
  opts: StartVoiceOptions
): Promise<VoiceClientHandle> {
  if (!navigator.onLine) {
    opts.onError("offline");
    return { stop: async () => {}, setMuted: () => {} };
  }
  if (!isVoiceBrowserSupported()) {
    opts.onError("unsupported");
    return { stop: async () => {}, setMuted: () => {} };
  }

  let cancelled = false;
  let captureReady = false;
  let stopped = false;
  let stopPromise: Promise<void> | null = null;
  let idleTimer: ReturnType<typeof setTimeout> | null = null;
  let maxTimer: ReturnType<typeof setTimeout> | null = null;
  let activeAgent: { stop: () => Promise<void>; mute: () => void; unmute: () => void } | null = null;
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
  };

  const stopAllStreams = () => {
    for (const stream of trackedStreams) {
      stopStreamTracks(stream);
    }
    trackedStreams.clear();
  };

  const cleanup = (): Promise<void> => {
    cancelled = true;
    captureReady = false;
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
        stopAllStreams();
      }
    })();
    return stopPromise;
  };

  // Synchronous handle returned immediately so Stop works even while importing/connecting
  const handle: VoiceClientHandle = {
    stop: cleanup,
    setMuted: (muted: boolean) => {
      if (stopped || cancelled || !captureReady || !activeAgent) return;
      if (muted) {
        activeAgent.mute();
        opts.onStatus("muted");
      } else {
        activeAgent.unmute();
        opts.onStatus("listening");
      }
    },
  };

  const sdk = await import("@sarvam/voice-agents-sdk/browser");
  if (cancelled || !opts.isCurrent()) {
    await cleanup();
    return handle;
  }

  const audioInterface = new sdk.BrowserAudioInterface();
  const internal = audioInterface as unknown as {
    mediaStream?: MediaStream;
    getMicStreamWithFallback: () => Promise<MediaStream>;
    start: (cb: (data: Uint8Array) => void) => Promise<void>;
    stop: () => Promise<void>;
  };

  const origGetMic = internal.getMicStreamWithFallback.bind(audioInterface);
  internal.getMicStreamWithFallback = async () => {
    if (cancelled || !opts.isCurrent()) {
      throw new Error("Voice session cancelled before mic request");
    }
    const stream = await origGetMic();
    trackedStreams.add(stream);
    if (cancelled || !opts.isCurrent()) {
      stopStreamTracks(stream);
      trackedStreams.delete(stream);
      throw new Error("Voice session cancelled after late mic grant");
    }
    return stream;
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
      if (opts.isCurrent()) {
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
    },
    audioInterface,
    stateCallback: (state: string) => {
      if (stopped || cancelled || !opts.isCurrent()) return;
      if (state === sdk.AgentState.LISTENING) {
        if (captureReady) opts.onStatus("listening");
        else opts.onStatus("connecting");
      } else if (state === sdk.AgentState.SPEAKING) {
        opts.onStatus("responding");
      } else if (state === sdk.AgentState.CONNECTING) {
        opts.onStatus("connecting");
      }
    },
    transcriptCallback: async (msg: { role: string; content: string }) => {
      if (stopped || cancelled || !opts.isCurrent() || !msg?.content?.trim()) return;
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (!stopped && !cancelled && opts.isCurrent()) {
          void cleanup();
          opts.onEnd();
        }
      }, VOICE_IDLE_TIMEOUT_MS);
      opts.onTranscript({
        role: msg.role === "user" ? "user" : "agent",
        content: msg.content.trim().slice(0, 240),
      });
    },
    endCallback: async () => {
      if (stopped) return;
      clearTimers();
      cancelled = true;
      captureReady = false;
      stopAllStreams();
      stopped = true;
      if (opts.isCurrent()) opts.onEnd();
    },
  });

  activeAgent = agent;
  opts.onStatus("connecting");

  maxTimer = setTimeout(() => {
    if (!stopped && !cancelled && opts.isCurrent()) {
      void cleanup();
      opts.onError("timeout");
    }
  }, VOICE_MAX_SESSION_MS);

  idleTimer = setTimeout(() => {
    if (!stopped && !cancelled && opts.isCurrent()) {
      void cleanup();
      opts.onEnd();
    }
  }, VOICE_IDLE_TIMEOUT_MS);

  try {
    await agent.start();
    if (stopped || cancelled || !opts.isCurrent()) {
      await cleanup();
      return handle;
    }
    const connected = await agent.waitForConnect(VOICE_CONNECT_TIMEOUT_SECONDS);
    if (!connected || stopped || cancelled || !opts.isCurrent()) {
      await cleanup();
      if (opts.isCurrent() && !cancelled) opts.onError("timeout");
      return handle;
    }
    if (captureReady) {
      opts.onStatus("listening");
    }
  } catch (err) {
    const wasCancelled = cancelled;
    await cleanup();
    const msg = err instanceof Error ? err.message.toLowerCase() : "";
    if (!wasCancelled && opts.isCurrent()) {
      if (msg.includes("permission") || msg.includes("denied") || msg.includes("notallowed")) {
        opts.onError("mic-denied");
      } else {
        opts.onError("connect-failed");
      }
    }
  }

  return handle;
}
