"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Mic, Square } from "lucide-react";
import type { FamilyMember } from "@/lib/contracts";
import {
  extensionForMimeType,
  MAX_RECORDING_SECONDS,
  pickSupportedAudioMimeType,
} from "@/lib/audio";
import {
  REFERENCE_INTERVIEW_NOTE,
  REFERENCE_ROHAN_NOTE,
  SANDBOX_FAMILY_NAME,
  formatClock,
} from "@/lib/sample-data";
import { FamilyAvatar } from "@/components/FamilyAvatar";
import { WaveformBars } from "@/components/WaveformBars";

export interface DraftCapture {
  blob: Blob | null;
  audioUrl: string | null;
  mimeType: string;
  durationSec: number;
  transcript: string;
  originalTranscript: string;
  languageCode: "en-IN" | "hi-IN";
  source: "live-mic" | "typed" | "sample";
  transcribeError?: string;
  isLiveTranscript: boolean;
  sttModelId?: string;
}

interface RecordViewProps {
  member: FamilyMember;
  onBack: () => void;
  onComplete: (draft: DraftCapture) => void;
}

export function RecordView({ member, onBack, onComplete }: RecordViewProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [level, setLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [showTypeBox, setShowTypeBox] = useState(false);
  const [typedText, setTypedText] = useState("");
  const [lastBlob, setLastBlob] = useState<{
    blob: Blob;
    audioUrl: string;
    mimeType: string;
    durationSec: number;
  } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const cancelledRef = useRef(false);

  const cleanupMedia = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setLevel(0);
  };

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      }
      cleanupMedia();
    };
  }, []);

  const submitAudioForTranscription = async (
    blob: Blob,
    audioUrl: string,
    mimeType: string,
    durationSec: number
  ) => {
    setIsTranscribing(true);
    setMicError(null);

    try {
      const formData = new FormData();
      const ext = extensionForMimeType(mimeType);
      formData.append("file", blob, `note.${ext}`);
      formData.append("language_code", member.locale);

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
        onComplete({
          blob,
          audioUrl,
          mimeType,
          durationSec,
          transcript: "",
          originalTranscript: "",
          languageCode: member.locale,
          source: "live-mic",
          transcribeError:
            payload.error ??
            "Could not transcribe right now. Your recording is saved—type or retry.",
          isLiveTranscript: false,
        });
        return;
      }

      const detectedLang =
        payload.languageCode === "hi-IN" ? "hi-IN" : "en-IN";
      onComplete({
        blob,
        audioUrl,
        mimeType,
        durationSec,
        transcript: payload.transcript,
        originalTranscript: payload.transcript,
        languageCode: detectedLang,
        source: "live-mic",
        isLiveTranscript: Boolean(payload.isLive),
        sttModelId: payload.modelId,
      });
    } catch {
      onComplete({
        blob,
        audioUrl,
        mimeType,
        durationSec,
        transcript: "",
        originalTranscript: "",
        languageCode: member.locale,
        source: "live-mic",
        transcribeError:
          "Network error while transcribing. Your recording is still here to play or type.",
        isLiveTranscript: false,
      });
    } finally {
      setIsTranscribing(false);
    }
  };

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    setIsRecording(false);
  };

  const startRecording = async () => {
    setMicError(null);
    cancelledRef.current = false;

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setMicError(
        "Microphone recording isn’t available in this browser. You can type a note or use a sample below."
      );
      setShowTypeBox(true);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      // Real audio level meter
      try {
        const ctx = new AudioContext();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const updateLevel = () => {
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) sum += data[i];
          const avg = sum / (data.length * 180);
          setLevel(Math.min(1, avg));
          rafRef.current = window.requestAnimationFrame(updateLevel);
        };
        rafRef.current = window.requestAnimationFrame(updateLevel);
      } catch {
        // Level meter is decorative enhancement; ignore if AudioContext is blocked
      }

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const durationSec = Math.max(
          1,
          Math.min(
            MAX_RECORDING_SECONDS,
            Math.round((Date.now() - startTimeRef.current) / 1000)
          )
        );
        const resolvedMime =
          recorder.mimeType || mimeType || "audio/webm";
        cleanupMedia();

        if (cancelledRef.current) return;

        const blob = new Blob(chunksRef.current, { type: resolvedMime });
        if (blob.size === 0) {
          setMicError("No audio was captured. Please try recording again.");
          return;
        }
        const audioUrl = URL.createObjectURL(blob);
        setLastBlob({ blob, audioUrl, mimeType: resolvedMime, durationSec });
        void submitAudioForTranscription(blob, audioUrl, resolvedMime, durationSec);
      };

      startTimeRef.current = Date.now();
      setElapsedSec(0);
      setIsRecording(true);
      recorder.start(250);

      timerRef.current = window.setInterval(() => {
        const sec = Math.floor((Date.now() - startTimeRef.current) / 1000);
        setElapsedSec(Math.min(MAX_RECORDING_SECONDS, sec));
        if (sec >= MAX_RECORDING_SECONDS) {
          stopRecording();
        }
      }, 250);
    } catch {
      cleanupMedia();
      setMicError(
        "Microphone permission was denied. You can type your update or use a labelled sample note."
      );
      setShowTypeBox(true);
    }
  };

  const handleUseSample = (text: string) => {
    onComplete({
      blob: null,
      audioUrl: null,
      mimeType: "text/plain",
      durationSec: 12,
      transcript: text,
      originalTranscript: text,
      languageCode: "en-IN",
      source: "sample",
      isLiveTranscript: false,
    });
  };

  const handleSubmitTyped = () => {
    const clean = typedText.trim();
    if (!clean) return;
    onComplete({
      blob: lastBlob?.blob ?? null,
      audioUrl: lastBlob?.audioUrl ?? null,
      mimeType: lastBlob?.mimeType ?? "text/plain",
      durationSec: lastBlob?.durationSec ?? Math.max(4, Math.round(clean.split(/\s+/).length * 0.6)),
      transcript: clean,
      originalTranscript: clean,
      languageCode: member.locale,
      source: "typed",
      isLiveTranscript: false,
    });
  };

  return (
    <div className="apna-content no-nav">
      <header className="apna-subpage-header">
        <button
          type="button"
          className="apna-icon-btn"
          aria-label="Back to Ghar"
          onClick={() => {
            cancelledRef.current = true;
            if (isRecording) stopRecording();
            onBack();
          }}
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="apna-subpage-title">Family update</h1>
        <span aria-hidden="true" />
      </header>

      <section className="apna-record-stage" aria-live="polite">
        <FamilyAvatar member={member} size={76} />

        <div>
          <h2 className="apna-heading" style={{ fontSize: "30px" }}>
            What’s new at home?
          </h2>
          <p className="apna-muted" style={{ marginTop: "6px" }}>
            For the {SANDBOX_FAMILY_NAME} · Up to {MAX_RECORDING_SECONDS} sec
          </p>
        </div>

        <WaveformBars level={level} active={isRecording} />

        <p className="apna-sample-quote">
          “{REFERENCE_ROHAN_NOTE}”
        </p>

        {micError && (
          <div className="apna-error-callout" role="alert" style={{ width: "100%", textAlign: "left" }}>
            {micError}
          </div>
        )}

        <button
          type="button"
          className={`apna-record-ring ${isRecording ? "recording" : ""}`}
          aria-label={isRecording ? "Stop recording" : "Tap to record"}
          disabled={isTranscribing}
          onClick={() => {
            if (isRecording) {
              stopRecording();
            } else {
              void startRecording();
            }
          }}
        >
          <span className="apna-record-core">
            {isRecording ? <Square size={26} fill="currentColor" /> : <Mic size={30} />}
          </span>
        </button>

        <div>
          <p
            className={`apna-record-timer ${isTranscribing ? "apna-status-pulse" : ""}`}
          >
            {isTranscribing
              ? "Transcribing with Saaras…"
              : isRecording
                ? `Recording · ${formatClock(elapsedSec)} / ${formatClock(MAX_RECORDING_SECONDS)}`
                : "Tap to record"}
          </p>
          <p className="apna-muted" style={{ marginTop: "4px", fontSize: "13px" }}>
            {isRecording
              ? "Tap again when you finish"
              : isTranscribing
                ? "Your audio stays private on this session"
                : "Mic starts only when you tap"}
          </p>
        </div>

        {showTypeBox && (
          <div style={{ width: "100%", textAlign: "left", display: "grid", gap: "10px" }}>
            <label htmlFor="typed-note" style={{ fontSize: "14px", fontWeight: 600 }}>
              Type your family update instead
            </label>
            <textarea
              id="typed-note"
              className="apna-textarea"
              placeholder="Write a short note for your family…"
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
            />
            <button
              type="button"
              className="apna-btn-primary"
              disabled={!typedText.trim()}
              onClick={handleSubmitTyped}
            >
              Review update
            </button>
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: "6px", alignItems: "center" }}>
          <button
            type="button"
            className="apna-btn-danger-link"
            disabled={isRecording || isTranscribing}
            onClick={() => handleUseSample(REFERENCE_ROHAN_NOTE)}
          >
            <ArrowRight size={16} />
            Use sample note
          </button>

          <button
            type="button"
            className="apna-text-link"
            style={{ color: "var(--ink-muted)", fontSize: "13px", minHeight: "36px" }}
            disabled={isRecording || isTranscribing}
            onClick={() => setShowTypeBox((prev) => !prev)}
          >
            {showTypeBox ? "Hide text input" : "Or type your note"}
          </button>

          <button
            type="button"
            className="apna-text-link"
            style={{ color: "var(--ink-muted)", fontSize: "12px", minHeight: "32px" }}
            disabled={isRecording || isTranscribing}
            onClick={() => handleUseSample(REFERENCE_INTERVIEW_NOTE)}
          >
            Try unrelated test note (interview)
          </button>
        </div>
      </section>
    </div>
  );
}
