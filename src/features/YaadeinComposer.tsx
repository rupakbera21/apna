"use client";

import {household} from "@/lib/i18n/household";
import {stories} from "@/lib/i18n/stories";
import {getUiCatalog} from "@/lib/i18n/messages";
import {reading} from "@/lib/i18n/reading";
import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Camera,
  Check,
  FileText,
  Mic,
  Pause,
  Play,
  Sparkles,
  Square,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { ActorId, SupportedLocale } from "@/lib/contracts";
import { resolveNoteSourceLocale } from "@/lib/languages";
import type {
  DocumentJobStartResponse,
  DocumentJobStatusResponse,
  MemoryKind,
  MemoryProvenance,
  PhotoAnalysisResponse,
  YaadeinMemory,
} from "@/lib/yaadein-contracts";
import { MAX_RECORDING_SECONDS, pickSupportedAudioMimeType } from "@/lib/audio";
import { normalizeImageForUpload } from "@/lib/image-normalize";
import { VoiceLines } from "./VoiceLines";
import { transcribeClip } from "@/lib/transcription";
import { ProcessingWave } from "@/components/MotionPrimitives";

interface YaadeinComposerProps {
  kind: MemoryKind;
  familyId: string;
  storytellerId: string;
  storytellerName: string;
  storytellerAvatar: ActorId;
  locale: SupportedLocale;
  isPrivateMode: boolean;
  preset?: { imageUrl: string; title?: string; locale?: SupportedLocale };
  onBack: () => void;
  onSave: (memory: YaadeinMemory) => void;
}

export function YaadeinComposer({
  kind,
  familyId,
  storytellerId,
  storytellerName,
  storytellerAvatar,
  locale,
  isPrivateMode,
  preset,
  onBack,
  onSave,
}: YaadeinComposerProps) {
  const ui=getUiCatalog(locale),w=household(locale),words=stories[locale],en=locale==="en-IN";
  const hindi = locale === "hi-IN";
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const uploadSeqRef = useRef(0);
  const opIdRef = useRef<string>(
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `mem-${Date.now()}`
  );

  // Image state
  const [imageBlob, setImageBlob] = useState<Blob | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(preset?.imageUrl ?? null);
  const [imageMimeType, setImageMimeType] = useState<string>("image/jpeg");
  const [imageError, setImageError] = useState<string | null>(null);
  const [normalizing, setNormalizing] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [pendingReplaceFile, setPendingReplaceFile] = useState<File | null>(null);

  // Voice recording state (Voice story & Photo "Add your voice")
  const [voiceClip,setVoiceClip] = useState<Blob|null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [recordElapsed, setRecordElapsed] = useState(0);
  const [originalAudioUrl, setOriginalAudioUrl] = useState<string | null>(null);
  const [originalAudioDurationSec, setOriginalAudioDurationSec] = useState(0);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordStartMsRef = useRef(0);
  const transcribeAbortRef = useRef<AbortController | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const savedOwnedRef = useRef(false);

  // Document / Photo analysis state
  const [pageLocale, setPageLocale] = useState<SupportedLocale>(preset?.locale ?? locale);
  const [provenance, setProvenance] = useState<MemoryProvenance>("manual");
  const [busy, setBusy] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [providerError, setProviderError] = useState<string | null>(null);
  const [partialWarning, setPartialWarning] = useState<string | null>(null);
  const [modelObservation, setModelObservation] = useState<string>("");
  const [originalText, setOriginalText] = useState<string>("");

  // Story fields
  const [title, setTitle] = useState<string>(preset?.title ?? "");
  const [storyText, setStoryText] = useState<string>("");
  const [confirmedDate, setConfirmedDate] = useState<string>("");
  const [confirmedPlace, setConfirmedPlace] = useState<string>("");
  const [groundedQuestion, setGroundedQuestion] = useState<string>("");
  const [textChecked, setTextChecked] = useState(false);
  const [resurfaceEnabled, setResurfaceEnabled] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const stopRecorderTracks = () => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
  };

  const cancelActiveWork = () => {
    uploadSeqRef.current += 1;
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    transcribeAbortRef.current?.abort();
    transcribeAbortRef.current = null;
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setBusy(false);
    setStatusText(null);
    setIsTranscribing(false);
  };

  useEffect(() => {
    return () => {
      cancelActiveWork();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      stopRecorderTracks();
      if (!savedOwnedRef.current) {
        if (imagePreviewUrl && imagePreviewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(imagePreviewUrl);
        }
        if (originalAudioUrl && originalAudioUrl.startsWith("blob:")) {
          URL.revokeObjectURL(originalAudioUrl);
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasMeaningfulEdits = Boolean(
    storyText.trim() ||
      originalText.trim() ||
      modelObservation.trim() ||
      groundedQuestion.trim() ||
      originalAudioUrl ||
      isRecording ||
      (title.trim() && title.trim() !== (preset?.title ?? "")) ||
      confirmedDate.trim() ||
      confirmedPlace.trim()
  );

  const applyReplacementFile = async (file: File) => {
    setPendingReplaceFile(null);
    setImageError(null);
    const seq = ++uploadSeqRef.current;

    // Validate & decode the NEW file FIRST so an invalid replacement
    // preserves the entire previous usable draft intact.
    setNormalizing(true);
    const norm = await normalizeImageForUpload(file);
    if (seq !== uploadSeqRef.current) {
      if (norm.ok) URL.revokeObjectURL(norm.data.previewUrl);
      return;
    }
    setNormalizing(false);

    if (!norm.ok) {
      setImageError(norm.error);
      return;
    }

    // New file decoded successfully — NOW cancel in-flight work, detach
    // recorder callbacks, revoke prior media URLs, and reset ALL fields.
    cancelActiveWork();
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.ondataavailable = null;
      mediaRecorderRef.current.onstop = null;
      if (mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      mediaRecorderRef.current = null;
    }
    stopRecorderTracks();
    setIsRecording(false);
    setRecordElapsed(0);
    discardRecording();
    setMicError(null);

    setProviderError(null);
    setPartialWarning(null);
    setModelObservation("");
    setOriginalText("");
    setTitle("");
    setStoryText("");
    setConfirmedDate("");
    setConfirmedPlace("");
    setGroundedQuestion("");
    setTextChecked(false);
    setProvenance("manual");
    opIdRef.current =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `mem-${Date.now()}`;

    if (imagePreviewUrl && imagePreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImageBlob(norm.data.blob);
    setImagePreviewUrl(norm.data.previewUrl);
    setImageMimeType(norm.data.mimeType);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (imagePreviewUrl && hasMeaningfulEdits) {
      setPendingReplaceFile(file);
      return;
    }
    await applyReplacementFile(file);
  };

  const startRecording = async () => {
    setMicError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setMicError(
        hindi
          ? "इस ब्राउज़र में रिकॉर्डिंग उपलब्ध नहीं है। आप नीचे कहानी लिख सकते हैं।"
          : "Recording isn’t supported in this browser. You can type your story below."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = pickSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recordChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const durSec = Math.max(
          1,
          Math.min(MAX_RECORDING_SECONDS, Math.round((Date.now() - recordStartMsRef.current) / 1000))
        );
        const finalMime = recorder.mimeType || mimeType || "audio/webm";
        stopRecorderTracks();
        setIsRecording(false);

        const blob = new Blob(recordChunksRef.current, { type: finalMime });
        if (blob.size === 0) {
          setMicError(hindi ? "आवाज़ नहीं मिली। दोबारा कोशिश करें।" : "No audio was captured. Please try again.");
          return;
        }
        if (originalAudioUrl && originalAudioUrl.startsWith("blob:")) {
          URL.revokeObjectURL(originalAudioUrl);
        }
        setVoiceClip(blob);
        const nextUrl = URL.createObjectURL(blob);
        setOriginalAudioUrl(nextUrl);
        setOriginalAudioDurationSec(durSec);

        // Transcribe via existing Saaras v4 endpoint
        transcribeAbortRef.current?.abort();
        const controller = new AbortController();
        transcribeAbortRef.current = controller;
        setIsTranscribing(true);
        void transcribeClip(blob, locale, controller.signal).then((result) => {
          if (controller.signal.aborted) return;
          transcribeAbortRef.current = null;
          setIsTranscribing(false);
          if (result.transcribeError) {
            setMicError(result.transcribeError);
          } else if (result.transcript) {
            setOriginalText(result.originalTranscript || result.transcript);
            setStoryText((prev) => (prev.trim() ? `${prev.trim()}\n${result.transcript}` : result.transcript));
            setProvenance("live-provider");
          }
        });
      };

      recordStartMsRef.current = Date.now();
      setRecordElapsed(0);
      setIsRecording(true);
      recorder.start(250);
      recordTimerRef.current = window.setInterval(() => {
        const sec = Math.floor((Date.now() - recordStartMsRef.current) / 1000);
        setRecordElapsed(Math.min(MAX_RECORDING_SECONDS, sec));
        if (sec >= MAX_RECORDING_SECONDS && recorder.state !== "inactive") {
          recorder.stop();
        }
      }, 250);
    } catch {
      stopRecorderTracks();
      setIsRecording(false);
      setMicError(
        hindi
          ? "माइक की अनुमति नहीं मिली। आप नीचे कहानी लिख सकते हैं।"
          : "Microphone permission was denied. You can still type your story below."
      );
    }
  };

  const stopRecording = () => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== "inactive") {
      rec.stop();
    }
  };

  const discardRecording = () => {
    setVoiceClip(null);
    transcribeAbortRef.current?.abort();
    setIsTranscribing(false);
    setIsPreviewPlaying(false);
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }
    if (originalAudioUrl && originalAudioUrl.startsWith("blob:")) {
      URL.revokeObjectURL(originalAudioUrl);
    }
    setOriginalAudioUrl(null);
    setOriginalAudioDurationSec(0);
  };

  const resolveUploadBlob = async (): Promise<{ blob: Blob; mime: string } | null> => {
    if (imageBlob) return { blob: imageBlob, mime: imageMimeType };
    if (!imagePreviewUrl) return null;
    const seq = uploadSeqRef.current;
    try {
      const res = await fetch(imagePreviewUrl);
      const raw = await res.blob();
      const file = new File([raw], preset?.imageUrl?.split("/").pop() || "photo.jpg", {
        type: raw.type || "image/jpeg",
      });
      const norm = await normalizeImageForUpload(file);
      if (seq !== uploadSeqRef.current) {
        if (norm.ok) URL.revokeObjectURL(norm.data.previewUrl);
        return null;
      }
      if (!norm.ok) {
        setImageError(norm.error);
        return null;
      }
      setImageBlob(norm.data.blob);
      setImageMimeType(norm.data.mimeType);
      return { blob: norm.data.blob, mime: norm.data.mimeType };
    } catch {
      if (seq === uploadSeqRef.current) {
        setImageError(hindi ? "तस्वीर लोड नहीं हो पाई।" : "Could not load that image.");
      }
      return null;
    }
  };

  const handleAnalysePhoto = async () => {
    cancelActiveWork();
    setProviderError(null);
    const prepared = await resolveUploadBlob();
    if (!prepared) return;

    const controller = new AbortController();
    activeAbortRef.current = controller;
    setBusy(true);
    setStatusText(hindi ? "तस्वीर देखी जा रही है…" : "Looking at what is visible in the photo…");

    try {
      const form = new FormData();
      form.append("file", prepared.blob, "photo.jpg");
      form.append("languageCode", locale);

      const res = await fetch("/api/yaadein/photo", {
        method: "POST",
        body: form,
        signal: controller.signal,
      });
      const data = (await res.json()) as PhotoAnalysisResponse & { error?: string };
      if (controller.signal.aborted) return;

      if (!res.ok || !data.observation) {
        setProviderError(
          data.error ??
            (hindi
              ? "तस्वीर का विवरण तैयार नहीं हो पाया। आप खुद लिख सकते हैं।"
              : "Could not analyse the photo right now. You can enter your own description.")
        );
        return;
      }

      setModelObservation(data.observation);
      setProvenance("live-provider");
      if (!storyText.trim()) setStoryText(data.observation);
    } catch {
      if (!controller.signal.aborted) {
        setProviderError(
          hindi
            ? "नेटवर्क समस्या है। आप खुद विवरण लिखकर सहेज सकते हैं।"
            : "Connection issue. You can still write your own description and save."
        );
      }
    } finally {
      if (activeAbortRef.current === controller) {
        activeAbortRef.current = null;
        setBusy(false);
        setStatusText(null);
      }
    }
  };

  const pollDocument = async (handle: string, controller: AbortController, attempt: number) => {
    if (controller.signal.aborted) return;
    if (attempt > 20) {
      setBusy(false);
      setStatusText(null);
      setProviderError(
        hindi
          ? "पन्ना पढ़ने में ज़्यादा समय लग रहा है। फिर कोशिश करें या खुद लिख लें।"
          : "Reading this page is taking longer than expected. You can try again or type it manually."
      );
      return;
    }

    try {
      const res = await fetch("/api/yaadein/document/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle }),
        signal: controller.signal,
      });
      const data = (await res.json()) as DocumentJobStatusResponse & { error?: string };
      if (controller.signal.aborted) return;

      if (!res.ok) {
        setBusy(false);
        setStatusText(null);
        setProviderError(
          data.error ??
            (hindi ? "पन्ना पढ़ा नहीं जा सका। खुद लिख लें।" : "Could not read this page. You can type it manually.")
        );
        return;
      }

      if (data.status === "failed" || data.status === "rejected") {
        setBusy(false);
        setStatusText(null);
        setProviderError(
          data.error ??
            (hindi ? "यह पन्ना स्पष्ट नहीं पढ़ा जा सका।" : "This page could not be read clearly.")
        );
        return;
      }

      if (data.status === "completed" || data.status === "partially_completed") {
        setBusy(false);
        setStatusText(null);
        const extracted = data.extractedText ?? "";
        setOriginalText(extracted);
        setStoryText(extracted);
        setTextChecked(false);
        setProvenance("live-provider");
        if (data.partialWarning) setPartialWarning(data.partialWarning);
        if (!extracted) {
          setProviderError(
            hindi
              ? "कोई स्पष्ट पाठ नहीं मिला। कृपया खुद लिखें।"
              : "No clear text was found. Please type the words manually."
          );
        }
        return;
      }

      setStatusText(
        attempt > 4
          ? hindi ? "अभी लिखावट पढ़ी जा रही है…" : "Still reading the handwriting…"
          : hindi ? "पन्ना पढ़ा जा रहा है…" : "Reading page…"
      );
      const delay = Math.min(3500, 1200 + attempt * 300);
      pollTimerRef.current = window.setTimeout(() => {
        void pollDocument(handle, controller, attempt + 1);
      }, delay);
    } catch {
      if (!controller.signal.aborted) {
        setBusy(false);
        setStatusText(null);
        setProviderError(
          hindi
            ? "नेटवर्क समस्या है। कृपया फिर कोशिश करें या खुद लिखें।"
            : "Connection interrupted while reading. Try again or type manually."
        );
      }
    }
  };

  const handleReadDocument = async () => {
    cancelActiveWork();
    setProviderError(null);
    setPartialWarning(null);
    setTextChecked(false);
    const prepared = await resolveUploadBlob();
    if (!prepared) return;

    const controller = new AbortController();
    activeAbortRef.current = controller;
    setBusy(true);
    setStatusText(hindi ? "पन्ना भेजा जा रहा है…" : "Uploading page for reading…");

    try {
      const form = new FormData();
      form.append("file", prepared.blob, "page.jpg");
      form.append("language", pageLocale);
      form.append("contentType", "handwritten");

      const res = await fetch("/api/yaadein/document", {
        method: "POST",
        body: form,
        signal: controller.signal,
      });
      const data = (await res.json()) as DocumentJobStartResponse & { error?: string };
      if (controller.signal.aborted) return;

      if (!res.ok || !data.handle) {
        setBusy(false);
        setStatusText(null);
        setProviderError(
          data.error ??
            (hindi
              ? "पन्ना पढ़ना शुरू नहीं हो पाया। आप खुद लिख सकते हैं।"
              : "Could not start reading this page. You can type it manually.")
        );
        return;
      }

      setStatusText(hindi ? "पन्ना पढ़ा जा रहा है…" : "Reading page…");
      pollTimerRef.current = window.setTimeout(() => {
        void pollDocument(data.handle, controller, 1);
      }, 1000);
    } catch {
      if (!controller.signal.aborted) {
        setBusy(false);
        setStatusText(null);
        setProviderError(
          hindi
            ? "नेटवर्क समस्या है। आप खुद लिखकर सहेज सकते हैं।"
            : "Connection issue. You can type the page manually and save."
        );
      }
    }
  };

  const canSave =
    !isSaving &&
    !normalizing &&
    !busy &&
    !isRecording &&
    !isTranscribing &&
    !pendingReplaceFile &&
    title.trim().length > 0 &&
    storyText.trim().length > 0 &&
    (kind !== "document" || textChecked);

  const handleSave = () => {
    if (!canSave) return;
    setIsSaving(true);
    savedOwnedRef.current = true;
    const trimmedStory = storyText.trim();
    const detectedStoryLocale: SupportedLocale = resolveNoteSourceLocale(
      trimmedStory,
      locale
    );
    const nowIso = new Date().toISOString();
    const memory: YaadeinMemory = {
      id: opIdRef.current,
      familyId,
      kind,
      provenance,
      title: title.trim(),
      approvedText: trimmedStory,
      originalText: originalText || undefined,
      modelObservation: modelObservation || undefined,
      textChecked: kind === "document" ? textChecked : true,
      pageLocale,
      locale: kind === "document" ? pageLocale : detectedStoryLocale,
      confirmedDate: confirmedDate.trim() || null,
      confirmedPlace: confirmedPlace.trim() || undefined,
      storytellerId,
      storytellerName,
      storytellerAvatar,
      recipientId: null,
      imageUrl: imagePreviewUrl ?? undefined,
      imageMimeType: imagePreviewUrl ? imageMimeType : undefined,
      originalAudioUrl: originalAudioUrl ?? undefined,
      originalAudioDurationSec: originalAudioUrl ? originalAudioDurationSec : undefined,
      groundedQuestion: groundedQuestion.trim() || undefined,
      resurfaceEnabled: Boolean(confirmedDate.trim()) && resurfaceEnabled,
      hiddenForDate: null,
      savedAt: nowIso,
      isSample: false,
      clientOpId: opIdRef.current,
      consentOwnerId: storytellerId,
      consentAt: nowIso,
    };
    onSave(memory);
  };

  const heading =
    kind === "photo"
      ? hindi ? "तस्वीर के पीछे की कहानी" : en ? "Photo story" : words.photo
      : kind === "document"
        ? hindi ? "विरासत · हाथ से लिखा पन्ना" : en?"Virasat · Handwritten page":words.document
        : hindi ? "आवाज़ की कहानी" : en ? "Voice story" : words.voice;

  return (
    <div className="apna-content no-nav apna-trans-forward" style={{ gap: "16px" }}>
      <header className="apna-subpage-header">
        <button
          type="button"
          className="apna-icon-btn"
          aria-label={hindi ? "वापस जाएँ" : en ? "Back to Yaadein" : ui.common.back}
          onClick={() => {
            cancelActiveWork();
            onBack();
          }}
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="apna-subpage-title">{heading}</h1>
        <span aria-hidden="true" />
      </header>

      {pendingReplaceFile && (
        <div className="apna-callout" role="alert" style={{ display: "grid", gap: "10px" }}>
          <strong style={{ fontSize: "14px" }}>
            {hindi
              ? "नई फ़ाइल चुनने पर पहले लिखा गया विवरण हट जाएगा।"
              : "Replace this image and clear your current draft?"}
          </strong>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="apna-btn-primary"
              style={{ width: "auto", minHeight: "38px", padding: "0 12px", fontSize: "13px", background: "var(--record)" }}
              onClick={() => void applyReplacementFile(pendingReplaceFile)}
            >
              {hindi ? "हाँ, बदलें" : "Replace & clear"}
            </button>
            <button
              type="button"
              className="apna-btn-secondary"
              style={{ width: "auto", minHeight: "38px", padding: "0 12px", fontSize: "13px" }}
              onClick={() => setPendingReplaceFile(null)}
            >
              {hindi ? "पुरानी रखें" : "Keep current"}
            </button>
          </div>
        </div>
      )}

      {(kind === "photo" || kind === "document") && (
        <div style={{ display: "grid", gap: "10px" }}>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png"
            onChange={(e) => void handleFileChange(e)}
            className="apna-sr-only"
            aria-label={kind === "photo" ? "Choose a JPEG or PNG photo" : "Choose a JPEG or PNG page"}
          />

          {imagePreviewUrl ? (
            <div style={{ position: "relative", borderRadius: "16px", overflow: "hidden", border: "1px solid var(--rule)", background: "#fff" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imagePreviewUrl}
                alt={kind === "photo" ? "Selected family photo" : "Selected handwritten page"}
                style={{
                  width: "100%",
                  maxHeight: zoomed ? "none" : "340px",
                  objectFit: "contain",
                  display: "block",
                  transform: zoomed ? "scale(1.45)" : "none",
                  transformOrigin: "top left",
                }}
              />
              <div style={{ display: "flex", gap: "8px", padding: "8px 10px", borderTop: "1px solid var(--rule)", background: "var(--paper)" }}>
                <button
                  type="button"
                  className="apna-text-link"
                  style={{ fontSize: "13px", minHeight: "36px" }}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={14} />
                  {hindi ? "दूसरी चुनें" : "Replace"}
                </button>
                {kind === "document" && (
                  <button
                    type="button"
                    className="apna-text-link"
                    style={{ fontSize: "13px", minHeight: "36px" }}
                    onClick={() => setZoomed((z) => !z)}
                  >
                    {zoomed ? <ZoomOut size={14} /> : <ZoomIn size={14} />}
                    {zoomed ? (hindi ? "छोटा करें" : "Fit") : (hindi ? "बड़ा देखें" : "Zoom")}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="apna-empty-card"
              style={{ width: "100%", minHeight: "150px", cursor: "pointer", padding: "20px" }}
              onClick={() => fileInputRef.current?.click()}
            >
              {kind === "photo" ? <Camera size={28} /> : <FileText size={28} />}
              <span style={{ fontWeight: 600 }}>
                {kind === "photo"
                  ? hindi ? "JPEG या PNG तस्वीर चुनें" : "Choose a JPEG or PNG photo"
                  : hindi ? "पन्ने की साफ़ तस्वीर चुनें" : "Choose a clear JPEG or PNG page"}
              </span>
              <span className="apna-muted" style={{ fontSize: "12.5px" }}>
                {hindi ? "चुने जाने पर अपने आप अपलोड नहीं होती" : "Nothing is uploaded until you tap continue"}
              </span>
            </button>
          )}

          {normalizing && (
            <ProcessingWave label={hindi ? "तस्वीर तैयार हो रही है…" : "Preparing image…"} />
          )}

          {imageError && (
            <div className="apna-error-callout" role="alert">{imageError}</div>
          )}

          {kind === "document" && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
              <span style={{ fontSize: "13.5px", fontWeight: 600 }}>
                {hindi ? "पन्ने की भाषा" : "Page language"}
              </span>
              <div style={{ display: "flex", gap: "6px" }}>
                {(["hi-IN", "en-IN"] as SupportedLocale[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    className={pageLocale === lang ? "apna-btn-primary" : "apna-btn-secondary"}
                    style={{ width: "auto", minHeight: "36px", padding: "0 12px", fontSize: "13px" }}
                    onClick={() => {
                      setPageLocale(lang);
                      setTextChecked(false);
                    }}
                  >
                    {lang === "hi-IN" ? "हिन्दी" : "English"}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="apna-callout" style={{ fontSize: "12.5px", lineHeight: 1.45 }}>
            {kind === "document"
              ? hindi
                ? "आगे बढ़ने पर यह पन्ना पढ़ने के लिए Sarvam Document AI को भेजा जाएगा (डिफ़ॉल्ट 45 दिन तक रखा जा सकता है)। आप बिना भेजे खुद भी लिख सकते हैं।"
                : "Reading sends this page to Sarvam Document AI (default 45-day upstream retention). You can skip this and type the page manually."
              : hindi
                ? "आगे बढ़ने पर यह तस्वीर केवल स्पष्ट दृश्य समझने के लिए Sarvam को भेजी जाएगी। पहचान या तारीख का अनुमान नहीं लगाया जाता।"
                : "Analysing sends this image to Sarvam to describe only visible objects. No identity, age, or dates are inferred."}
          </div>

          {imagePreviewUrl && !busy && !normalizing && (
            <button
              type="button"
              className="apna-btn-secondary"
              onClick={() => void (kind === "photo" ? handleAnalysePhoto() : handleReadDocument())}
            >
              <Sparkles size={16} />
              {kind === "photo"
                ? hindi ? "तस्वीर देखें" : "Analyse photo"
                : hindi ? "पन्ना पढ़ें" : "Read page"}
            </button>
          )}

          {busy && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
              <ProcessingWave label={statusText ?? (hindi ? "काम चल रहा है…" : "Working…")} />
              <button
                type="button"
                className="apna-btn-danger-link"
                onClick={cancelActiveWork}
              >
                <X size={15} />
                {hindi ? "रोकें" : "Cancel"}
              </button>
            </div>
          )}

          {partialWarning && (
            <div className="apna-callout" role="status">{partialWarning}</div>
          )}

          {providerError && (
            <div className="apna-error-callout" role="alert">{providerError}</div>
          )}
        </div>
      )}

      {(kind === "voice" || kind === "photo") && (
        <div className="apna-clip-card" style={{ display: "grid", gap: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
            <div>
              <p style={{ margin: 0, fontWeight: 600, fontSize: "14px" }}>
                {kind === "voice"
                  ? hindi ? "अपनी आवाज़ रिकॉर्ड करें" : en ? "Record your voice story" : ui.nav.recordAria
                  : hindi ? "अपनी आवाज़ जोड़ें (वैकल्पिक)" : "Add your voice (optional)"}
              </p>
              <p className="apna-muted" style={{ margin: 0, fontSize: "12px" }}>
                {isRecording
                  ? `${hindi ? "रिकॉर्डिंग" : "Recording"} · 0:${String(recordElapsed).padStart(2, "0")} / 0:${String(MAX_RECORDING_SECONDS).padStart(2, "0")}`
                  : hindi
                    ? "रुकने पर आवाज़ लिखने के लिए Sarvam को भेजी जाएगी।"
                    : w.transcribe}
              </p>
            </div>

            {!isRecording ? (
              <button
                type="button"
                className={kind === "voice" ? "apna-btn-primary" : "apna-btn-secondary"}
                style={{ width: "auto", minHeight: "42px", padding: "0 14px", fontSize: "13.5px" }}
                disabled={isTranscribing || busy}
                onClick={() => void startRecording()}
              >
                <Mic size={16} />
                <span>{originalAudioUrl ? (hindi ? "फिर रिकॉर्ड करें" : "Re-record") : (hindi ? "रिकॉर्ड करें" : en ? "Record" : ui.nav.recordAria)}</span>
              </button>
            ) : (
              <button
                type="button"
                className="apna-btn-primary"
                style={{ width: "auto", minHeight: "42px", padding: "0 14px", fontSize: "13.5px", background: "var(--record)" }}
                onClick={stopRecording}
              >
                <Square size={15} fill="currentColor" />
                <span>{hindi ? "रोकें" : "Stop"}</span>
              </button>
            )}
          </div>

          {voiceClip && originalAudioUrl && !isTranscribing && !isRecording && storyText.trim() && (
            <VoiceLines key={originalAudioUrl+":"+storyText} clip={voiceClip} locale={locale} text={storyText} apply={setStoryText}/>
          )}
          {isTranscribing && (
            <ProcessingWave label={hindi ? "आपकी आवाज़ लिखी जा रही है…" : "Transcribing your voice…"} />
          )}

          {originalAudioUrl && !isRecording && (
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <audio
                ref={previewAudioRef}
                src={originalAudioUrl}
                preload="metadata"
                onPlay={() => setIsPreviewPlaying(true)}
                onPause={() => setIsPreviewPlaying(false)}
                onEnded={() => setIsPreviewPlaying(false)}
              />
              <button
                type="button"
                className="apna-btn-secondary"
                style={{ width: "auto", minHeight: "38px", padding: "0 12px", fontSize: "13px" }}
                onClick={() => {
                  const el = previewAudioRef.current;
                  if (!el) return;
                  if (el.paused) void el.play().catch(() => {});
                  else el.pause();
                }}
              >
                {isPreviewPlaying ? <Pause size={15} /> : <Play size={15} fill="currentColor" />}
                {isPreviewPlaying ? (hindi ? "रोकें" : "Pause") : (hindi ? "सुनें" : "Play clip")}
              </button>
              <button
                type="button"
                className="apna-btn-danger-link"
                onClick={discardRecording}
              >
                <Trash2 size={14} />
                {hindi ? "हटाएँ" : "Discard"}
              </button>
            </div>
          )}

          {micError && (
            <div className="apna-error-callout" role="alert" style={{ fontSize: "13px" }}>
              {micError}
            </div>
          )}
        </div>
      )}

      {modelObservation && (
        <div className="apna-callout" style={{ fontSize: "13.5px" }}>
          <strong style={{ display: "block", marginBottom: "2px" }}>
            {hindi ? "सुझाया गया विवरण (जाँच कर बदलें)" : "Suggested observation (editable)"}
          </strong>
          {modelObservation}
        </div>
      )}

      <label style={{ display: "grid", gap: "6px", fontSize: "14px", fontWeight: 600 }}>
        {hindi ? "शीर्षक" : en ? "Title" : w.title}
        <input
          type="text"
          className="apna-textarea"
          style={{ minHeight: "46px", resize: "none" }}
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={hindi ? "जैसे: दादी का आम का अचार" : en ? "e.g. Dadi’s mango pickle" : ui.home.pickleTitle}
        />
      </label>

      <label style={{ display: "grid", gap: "6px", fontSize: "14px", fontWeight: 600 }}>
        {kind === "photo"
          ? hindi ? "आपको क्या याद है?" : "What do you remember?"
          : kind === "document"
            ? hindi ? "पढ़ा गया पाठ (मिलाकर ठीक करें)" : "Page text (check & edit)"
            : hindi ? "आपकी कहानी" : en ? "Your family story" : w.story}
        <textarea
          className="apna-textarea"
          rows={kind === "document" ? 5 : 4}
          maxLength={4000}
          value={storyText}
          onChange={(e) => {
            setStoryText(e.target.value);
            if (kind === "document") setTextChecked(false);
          }}
          placeholder={
            kind === "document"
              ? hindi ? "हाथ से लिखा पाठ यहाँ लिखें या पढ़ें…" : "Read the page above or type the words here…"
              : hindi ? "इस याद की कहानी अपने शब्दों में लिखें…" : en?"Record above or write what makes this moment special…":w.story
          }
        />
      </label>

      {kind === "document" && (
        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            padding: "10px 12px",
            borderRadius: "12px",
            border: "1px solid var(--rule)",
            background: textChecked ? "#edf5f0" : "#fff",
            cursor: "pointer",
            fontSize: "14px",
            fontWeight: 600,
          }}
        >
          <input
            type="checkbox"
            checked={textChecked}
            onChange={(e) => setTextChecked(e.target.checked)}
            style={{ width: "20px", height: "20px" }}
          />
          <span>
            {hindi ? "मैंने लिखावट से मिला लिया है" : "I’ve checked the text"}
          </span>
        </label>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,170px),1fr))", gap: "10px" }}>
        <label style={{ display: "grid", gap: "6px", fontSize: "13px", fontWeight: 600 }}>
          {hindi ? "पक्की तारीख (यदि पता हो)" : en ? "Confirmed date (optional)" : w.date}
          <input
            type="date"
            className="apna-textarea"
            style={{ minHeight: "44px", resize: "none", fontSize: "13.5px" }}
            value={confirmedDate}
            onChange={(e) => setConfirmedDate(e.target.value)}
          />
        </label>

        <label style={{ display: "grid", gap: "6px", fontSize: "13px", fontWeight: 600 }}>
          {hindi ? "जगह (यदि पता हो)" : en ? "Place (optional)" : w.place}
          <input
            type="text"
            className="apna-textarea"
            style={{ minHeight: "44px", resize: "none", fontSize: "13.5px" }}
            maxLength={120}
            value={confirmedPlace}
            onChange={(e) => setConfirmedPlace(e.target.value)}
            placeholder={hindi ? "जैसे: दादी की रसोई" : en ? "e.g. Dadi’s kitchen" : w.place}
          />
        </label>
      </div>

      <label style={{ display: "grid", gap: "6px", fontSize: "13px", fontWeight: 600 }}>
        {hindi ? "अगली बार फ़ोन पर पूछने का सवाल (वैकल्पिक)" : en ? "Question to ask next call (optional)" : reading[locale].question}
        <input
          type="text"
          className="apna-textarea"
          style={{ minHeight: "44px", resize: "none", fontSize: "14px" }}
          maxLength={240}
          value={groundedQuestion}
          onChange={(e) => setGroundedQuestion(e.target.value)}
          placeholder={hindi ? "जैसे: दादी, मसाला कब डालना है?" : en ? "e.g. Dadi, when does the masala go in?" : ui.home.pickleQuestion}
        />
      </label>

      {confirmedDate.trim() && (
        <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px" }}>
          <input
            type="checkbox"
            checked={resurfaceEnabled}
            onChange={(e) => setResurfaceEnabled(e.target.checked)}
          />
          <span>{hindi ? "सालगिरह पर 'आज के दिन' में दिखाएँ" : en ? "Allow “On this day” resurfacing" : words.today}</span>
        </label>
      )}

      <p className="apna-muted" style={{ fontSize: "12.5px", margin: 0 }}>
        {isPrivateMode
          ? hindi ? "यह याद अभी निजी परिवार में सहेजने के लिए तैयार नहीं है।" : "Private Yaadein persistence is not enabled on this server yet."
          : hindi ? "डेमो · रीलोड तक सुरक्षित। कोई निजी डेटा सर्वर पर नहीं जाता।" : en?"Demo · Saved until refresh. Nothing is sent to a database.":words.reset}
      </p>

      <button
        type="button"
        className="apna-btn-primary"
        disabled={!canSave}
        onClick={handleSave}
      >
        <Check size={18} />
        <span>{hindi ? "यादों में सहेजें" : en ? "Save to Yaadein" : ui.common.save+" · "+ui.nav.yaadein}</span>
      </button>
    </div>
  );
}
