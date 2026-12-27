"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  Ear,
  FileText,
  Languages,
  MapPin,
  Pause,
  Phone,
  Play,
  Trash2,
} from "lucide-react";
import type { SupportedLocale } from "@/lib/contracts";
import { getLanguageMeta } from "@/lib/languages";
import type { YaadeinMemory } from "@/lib/yaadein-contracts";
import { canRemoveMemory } from "@/lib/yaadein-selectors";
import { BottomSheet } from "@/components/BottomSheet";
import { ProcessingWave } from "@/components/MotionPrimitives";

interface YaadeinDetailViewProps {
  memory: YaadeinMemory;
  viewerId: string;
  locale: SupportedLocale;
  isPlaying: boolean;
  isCompleted: boolean;
  isGeneratingAudio: boolean;
  narrationError: string | null;
  activeAudioKey: string | null;
  activeSource: "narration" | "original";
  onBack: () => void;
  onPlayNarration: (text: string, targetLang: SupportedLocale, assetKey: string) => void;
  onPlayOriginal: (originalUrl: string, assetKey: string) => void;
  onStopAudio: () => void;
  onTogglePause: () => void;
  onOpenCallPreview: (personName: string, question?: string) => void;
  onTakeToCalls?: (personName: string, question: string, contactId?: string) => void;
  /** Non-self demo contact options for personal call prompts when memory has no recipient. */
  contactOptions?: Array<{ id: string; name: string; hindiName: string }>;
  /** Open the secondary handwritten recipe page first (e.g. Ghar "See recipe"). */
  initialShowSecondaryPage?: boolean;
  /** Accessible label for the Back button matching the entry point. */
  backLabel?: string;
  onRemoveMemory: (memoryId: string) => void;
}

export function YaadeinDetailView({
  memory,
  viewerId,
  locale,
  isPlaying,
  isCompleted,
  isGeneratingAudio,
  narrationError,
  activeAudioKey,
  activeSource,
  onBack,
  onPlayNarration,
  onPlayOriginal,
  onStopAudio,
  onTogglePause,
  onOpenCallPreview,
  onTakeToCalls,
  contactOptions,
  initialShowSecondaryPage = false,
  backLabel,
  onRemoveMemory,
}: YaadeinDetailViewProps) {
  const [viewLang, setViewLang] = useState<SupportedLocale>(locale);
  const [showSecondaryPage, setShowSecondaryPage] = useState(
    Boolean(initialShowSecondaryPage && memory.secondaryImageUrl)
  );
  const [removeOpen, setRemoveOpen] = useState(false);

  const [translatedText, setTranslatedText] = useState<string | null>(null);
  const [translationError, setTranslationError] = useState<string | null>(null);
  const [translating, setTranslating] = useState(false);
  const [showOriginalText, setShowOriginalText] = useState(false);
  const translateAbortRef = useRef<AbortController | null>(null);
  const translationCacheRef = useRef<Map<string, string>>(new Map());

  const hindi = viewLang === "hi-IN";
  const removable = canRemoveMemory(memory, viewerId);

  const needsTranslation = viewLang !== memory.locale;
  const currentTranslationCacheKey = `${memory.id}:${memory.approvedText.length}:${memory.locale}:${viewLang}`;
  const narrationAssetKey = `yaadein:${memory.id}:narration:${viewLang}:${memory.approvedText.length}`;
  const originalAssetKey = `yaadein:${memory.id}:original`;

  const isThisNarrationActive =
    activeSource === "narration" && activeAudioKey === narrationAssetKey;
  const isThisOriginalActive =
    activeSource === "original" && activeAudioKey === originalAssetKey;

  useEffect(() => {
    translateAbortRef.current?.abort();
    setTranslatedText(null);
    setTranslationError(null);
    setShowOriginalText(false);
    setTranslating(false);
    return () => {
      translateAbortRef.current?.abort();
    };
  }, [memory.id, viewLang]);

  const activeImage =
    showSecondaryPage && memory.secondaryImageUrl
      ? memory.secondaryImageUrl
      : memory.imageUrl;

  const provenanceLabel =
    memory.provenance === "sample"
      ? hindi ? "उदाहरण · काल्पनिक" : "Prepared sample"
      : memory.provenance === "live-provider"
        ? hindi ? "समीक्षित AI सहायता" : "Reviewed live capture"
        : hindi ? "हाथ से लिखा गया" : "Manual entry";

  const [chosenContactId, setChosenContactId] = useState<string>("");
  // Never suggest calling the viewer themselves
  const questionTargetName =
    memory.storytellerId !== viewerId
      ? memory.storytellerName
      : memory.recipientId && memory.recipientId !== viewerId
        ? memory.recipientName
        : undefined;
  const chosenContact = contactOptions?.find((c) => c.id === chosenContactId && c.id !== viewerId) ?? null;
  const effectiveTargetName = questionTargetName ?? (chosenContact ? (hindi ? chosenContact.hindiName : chosenContact.name) : undefined);
  const effectiveTargetId = questionTargetName ? undefined : chosenContact?.id;

  const ensureTranslatedAndPlay = async () => {
    if (isThisNarrationActive && !isCompleted) {
      onTogglePause();
      return;
    }

    if (!needsTranslation) {
      onPlayNarration(memory.approvedText, viewLang, narrationAssetKey);
      return;
    }

    const cached = translationCacheRef.current.get(currentTranslationCacheKey);
    if (cached) {
      setTranslatedText(cached);
      setTranslationError(null);
      onPlayNarration(cached, viewLang, narrationAssetKey);
      return;
    }

    translateAbortRef.current?.abort();
    const controller = new AbortController();
    translateAbortRef.current = controller;
    setTranslating(true);
    setTranslationError(null);

    try {
      const res = await fetch("/api/yaadein/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          text: memory.approvedText,
          sourceLanguage: memory.locale,
          targetLanguage: viewLang,
        }),
      });
      const data = (await res.json()) as {
        translatedText?: string;
        error?: string;
      };
      if (controller.signal.aborted) return;

      if (!res.ok || !data.translatedText) {
        setTranslationError(
          data.error ??
            (hindi
              ? "अनुवाद अभी तैयार नहीं हो पाया। नीचे मूल पाठ पढ़ें।"
              : "Could not translate right now. Read the original text below.")
        );
        return;
      }

      translationCacheRef.current.set(currentTranslationCacheKey, data.translatedText);
      setTranslatedText(data.translatedText);
      onPlayNarration(data.translatedText, viewLang, narrationAssetKey);
    } catch {
      if (!controller.signal.aborted) {
        setTranslationError(
          hindi
            ? "नेटवर्क समस्या है। अनुवाद नहीं हो पाया।"
            : "Connection issue while translating. Please try again."
        );
      }
    } finally {
      if (translateAbortRef.current === controller) {
        translateAbortRef.current = null;
        setTranslating(false);
      }
    }
  };

  const displayedText =
    needsTranslation && translatedText && !showOriginalText
      ? translatedText
      : memory.approvedText;

  return (
    <div className="apna-content no-nav apna-trans-forward" style={{ gap: "16px" }}>
      <header
        className="apna-subpage-header"
        style={{ gridTemplateColumns: "44px 1fr auto", alignItems: "center" }}
      >
        <button
          type="button"
          className="apna-icon-btn"
          aria-label={backLabel ?? (hindi ? "वापस जाएँ" : "Back to Yaadein")}
          onClick={() => {
            translateAbortRef.current?.abort();
            onStopAudio();
            onBack();
          }}
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="apna-subpage-title">{hindi ? "याद" : "Memory"}</h1>
        <button
          type="button"
          className="apna-text-link"
          style={{
            color: "var(--record)",
            fontWeight: 700,
            fontSize: "13px",
            whiteSpace: "nowrap",
            flexShrink: 0,
            justifySelf: "end",
          }}
          aria-label={`Switch language to ${viewLang === "hi-IN" ? "English" : "हिन्दी"}`}
          onClick={() => {
            translateAbortRef.current?.abort();
            onStopAudio();
            setViewLang((l) => (l === "hi-IN" ? "en-IN" : "hi-IN"));
          }}
        >
          <Languages size={16} />
          <span>{viewLang === "hi-IN" ? "English" : "हिन्दी"}</span>
        </button>
      </header>

      {activeImage && (
        <div style={{ borderRadius: "18px", overflow: "hidden", border: "1px solid var(--rule)", background: "#fff" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activeImage}
            alt={showSecondaryPage ? "Handwritten Hindi mango pickle recipe page" : memory.title}
            style={{ width: "100%", height: "auto", maxHeight: "420px", objectFit: "contain", display: "block" }}
          />
          {memory.secondaryImageUrl && (
            <div style={{ display: "flex", gap: "8px", padding: "8px 12px", borderTop: "1px solid var(--rule)", background: "var(--paper)" }}>
              <button
                type="button"
                className={showSecondaryPage ? "apna-btn-secondary" : "apna-btn-primary"}
                style={{ width: "auto", minHeight: "36px", padding: "0 12px", fontSize: "13px" }}
                onClick={() => setShowSecondaryPage(false)}
              >
                {hindi ? "तस्वीर देखें" : "View photo"}
              </button>
              <button
                type="button"
                className={showSecondaryPage ? "apna-btn-primary" : "apna-btn-secondary"}
                style={{ width: "auto", minHeight: "36px", padding: "0 12px", fontSize: "13px" }}
                onClick={() => setShowSecondaryPage(true)}
              >
                <FileText size={14} />
                {hindi ? "लिखा पन्ना देखें" : "View recipe page"}
              </button>
            </div>
          )}
        </div>
      )}

      <div style={{ display: "grid", gap: "6px" }}>
        <span className="apna-source-pill text" style={{ justifySelf: "start" }}>
          <span className="apna-source-dot" aria-hidden="true" />
          <span>{provenanceLabel}</span>
        </span>
        <h2 className="apna-heading" style={{ fontSize: "26px" }}>{memory.title}</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", fontSize: "13px", color: "var(--ink-muted)" }}>
          <span>{memory.storytellerName}</span>
          {memory.confirmedDate && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <Calendar size={13} />
              {memory.confirmedDate}
            </span>
          )}
          {memory.confirmedPlace && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <MapPin size={13} />
              {memory.confirmedPlace}
            </span>
          )}
        </div>
      </div>

      {needsTranslation && translatedText && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", fontSize: "12.5px" }}>
          <span className="apna-muted">
            {showOriginalText
              ? hindi ? "मूल पाठ दिख रहा है" : "Showing original text"
              : hindi ? "अनुवादित पाठ · मूल सुरक्षित है" : "Translated text · original kept"}
          </span>
          <button
            type="button"
            className="apna-text-link"
            style={{ fontSize: "12.5px", minHeight: "32px" }}
            onClick={() => setShowOriginalText((v) => !v)}
          >
            {showOriginalText
              ? hindi ? "अनुवाद देखें" : "Show translation"
              : hindi ? "मूल पाठ देखें" : "Show original"}
          </button>
        </div>
      )}

      <p
        className={hindi && (!needsTranslation || (translatedText && !showOriginalText)) ? "apna-hindi" : undefined}
        style={{
          margin: 0,
          whiteSpace: "pre-wrap",
          fontSize: "17px",
          lineHeight: 1.6,
          color: "var(--ink)",
        }}
      >
        {displayedText}
      </p>

      <div style={{ display: "grid", gap: "10px" }}>
        <button
          type="button"
          className="apna-btn-primary"
          disabled={isGeneratingAudio || translating}
          data-saathi-control="memory-play"
          aria-pressed={isPlaying && isThisNarrationActive}
          onClick={() => void ensureTranslatedAndPlay()}
        >
          {isPlaying && isThisNarrationActive ? (
            <>
              <Pause size={18} />
              {hindi ? "रोकें" : "Pause narration"}
            </>
          ) : (
            <>
              <Play size={18} fill="currentColor" />
              {viewLang === "hi-IN"
                ? "हिन्दी में सुनें · AI आवाज़"
                : `Listen in ${getLanguageMeta(viewLang).nativeName} · AI narration`}
            </>
          )}
        </button>

        {(isGeneratingAudio || translating) && (
          <div style={{ display: "flex", justifyContent: "center" }}>
            <ProcessingWave
              label={
                translating
                  ? hindi ? "अनुवाद हो रहा है…" : "Translating…"
                  : hindi ? "आवाज़ तैयार हो रही है…" : "Preparing narration…"
              }
            />
          </div>
        )}

        {(translationError || narrationError) && (
          <div className="apna-error-callout" role="alert">
            {translationError ?? narrationError}
          </div>
        )}

        {memory.originalAudioUrl && (
          <button
            type="button"
            className="apna-btn-secondary"
            onClick={() => {
              if (isThisOriginalActive) {
                onTogglePause();
              } else {
                onPlayOriginal(memory.originalAudioUrl!, originalAssetKey);
              }
            }}
          >
            <Ear size={18} />
            {isPlaying && isThisOriginalActive
              ? hindi ? "असली आवाज़ रोकें" : "Pause original recording"
              : hindi ? `${memory.storytellerName} की असली रिकॉर्डिंग सुनें` : "Play original recording"}
          </button>
        )}
      </div>

      {memory.groundedQuestion && (questionTargetName || (contactOptions && contactOptions.length > 0)) && (
        <div
          className="apna-callout"
          style={{ display: "grid", gap: "10px" }}
        >
          <p className="apna-kicker" style={{ margin: 0 }}>
            {effectiveTargetName
              ? hindi
                ? `अगली बार ${effectiveTargetName} से पूछें`
                : `Ask ${effectiveTargetName} next time`
              : hindi
                ? "निजी कॉल सवाल (सदस्य चुनें)"
                : "Personal call question (choose someone)"}
          </p>
          <p className="apna-hindi" style={{ margin: 0, fontSize: "17px", fontWeight: 600 }}>
            “{memory.groundedQuestion}”
          </p>
          {!questionTargetName && contactOptions && (
            <label style={{ display: "grid", gap: "4px", fontSize: "13px", fontWeight: 600 }}>
              {hindi ? "किससे पूछना चाहते हैं?" : "Who do you want to ask?"}
              <select
                className="apna-textarea"
                style={{ minHeight: "42px", resize: "none", fontSize: "13.5px" }}
                value={chosenContactId}
                onChange={(e) => setChosenContactId(e.target.value)}
              >
                <option value="">{hindi ? "सदस्य चुनें" : "Choose a family member"}</option>
                {contactOptions
                  .filter((c) => c.id !== viewerId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {hindi ? c.hindiName : c.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <button
              type="button"
              className="apna-btn-secondary"
              disabled={!effectiveTargetName}
              style={{ width: "auto", minHeight: "42px", padding: "0 14px", fontSize: "14px" }}
              onClick={() => effectiveTargetName && onOpenCallPreview(effectiveTargetName, memory.groundedQuestion)}
            >
              <Phone size={16} />
              {hindi ? "फ़ोन प्रीव्यू" : "Call preview"}
            </button>
            {onTakeToCalls && (
              <button
                type="button"
                className="apna-btn-primary"
                data-saathi-control="memory-calls"
                disabled={!effectiveTargetName}
                style={{ width: "auto", minHeight: "42px", padding: "0 14px", fontSize: "14px" }}
                onClick={() =>
                  effectiveTargetName &&
                  onTakeToCalls(effectiveTargetName, memory.groundedQuestion!, effectiveTargetId)
                }
              >
                <span>{hindi ? "अगली बात में पूछें" : "Take to Calls"}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {removable && (
        <button
          type="button"
          className="apna-btn-danger-link"
          style={{ justifySelf: "center", marginTop: "6px" }}
          onClick={() => setRemoveOpen(true)}
        >
          <Trash2 size={15} />
          {hindi ? "यह याद हटाएँ" : "Remove memory"}
        </button>
      )}

      <BottomSheet
        open={removeOpen}
        title={hindi ? "क्या यह याद हटा दें?" : "Remove this memory?"}
        onClose={() => setRemoveOpen(false)}
      >
        <p className="apna-muted" style={{ fontSize: "14.5px", margin: 0 }}>
          {hindi
            ? "यह याद Yaadein सूची से हट जाएगी। भेजा गया साधारण परिवार संदेश अपने आप नहीं हटेगा।"
            : "This removes the memory from Yaadein. Any previously sent family update stays separate."}
        </p>
        <button
          type="button"
          className="apna-btn-primary"
          style={{ background: "var(--record)" }}
          onClick={() => {
            setRemoveOpen(false);
            translateAbortRef.current?.abort();
            onStopAudio();
            onRemoveMemory(memory.id);
          }}
        >
          {hindi ? "हाँ, हटाएँ" : "Remove"}
        </button>
        <button
          type="button"
          className="apna-btn-secondary"
          onClick={() => setRemoveOpen(false)}
        >
          {hindi ? "रहने दें" : "Cancel"}
        </button>
      </BottomSheet>
    </div>
  );
}
