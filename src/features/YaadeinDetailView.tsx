"use client";

import React, { useState } from "react";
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
import type { YaadeinMemory } from "@/lib/yaadein-contracts";
import { canRemoveMemory } from "@/lib/yaadein-selectors";
import { BottomSheet } from "@/components/BottomSheet";
import { ProcessingWave } from "@/components/MotionPrimitives";

interface YaadeinDetailViewProps {
  memory: YaadeinMemory;
  viewerId: string;
  locale: SupportedLocale;
  isPlaying: boolean;
  isGeneratingAudio: boolean;
  narrationError: string | null;
  hasActiveNarration: boolean;
  activeSource: "narration" | "original";
  onBack: () => void;
  onPlayNarration: (text: string, targetLang: SupportedLocale) => void;
  onPlayOriginal: () => void;
  onTogglePause: () => void;
  onOpenCallPreview: (personName: string, question?: string) => void;
  onRemoveMemory: (memoryId: string) => void;
}

export function YaadeinDetailView({
  memory,
  viewerId,
  locale,
  isPlaying,
  isGeneratingAudio,
  narrationError,
  hasActiveNarration,
  activeSource,
  onBack,
  onPlayNarration,
  onPlayOriginal,
  onTogglePause,
  onOpenCallPreview,
  onRemoveMemory,
}: YaadeinDetailViewProps) {
  const [viewLang, setViewLang] = useState<SupportedLocale>(locale);
  const [showSecondaryPage, setShowSecondaryPage] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const hindi = viewLang === "hi-IN";
  const removable = canRemoveMemory(memory, viewerId);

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

  return (
    <div className="apna-content no-nav apna-trans-forward" style={{ gap: "16px" }}>
      <header
        className="apna-subpage-header"
        style={{ gridTemplateColumns: "44px 1fr auto", alignItems: "center" }}
      >
        <button
          type="button"
          className="apna-icon-btn"
          aria-label={hindi ? "वापस जाएँ" : "Back to Yaadein"}
          onClick={onBack}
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
          onClick={() => setViewLang((l) => (l === "hi-IN" ? "en-IN" : "hi-IN"))}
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

      <p
        className={hindi ? "apna-hindi" : undefined}
        style={{
          margin: 0,
          whiteSpace: "pre-wrap",
          fontSize: "17px",
          lineHeight: 1.6,
          color: "var(--ink)",
        }}
      >
        {memory.approvedText}
      </p>

      <div style={{ display: "grid", gap: "10px" }}>
        <button
          type="button"
          className="apna-btn-primary"
          disabled={isGeneratingAudio}
          onClick={() => {
            if (isPlaying && activeSource === "narration") {
              onTogglePause();
            } else if (hasActiveNarration && activeSource === "narration") {
              onTogglePause();
            } else {
              onPlayNarration(memory.approvedText, viewLang);
            }
          }}
        >
          {isPlaying && activeSource === "narration" ? (
            <>
              <Pause size={18} />
              {hindi ? "रोकें" : "Pause narration"}
            </>
          ) : (
            <>
              <Play size={18} fill="currentColor" />
              {hindi ? "हिन्दी में सुनें · AI आवाज़" : "Listen in English · AI narration"}
            </>
          )}
        </button>

        {isGeneratingAudio && (
          <div style={{ display: "flex", justifyContent: "center" }}>
            <ProcessingWave label={hindi ? "आवाज़ तैयार हो रही है…" : "Preparing narration…"} />
          </div>
        )}

        {narrationError && (
          <div className="apna-error-callout" role="alert">{narrationError}</div>
        )}

        {memory.originalAudioUrl && (
          <button
            type="button"
            className="apna-btn-secondary"
            onClick={onPlayOriginal}
          >
            <Ear size={18} />
            {isPlaying && activeSource === "original"
              ? hindi ? "असली आवाज़ रोकें" : "Pause original recording"
              : hindi ? `${memory.storytellerName} की असली रिकॉर्डिंग सुनें` : "Play original recording"}
          </button>
        )}
      </div>

      {memory.groundedQuestion && (
        <div
          className="apna-callout"
          style={{ display: "grid", gap: "10px" }}
        >
          <p className="apna-kicker" style={{ margin: 0 }}>
            {hindi ? `अगली बार ${memory.storytellerName} से पूछें` : `Ask ${memory.storytellerName} next time`}
          </p>
          <p className="apna-hindi" style={{ margin: 0, fontSize: "17px", fontWeight: 600 }}>
            “{memory.groundedQuestion}”
          </p>
          <button
            type="button"
            className="apna-btn-secondary"
            style={{ width: "auto", minHeight: "42px", padding: "0 14px", fontSize: "14px", justifySelf: "start" }}
            onClick={() => onOpenCallPreview(memory.storytellerName, memory.groundedQuestion)}
          >
            <Phone size={16} />
            {hindi ? "फ़ोन प्रीव्यू" : "Call preview"}
          </button>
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
