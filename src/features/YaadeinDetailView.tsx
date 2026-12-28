"use client";

import { reading } from "@/lib/i18n/reading";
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
import { SAMPLE_PICKLE_MEMORY_ID } from "@/lib/yaadein-contracts";
import { getUiCatalog, interpolate } from "@/lib/i18n/messages";
import { saltLine } from "@/lib/i18n/reading";
import { readingLines } from "@/lib/virasat";
import { LANGUAGE_LIST, getLanguageMeta } from "@/lib/languages";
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
  onOpenCallPreview: (personName: string, question?: string, chosenId?: string) => void;
  onTakeToCalls?: (personName: string, question: string, contactId?: string, line?: string) => void;
  /** Non-self demo contact options for personal call prompts when memory has no recipient. */
  contactOptions?: Array<{ id: string; name: string; hindiName: string }>;
  /** Open the secondary handwritten recipe page first (e.g. Ghar "See recipe"). */
  initialShowSecondaryPage?: boolean;
  /** Accessible label for the Back button matching the entry point. */
  backLabel?: string;
  sampleTitle?:string;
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
  backLabel,sampleTitle,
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

  const hindi = locale === "hi-IN";
  const copy = reading[locale];
  const ui = getUiCatalog(locale);
  const pickle = memory.id === SAMPLE_PICKLE_MEMORY_ID && memory.provenance === "sample";
  const removable = canRemoveMemory(memory, viewerId);

  const lines = readingLines(memory);
  const [position, setPosition] = useState<number|null>(null);
  const [questions, setQuestions] = useState<Record<number,string>>({});
  const customQuestion = position === null ? "" : questions[position] ?? "";
  const line = position === null ? undefined : lines[position];
  const source = line ?? memory.approvedText;
  const segment = position === null ? "" : ":line-"+position;
  function moveTo(index:number|null) {
    translateAbortRef.current?.abort();
    onStopAudio();
    setTranslatedText(null);
    setShowOriginalText(false);
    setTranslationError(null);
    setTranslating(false);
    setPosition(index);
  }
  const needsTranslation = viewLang !== memory.locale;
  const currentTranslationCacheKey = `${memory.id}:${memory.approvedText.length}${segment}:${memory.locale}:${viewLang}`;
  const narrationAssetKey = `yaadein:${memory.id}:narration:${viewLang}:${memory.approvedText.length}${segment}`;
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
      ? locale === "en-IN" ? "Prepared sample" : copy.sample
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

  const callQuestion = line
    ? customQuestion.trim() || (copy.prompt)
    : pickle && locale !== "en-IN" && !hindi ? ui.home.pickleQuestion : memory.groundedQuestion;
  const passage = JSON.stringify([memory.id, position, source, memory.locale, viewLang]);
  const [review, setReview] = useState<string | null>(null);
  const [approved, setApproved] = useState<string | null>(null);
  const ensureTranslatedAndPlay = async () => {
    if (isThisNarrationActive && !isCompleted) {
      onTogglePause();
      return;
    }

    if (!needsTranslation) {
      onPlayNarration(source, viewLang, narrationAssetKey);
      return;
    }

    // The original leaves spoon size open. Machine translation can assume teaspoons.
    const cached = pickle && line === saltLine["hi-IN"]
      ? saltLine[viewLang]
      : translationCacheRef.current.get(currentTranslationCacheKey);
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
          text: source,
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
      : source;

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
        <h1 className="apna-subpage-title">{copy.memory}</h1>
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

      {onTakeToCalls && lines.length > 0 && (
        <section className="virasat-review" data-testid="reading-panel">
          <div className="virasat-tools">
            <strong>{hindi ? "विरासत" : "Virasat"}</strong>
            <button className="apna-text-link" type="button" data-testid="read-lines" aria-pressed={position!==null}
              onClick={()=>moveTo(position===null?0:null)}>
              {position===null ? (copy.read) : (copy.full)}
            </button>
          </div>
          {position!==null && <>
            <div className="virasat-tools">
              <button type="button" disabled={position===0} onClick={()=>moveTo(position-1)}>{copy.prev}</button>
              <strong aria-live="polite">{position+1} / {lines.length}</strong>
              <button type="button" data-testid="next-line" disabled={position===lines.length-1} onClick={()=>moveTo(position+1)}>{copy.next}</button>
            </div>
            <progress value={position+1} max={lines.length} aria-label={hindi?"पंक्ति":"Reading progress"}/>
            <label className="virasat-tools">{copy.language}
              <select value={viewLang} onChange={e=>{moveTo(position);setViewLang(e.target.value as SupportedLocale)}}>
                {LANGUAGE_LIST.map(l=><option key={l.code} value={l.code}>{l.nativeName}</option>)}
              </select>
            </label>
            <small>{copy.check}</small>
          </>}
        </section>
      )}
      {position===null && activeImage && (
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
        <h2 className="apna-heading" style={{ fontSize: "26px" }}>{memory.isSample && sampleTitle ? sampleTitle : pickle && locale !== "en-IN" ? ui.home.pickleTitle : memory.title}</h2>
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

      {!line && needsTranslation && translatedText && (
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
        {line && displayedText!==source && <span className="virasat-original" lang={memory.locale}>{source}</span>}
        {line ? <strong style={{display:"block",fontSize:"20px",overflowWrap:"anywhere"}} lang={translatedText?viewLang:memory.locale}>{displayedText}</strong> : displayedText}
      </p>

      <div style={{ display: "grid", gap: "10px" }}>
        <button
          type="button"
          className="apna-btn-primary"
          disabled={isGeneratingAudio || translating}
          data-saathi-control="memory-play"
          aria-pressed={isPlaying && isThisNarrationActive}
          onClick={() => {
            if (approved === passage || (isThisNarrationActive && !isCompleted)) void ensureTranslatedAndPlay();
            else setReview(passage);
          }}
        >
          {isPlaying && isThisNarrationActive ? (
            <>
              <Pause size={18} />
              {locale === "en-IN" ? "Pause narration" : copy.pause}
            </>
          ) : (
            <>
              <Play size={18} fill="currentColor" />
              {viewLang === "hi-IN"
                ? "हिन्दी में सुनें · AI आवाज़"
                : interpolate(getUiCatalog(viewLang).home.listenIn, { lang: getLanguageMeta(viewLang).nativeName }) + " · " + getUiCatalog(viewLang).common.aiNarration}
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
              translateAbortRef.current?.abort();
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

      {callQuestion && (questionTargetName || (contactOptions && contactOptions.length > 0)) && (
        <div
          className="apna-callout"
          style={{ display: "grid", gap: "10px" }}
        >
          <p className="apna-kicker" style={{ margin: 0 }}>
            {line ? copy.question : effectiveTargetName
              ? hindi
                ? `अगली बार ${effectiveTargetName} से पूछें`
                : `Ask ${effectiveTargetName} next time`
              : hindi
                ? "निजी कॉल सवाल (सदस्य चुनें)"
                : "Personal call question (choose someone)"}
          </p>
          <p className="apna-hindi" style={{ margin: 0, fontSize: "17px", fontWeight: 600 }}>
            {position !== null ? (
              <textarea
                className="apna-textarea"
                rows={2}
                style={{ display:"block", minHeight:"74px", padding:"10px 12px", fontFamily:"var(--font-body)" }}
                aria-label={copy.question}
                value={customQuestion}
                placeholder={copy.prompt}
                maxLength={150}
                onChange={e=>setQuestions({...questions,[position]:e.target.value})}
              />
            ) : <>“{callQuestion}”</>}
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
          {line && <small>{copy.privacy}</small>}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <button
              type="button"
              className="apna-btn-secondary"
              disabled={!effectiveTargetName}
              style={{ width: "auto", minHeight: "42px", padding: "0 14px", fontSize: "14px" }}
              onClick={() => effectiveTargetName && onOpenCallPreview(effectiveTargetName, callQuestion, effectiveTargetId)}
            >
              <Phone size={16} />
              {copy.preview}
            </button>
            {onTakeToCalls && (
              <button data-testid="take-question"
                type="button"
                className="apna-btn-primary"
                data-saathi-control="memory-calls"
                disabled={!effectiveTargetName}
                style={{ width: "auto", minHeight: "42px", padding: "0 14px", fontSize: "14px" }}
                onClick={() =>
                  effectiveTargetName &&
                  onTakeToCalls(effectiveTargetName, callQuestion, effectiveTargetId, line)
                }
              >
                <span>{copy.take}</span>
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
          {copy.remove}
        </button>
      )}

      <BottomSheet open={review === passage} onClose={() => setReview(null)}
        title={hindi ? "सुनने से पहले जाँचें" : "Review before listening"}>
        <strong>{line ? (hindi ? "सिर्फ़ यह पंक्ति" : "Only this line") : (hindi ? "पूरी याद" : "Entire memory")}
          {" · "}{getLanguageMeta(memory.locale).nativeName} → {getLanguageMeta(viewLang).nativeName}</strong>
        <p data-testid="ai-passage" lang={memory.locale}
          style={{whiteSpace:"pre-wrap",maxHeight:"32dvh",overflow:"auto",overflowWrap:"anywhere"}}>{source}</p>
        <p>{hindi
          ? "इस पाठ को " + (needsTranslation ? "अनुवाद और " : "") + "AI आवाज़ के लिए Sarvam को भेजने की अनुमति दें?"
          : "Allow Sarvam to process this text for " + (needsTranslation ? "translation and " : "") + "AI narration?"}</p>
        <button className="apna-btn-primary" data-testid="approve-passage" onClick={()=>{
          if (review !== passage) return;
          setReview(null);
          setApproved(passage);
          void ensureTranslatedAndPlay();
        }}>{hindi ? "अनुमति दें और सुनें" : "Allow and listen"}</button>
        <button className="apna-btn-secondary" onClick={()=>setReview(null)}>{hindi?"रहने दें":"Cancel"}</button>
      </BottomSheet>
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
