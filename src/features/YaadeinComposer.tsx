"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Camera,
  Check,
  FileText,
  Mic,
  Save,
  Sparkles,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { ActorId, SupportedLocale } from "@/lib/contracts";
import type {
  DocumentJobStartResponse,
  DocumentJobStatusResponse,
  MemoryKind,
  MemoryProvenance,
  PhotoAnalysisResponse,
  YaadeinMemory,
} from "@/lib/yaadein-contracts";
import { normalizeImageForUpload } from "@/lib/image-normalize";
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
  const hindi = locale === "hi-IN";
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const opIdRef = useRef<string>(
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `mem-${Date.now()}`
  );

  const [imageBlob, setImageBlob] = useState<Blob | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(preset?.imageUrl ?? null);
  const [imageMimeType, setImageMimeType] = useState<string>("image/jpeg");
  const [imageError, setImageError] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState(false);

  const [pageLocale, setPageLocale] = useState<SupportedLocale>(preset?.locale ?? locale);
  const [provenance, setProvenance] = useState<MemoryProvenance>("manual");
  const [busy, setBusy] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [providerError, setProviderError] = useState<string | null>(null);
  const [partialWarning, setPartialWarning] = useState<string | null>(null);
  const [modelObservation, setModelObservation] = useState<string>("");
  const [originalText, setOriginalText] = useState<string>("");

  const [title, setTitle] = useState<string>(preset?.title ?? "");
  const [storyText, setStoryText] = useState<string>("");
  const [confirmedDate, setConfirmedDate] = useState<string>("");
  const [confirmedPlace, setConfirmedPlace] = useState<string>("");
  const [groundedQuestion, setGroundedQuestion] = useState<string>("");
  const [textChecked, setTextChecked] = useState(false);
  const [resurfaceEnabled, setResurfaceEnabled] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const cancelActiveWork = () => {
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setBusy(false);
    setStatusText(null);
  };

  useEffect(() => {
    return () => {
      cancelActiveWork();
      if (imagePreviewUrl && imagePreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load preset image into a normalized blob on demand (never auto-calls Sarvam!)
  const resolveUploadBlob = async (): Promise<{ blob: Blob; mime: string } | null> => {
    if (imageBlob) return { blob: imageBlob, mime: imageMimeType };
    if (!imagePreviewUrl) return null;
    try {
      const res = await fetch(imagePreviewUrl);
      const raw = await res.blob();
      const file = new File([raw], preset?.imageUrl?.split("/").pop() || "photo.jpg", {
        type: raw.type || "image/jpeg",
      });
      const norm = await normalizeImageForUpload(file);
      if (!norm.ok) {
        setImageError(norm.error);
        return null;
      }
      setImageBlob(norm.data.blob);
      setImageMimeType(norm.data.mimeType);
      return { blob: norm.data.blob, mime: norm.data.mimeType };
    } catch {
      setImageError(hindi ? "तस्वीर लोड नहीं हो पाई।" : "Could not load that image.");
      return null;
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    cancelActiveWork();
    setImageError(null);
    setProviderError(null);
    setPartialWarning(null);
    setModelObservation("");
    setTextChecked(false);

    const norm = await normalizeImageForUpload(file);
    if (!norm.ok) {
      setImageError(norm.error);
      return;
    }
    if (imagePreviewUrl && imagePreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImageBlob(norm.data.blob);
    setImagePreviewUrl(norm.data.previewUrl);
    setImageMimeType(norm.data.mimeType);
    setProvenance("manual");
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
          ? hindi
            ? "अभी लिखावट पढ़ी जा रही है…"
            : "Still reading the handwriting…"
          : hindi
            ? "पन्ना पढ़ा जा रहा है…"
            : "Reading page…"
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
    title.trim().length > 0 &&
    storyText.trim().length > 0 &&
    (kind !== "document" || textChecked);

  const handleSave = () => {
    if (!canSave) return;
    setIsSaving(true);
    const nowIso = new Date().toISOString();
    const memory: YaadeinMemory = {
      id: opIdRef.current,
      familyId,
      kind,
      provenance,
      title: title.trim(),
      approvedText: storyText.trim(),
      originalText: originalText || undefined,
      modelObservation: modelObservation || undefined,
      textChecked: kind === "document" ? textChecked : true,
      pageLocale,
      locale,
      confirmedDate: confirmedDate.trim() || null,
      confirmedPlace: confirmedPlace.trim() || undefined,
      storytellerId,
      storytellerName,
      storytellerAvatar,
      recipientId: null,
      imageUrl: imagePreviewUrl ?? undefined,
      imageMimeType: imagePreviewUrl ? imageMimeType : undefined,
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
      ? hindi ? "तस्वीर के पीछे की कहानी" : "Photo story"
      : kind === "document"
        ? hindi ? "विरासत · हाथ से लिखा पन्ना" : "Virasat · Handwritten page"
        : hindi ? "आवाज़ की कहानी" : "Voice story";

  return (
    <div className="apna-content no-nav apna-trans-forward" style={{ gap: "16px" }}>
      <header className="apna-subpage-header">
        <button
          type="button"
          className="apna-icon-btn"
          aria-label={hindi ? "वापस जाएँ" : "Back to Yaadein"}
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
                    onClick={() => setPageLocale(lang)}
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

          {imagePreviewUrl && !busy && (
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

      {modelObservation && (
        <div className="apna-callout" style={{ fontSize: "13.5px" }}>
          <strong style={{ display: "block", marginBottom: "2px" }}>
            {hindi ? "सुझाया गया विवरण (जाँच कर बदलें)" : "Suggested observation (editable)"}
          </strong>
          {modelObservation}
        </div>
      )}

      <label style={{ display: "grid", gap: "6px", fontSize: "14px", fontWeight: 600 }}>
        {hindi ? "शीर्षक" : "Title"}
        <input
          type="text"
          className="apna-textarea"
          style={{ minHeight: "46px", resize: "none" }}
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={hindi ? "जैसे: दादी का आम का अचार" : "e.g. Dadi’s mango pickle"}
        />
      </label>

      <label style={{ display: "grid", gap: "6px", fontSize: "14px", fontWeight: 600 }}>
        {kind === "photo"
          ? hindi ? "आपको क्या याद है?" : "What do you remember?"
          : kind === "document"
            ? hindi ? "पढ़ा गया पाठ (मिलाकर ठीक करें)" : "Page text (check & edit)"
            : hindi ? "अपनी कहानी लिखें" : "Your family story"}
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
              : hindi ? "इस याद की कहानी अपने शब्दों में लिखें…" : "Write what makes this moment special…"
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

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
        <label style={{ display: "grid", gap: "6px", fontSize: "13px", fontWeight: 600 }}>
          {hindi ? "पक्की तारीख (यदि पता हो)" : "Confirmed date (optional)"}
          <input
            type="date"
            className="apna-textarea"
            style={{ minHeight: "44px", resize: "none", fontSize: "13.5px" }}
            value={confirmedDate}
            onChange={(e) => setConfirmedDate(e.target.value)}
          />
        </label>

        <label style={{ display: "grid", gap: "6px", fontSize: "13px", fontWeight: 600 }}>
          {hindi ? "जगह (यदि पता हो)" : "Place (optional)"}
          <input
            type="text"
            className="apna-textarea"
            style={{ minHeight: "44px", resize: "none", fontSize: "13.5px" }}
            maxLength={120}
            value={confirmedPlace}
            onChange={(e) => setConfirmedPlace(e.target.value)}
            placeholder={hindi ? "जैसे: दादी की रसोई" : "e.g. Dadi’s kitchen"}
          />
        </label>
      </div>

      <label style={{ display: "grid", gap: "6px", fontSize: "13px", fontWeight: 600 }}>
        {hindi ? "अगली बार फ़ोन पर पूछने का सवाल (वैकल्पिक)" : "Question to ask next call (optional)"}
        <input
          type="text"
          className="apna-textarea"
          style={{ minHeight: "44px", resize: "none", fontSize: "14px" }}
          maxLength={240}
          value={groundedQuestion}
          onChange={(e) => setGroundedQuestion(e.target.value)}
          placeholder={hindi ? "जैसे: दादी, मसाला कब डालना है?" : "e.g. Dadi, when does the masala go in?"}
        />
      </label>

      {confirmedDate.trim() && (
        <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px" }}>
          <input
            type="checkbox"
            checked={resurfaceEnabled}
            onChange={(e) => setResurfaceEnabled(e.target.checked)}
          />
          <span>{hindi ? "सालगिरह पर 'आज के दिन' में दिखाएँ" : "Allow “On this day” resurfacing"}</span>
        </label>
      )}

      <p className="apna-muted" style={{ fontSize: "12.5px", margin: 0 }}>
        {isPrivateMode
          ? hindi ? "यह याद केवल आपके निजी परिवार में आपके लिए सहेजी जाएगी।" : "Saved privately for you in this household."
          : hindi ? "डेमो · रीलोड तक सुरक्षित। कोई निजी डेटा सर्वर पर नहीं जाता।" : "Demo · Saved until refresh. Nothing is sent to a database."}
      </p>

      <button
        type="button"
        className="apna-btn-primary"
        disabled={!canSave || busy}
        onClick={handleSave}
      >
        {canSave ? <Check size={18} /> : kind === "voice" ? <Mic size={18} /> : <Save size={18} />}
        <span>{hindi ? "यादों में सहेजें" : "Save to Yaadein"}</span>
      </button>
    </div>
  );
}
