"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Mic, Square } from "lucide-react";
import type { FamilyMember, SupportedLocale } from "@/lib/contracts";
import {
  MAX_RECORDING_SECONDS,
  pickSupportedAudioMimeType,
} from "@/lib/audio";
import {
  REFERENCE_ROHAN_NOTE,
  SANDBOX_FAMILY_NAME,
  formatClock,
} from "@/lib/sample-data";
import { transcribeClip } from "@/lib/transcription";
import { FamilyAvatar } from "@/components/FamilyAvatar";
import { ProcessingWave } from "@/components/MotionPrimitives";
import { WaveformBars } from "@/components/WaveformBars";

export interface DraftCapture {
  blob: Blob | null;
  audioUrl: string | null;
  mimeType: string;
  durationSec: number;
  transcript: string;
  originalTranscript: string;
  languageCode: SupportedLocale;
  source: "live-mic" | "typed" | "sample";
  transcribeError?: string;
  isLiveTranscript: boolean;
  sttModelId?: string;
}

interface RecordViewProps {
  member: FamilyMember;
  replyTo?: FamilyMember;
  familyName?: string;
  samplePrompt?: string;
  onBack: () => void;
  onComplete: (draft: DraftCapture) => void;
}

export function RecordView({ member, replyTo, familyName, samplePrompt, onBack, onComplete }: RecordViewProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [level, setLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [showTypeBox, setShowTypeBox] = useState(false);
  const [typedText, setTypedText] = useState("");
  const [opening, setOpening] = useState(false);
  const busy = useRef(false);
  const pending = useRef<AbortController | null>(null);
  const resolvedFamilyName = familyName ?? SANDBOX_FAMILY_NAME;
  const hindi = member.locale === "hi-IN";
  const sample = samplePrompt
    ? samplePrompt
    : replyTo && !hindi
      ? `${replyTo.name}, when can we talk about this?`
      : hindi
        ? "तेल डालने से पहले आम बिल्कुल सूखे होने चाहिए। मसाला कब डालना है, वो अगली बार बताऊँगी।"
        : member.id === "rohan"
          ? REFERENCE_ROHAN_NOTE
          : `${resolvedFamilyName}, shall we catch up this weekend?`;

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
      pending.current?.abort();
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

    const controller = new AbortController();
    pending.current = controller;
    const result = await transcribeClip(blob, member.locale, controller.signal);
    if (cancelledRef.current || controller.signal.aborted) {
      URL.revokeObjectURL(audioUrl);
      return;
    }
    onComplete({ blob, audioUrl, mimeType, durationSec, source: "live-mic", ...result });
  };

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    setIsRecording(false);
    setIsTranscribing(true);
  };

  const startRecording = async () => {
    if (busy.current) return;
    setMicError(null);
    cancelledRef.current = false;

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setMicError(
        hindi ? "माइक उपलब्ध नहीं है। जवाब लिखें या उदाहरण चुनें।" : "Microphone recording isn’t available in this browser. You can type a note or use a sample below."
      );
      setShowTypeBox(true);
      return;
    }

    busy.current = true;
    setOpening(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (cancelledRef.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      setOpening(false);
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

      recorder.onerror = () => {
        // MediaRecorder can deliver a partial blob and stop after an error.
        // Never submit an interrupted recording as if it were complete.
        recorder.ondataavailable = null;
        recorder.onstop = null;
        cleanupMedia();
        busy.current = false;
        setIsRecording(false);
        setIsTranscribing(false);
        setMicError(hindi ? "रिकॉर्डिंग रुक गई। कृपया फिर कोशिश करें।" :
          "Recording was interrupted. Please try again.");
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
          recorder.mimeType || chunksRef.current[0]?.type || mimeType || "audio/webm";
        cleanupMedia();

        if (cancelledRef.current) return;

        setIsRecording(false);
        const blob = new Blob(chunksRef.current, { type: resolvedMime });
        if (blob.size === 0) {
          busy.current = false;
          setIsTranscribing(false);
          setMicError(hindi ? "आवाज़ नहीं मिली। दोबारा कोशिश करें।" : "No audio was captured. Please try recording again.");
          return;
        }
        const audioUrl = URL.createObjectURL(blob);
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
    } catch (error) {
      cleanupMedia();
      busy.current = false;
      setOpening(false);
      setIsRecording(false);
      const denied = error instanceof DOMException && error.name === "NotAllowedError";
      setMicError(hindi ? "माइक नहीं खुला। जवाब लिखें या उदाहरण चुनें।" :
        denied ? "Microphone permission was denied. You can type your update or use a labelled sample note." :
          "Couldn’t start recording. Try again or type your update below."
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
      languageCode: member.locale,
      source: "sample",
      isLiveTranscript: false,
    });
  };

  const handleSubmitTyped = () => {
    const clean = typedText.trim();
    if (!clean) return;
    onComplete({
      blob: null,
      audioUrl: null,
      mimeType: "text/plain",
      durationSec: 0,
      transcript: clean,
      originalTranscript: clean,
      languageCode: member.locale,
      source: "typed",
      isLiveTranscript: false,
    });
  };

  return (
    <div className="apna-content no-nav apna-trans-sheet">
      <header className="apna-subpage-header">
        <button
          type="button"
          className="apna-icon-btn"
          data-record-back="" aria-label={hindi ? "वापस जाएँ" : "Back to Ghar"}
          onClick={() => {
            if ((typedText.trim() || isRecording || isTranscribing || opening) &&
                !window.confirm(hindi ? "यह अधूरा संदेश हटा दें?" : "Discard this unfinished note?")) return;
            cancelledRef.current = true;
            if (isRecording) stopRecording();
            onBack();
          }}
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="apna-subpage-title">{hindi ? "अपना जवाब" : "Family update"}</h1>
        <span aria-hidden="true" />
      </header>

      <section className="apna-record-stage" aria-live="polite">
        <FamilyAvatar member={member} size={76} />

        <div>
          <h2 className="apna-heading" style={{ fontSize: "30px" }}>
            {hindi ? "आप क्या कहना चाहेंगी?" : "What’s new at home?"}
          </h2>
          <p className="apna-muted" style={{ marginTop: "6px" }}>
            {hindi ? `${replyTo?.hindiName ?? resolvedFamilyName} के लिए · ३० सेकंड तक` : `${replyTo ? "For " + replyTo.name : resolvedFamilyName} · Up to ${MAX_RECORDING_SECONDS} sec`}
          </p>
        </div>

        <WaveformBars level={level} active={isRecording} />

        <p className="apna-sample-quote">
          “{sample}”
        </p>

        {micError && (
          <div className="apna-error-callout" role="alert" style={{ width: "100%", textAlign: "left" }}>
            {micError}
          </div>
        )}

        <button
          type="button"
          className={`apna-record-ring ${isRecording ? "recording" : ""}`}
          aria-label={hindi ? (isRecording ? "रिकॉर्डिंग रोकें" : "रिकॉर्ड करें") : isRecording ? "Stop recording" : "Tap to record"}
          disabled={isTranscribing || opening}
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

        {isTranscribing ? (
          <ProcessingWave label={hindi ? "आपकी आवाज़ सुन रहे हैं…" : "Listening to your voice…"} />
        ) : (
          <div>
            <p className="apna-record-timer">
              {isRecording
                ? `${hindi ? "रिकॉर्डिंग" : "Recording"} · ${formatClock(elapsedSec)} / ${formatClock(MAX_RECORDING_SECONDS)}`
                : hindi ? "रिकॉर्ड करें" : "Tap to record"}
            </p>
            <p className="apna-muted" style={{ marginTop: "4px", fontSize: "13px" }}>
              {isRecording
                ? (hindi ? "रोकने के लिए फिर दबाएँ" : "Tap again when you finish")
                : hindi ? "रिकॉर्डिंग रुकते ही आवाज़ लिखने के लिए Sarvam को भेजी जाएगी।"
                : "When you stop, Sarvam transcribes the clip. Use fictional details."}
            </p>
          </div>
        )}

        {showTypeBox && (
          <div style={{ width: "100%", textAlign: "left", display: "grid", gap: "10px" }}>
            <label htmlFor="typed-note" style={{ fontSize: "14px", fontWeight: 600 }}>
              {hindi ? "अपना जवाब लिखें" : "Type your family update instead"}
            </label>
            <textarea
              id="typed-note"
              className="apna-textarea"
              maxLength={2000}
              placeholder={hindi ? "यहाँ लिखें…" : "Write a short note for your family…"}
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
            />
            <button
              type="button"
              className="apna-btn-primary"
              disabled={!typedText.trim() || isRecording || isTranscribing || opening}
              onClick={handleSubmitTyped}
            >
              {hindi ? "जवाब जाँचें" : "Review update"}
            </button>
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: "6px", alignItems: "center" }}>
          <button
            type="button"
            className="apna-btn-danger-link"
            disabled={isRecording || isTranscribing || opening}
            onClick={() => handleUseSample(sample)}
          >
            <ArrowRight size={16} />
            {hindi ? "उदाहरण चुनें" : "Use sample note"}
          </button>

          <button
            type="button"
            className="apna-text-link"
            style={{ color: "var(--ink-muted)", fontSize: "13px", minHeight: "36px" }}
            disabled={isRecording || isTranscribing || opening}
            onClick={() => setShowTypeBox((prev) => !prev)}
          >
            {hindi ? (showTypeBox ? "छिपाएँ" : "या जवाब लिखें") : showTypeBox ? "Hide text input" : "Or type your note"}
          </button>

        </div>
      </section>
    </div>
  );
}
