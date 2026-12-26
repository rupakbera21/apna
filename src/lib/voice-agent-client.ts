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
  | "ending"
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

/**
 * Checks whether the current browser supports secure-context Voice Agents.
 */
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
 * Lazily imports `@sarvam/voice-agents-sdk/browser` and starts ONE bounded
 * browser conversation via APNA's same-origin proxy route.
 * Never passes private family data, real IDs, or API keys to the client SDK.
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

  const sdk = await import("@sarvam/voice-agents-sdk/browser");
  if (!opts.isCurrent()) {
    return { stop: async () => {}, setMuted: () => {} };
  }

  let stopped = false;
  let idleTimer: ReturnType<typeof setTimeout> | null = null;
  let maxTimer: ReturnType<typeof setTimeout> | null = null;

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

  const audioInterface = new sdk.BrowserAudioInterface();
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
      if (stopped || !opts.isCurrent()) return;
      if (state === sdk.AgentState.LISTENING) {
        opts.onStatus("listening");
      } else if (state === sdk.AgentState.SPEAKING) {
        opts.onStatus("responding");
      } else if (state === sdk.AgentState.CONNECTING) {
        opts.onStatus("connecting");
      }
    },
    transcriptCallback: async (msg: { role: string; content: string }) => {
      if (stopped || !opts.isCurrent() || !msg?.content?.trim()) return;
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (!stopped && opts.isCurrent()) {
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
      stopped = true;
      if (opts.isCurrent()) opts.onEnd();
    },
  });

  const cleanup = async () => {
    if (stopped) return;
    stopped = true;
    clearTimers();
    try {
      await agent.stop();
    } catch {
      // Idempotent cleanup — ignore teardown errors
    }
  };

  opts.onStatus("connecting");

  maxTimer = setTimeout(() => {
    if (!stopped && opts.isCurrent()) {
      void cleanup();
      opts.onError("timeout");
    }
  }, VOICE_MAX_SESSION_MS);

  idleTimer = setTimeout(() => {
    if (!stopped && opts.isCurrent()) {
      void cleanup();
      opts.onEnd();
    }
  }, VOICE_IDLE_TIMEOUT_MS);

  try {
    await agent.start();
    if (stopped || !opts.isCurrent()) {
      await cleanup();
      return { stop: cleanup, setMuted: () => {} };
    }
    const connected = await agent.waitForConnect(VOICE_CONNECT_TIMEOUT_SECONDS);
    if (!connected || stopped || !opts.isCurrent()) {
      await cleanup();
      if (opts.isCurrent()) opts.onError("timeout");
      return { stop: cleanup, setMuted: () => {} };
    }
    opts.onStatus("listening");
  } catch (err) {
    await cleanup();
    const msg = err instanceof Error ? err.message.toLowerCase() : "";
    if (opts.isCurrent()) {
      if (msg.includes("permission") || msg.includes("denied") || msg.includes("notallowed")) {
        opts.onError("mic-denied");
      } else {
        opts.onError("connect-failed");
      }
    }
  }

  return {
    stop: cleanup,
    setMuted: (muted: boolean) => {
      if (stopped) return;
      if (muted) {
        agent.mute();
        opts.onStatus("muted");
      } else {
        agent.unmute();
        opts.onStatus("listening");
      }
    },
  };
}
