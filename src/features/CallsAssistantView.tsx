"use client";

import React, { useMemo, useState } from "react";
import {
  Bell,
  CalendarPlus,
  Check,
  Mic,
  Phone,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { ActorId, FamilyMember, SupportedLocale } from "@/lib/contracts";
import type {
  ActiveCallsHandoff,
  CallReminder,
  FollowUpApiResponse,
} from "@/lib/assistant-contracts";
import {
  buildReminderIcs,
  formatIstReminderLabel,
  getIstParts,
  buildIstDate,
} from "@/lib/assistant-time";
import {
  buildLocalFollowUpFallback,
  selectViewerReminders,
} from "@/lib/assistant-selectors";
import { BrandLogo } from "@/components/BrandLogo";
import { FamilyAvatar } from "@/components/FamilyAvatar";
import { BottomSheet } from "@/components/BottomSheet";
import { ProcessingWave } from "@/components/MotionPrimitives";

interface CallsAssistantViewProps {
  familyName: string;
  familyId: string;
  isPrivateMode: boolean;
  viewerId: ActorId;
  viewerName: string;
  locale: SupportedLocale;
  showMiniPlayer: boolean;
  /** Primary contact for the current suggestion. */
  contactMember: FamilyMember | null;
  contactId: ActorId | null;
  /** Explicit handoff from Yaadein / Radio, if any. */
  handoff: ActiveCallsHandoff | null;
  /** Fallback question from Radio call starter. */
  defaultQuestion: string | null;
  defaultHeading: string;
  defaultSourceLabel: string;
  defaultSourceText: string;
  defaultSourceId: string;
  defaultSourceCreatedAt: string;
  defaultSourceKind: "note" | "memory";
  /** Current in-memory Demo reminders. */
  reminders: CallReminder[];
  onClearHandoff: () => void;
  onOpenCallPreview: (name: string) => void;
  onListenSource: () => void;
  onOpenSource: () => void;
  onConfirmReminder: (reminder: CallReminder) => void;
  onCompleteReminder: (reminderId: string) => void;
  onUndoCompleteReminder: (reminderId: string) => void;
  onRemoveReminder: (reminderId: string) => void;
  onOpenYaadein: () => void;
}

function downloadIcsFile(reminder: CallReminder) {
  const ics = buildReminderIcs({
    uid: reminder.id,
    dueAtIso: reminder.dueAtIso,
    summary: "Call home",
  });
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "apna-call-reminder.ics";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function CallsAssistantView({
  familyName,
  familyId,
  isPrivateMode,
  viewerId,
  viewerName,
  locale,
  showMiniPlayer,
  contactMember,
  contactId,
  handoff,
  defaultQuestion,
  defaultHeading,
  defaultSourceLabel,
  defaultSourceText,
  defaultSourceId,
  defaultSourceCreatedAt,
  defaultSourceKind,
  reminders,
  onClearHandoff,
  onOpenCallPreview,
  onListenSource,
  onOpenSource,
  onConfirmReminder,
  onCompleteReminder,
  onUndoCompleteReminder,
  onRemoveReminder,
  onOpenYaadein,
}: CallsAssistantViewProps) {
  const hindi = locale === "hi-IN";
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<FollowUpApiResponse | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [remindOpen, setRemindOpen] = useState(false);
  const [selectedDueIso, setSelectedDueIso] = useState<string>("");
  const [customDateTime, setCustomDateTime] = useState<string>("");
  const [voiceSheetOpen, setVoiceSheetOpen] = useState(false);

  const { active, completed } = useMemo(
    () => selectViewerReminders(reminders, viewerId, new Date()),
    [reminders, viewerId]
  );

  const activeQuestion =
    analysis?.question ??
    handoff?.question ??
    defaultQuestion ??
    null;

  const activeEvidence =
    analysis?.evidenceQuote ??
    handoff?.evidenceQuote ??
    null;

  const openReminderSheet = () => {
    const now = new Date();
    const parts = getIstParts(now);
    const tomorrow7pm = buildIstDate(parts.year, parts.month, parts.day + 1, 19, 0);
    const fallbackIso = tomorrow7pm
      ? tomorrow7pm.toISOString()
      : new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
    setSelectedDueIso(fallbackIso);
    setCustomDateTime("");
    setRemindOpen(true);
  };

  const applyPreset = (dayOffset: number, hour: number) => {
    const now = new Date();
    const parts = getIstParts(now);
    const candidate = buildIstDate(parts.year, parts.month, parts.day + dayOffset, hour, 0);
    if (!candidate) return;
    const finalDate =
      candidate.getTime() > now.getTime()
        ? candidate
        : buildIstDate(parts.year, parts.month, parts.day + dayOffset + 1, hour, 0) ?? candidate;
    setSelectedDueIso(finalDate.toISOString());
    setCustomDateTime("");
  };

  const handleFindFollowUp = async () => {
    if (isPrivateMode || analyzing || !contactMember || !defaultSourceText.trim()) return;
    setAnalyzing(true);
    setAnalysisError(null);
    try {
      const res = await fetch("/api/assistant/follow-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: defaultSourceText,
          sourceKind: handoff?.sourceKind ?? defaultSourceKind,
          sourceId: handoff?.sourceId ?? defaultSourceId,
          sourceCreatedAt: defaultSourceCreatedAt,
          speakerRole: "other",
          speakerLabel: contactMember.name,
          listenerLabel: viewerName,
          locale,
        }),
      });
      if (!res.ok) {
        const local = buildLocalFollowUpFallback({
          text: defaultSourceText,
          speakerRole: "other",
          speakerLabel: contactMember.name,
          locale,
          sourceKind: handoff?.sourceKind ?? defaultSourceKind,
        });
        setAnalysis(local);
        setAnalysisError(
          hindi
            ? "अभी ऑनलाइन सुझाव उपलब्ध नहीं है। सुरक्षित स्थानीय सुझाव दिखाया गया है।"
            : "Live analysis unavailable right now. Showing a cautious local suggestion."
        );
        return;
      }
      const data = (await res.json()) as FollowUpApiResponse;
      setAnalysis(data);
    } catch {
      const local = buildLocalFollowUpFallback({
        text: defaultSourceText,
        speakerRole: "other",
        speakerLabel: contactMember.name,
        locale,
        sourceKind: handoff?.sourceKind ?? defaultSourceKind,
      });
      setAnalysis(local);
      setAnalysisError(
        hindi
          ? "नेटवर्क समस्या है। सुरक्षित स्थानीय सुझाव दिखाया गया है।"
          : "Offline. Showing a cautious local suggestion."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const confirmSaveReminder = () => {
    if (!contactMember || !contactId || !selectedDueIso) return;
    const due = new Date(selectedDueIso);
    if (Number.isNaN(due.getTime()) || due.getTime() <= Date.now()) return;

    const reminder: CallReminder = {
      id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `rem-${Date.now()}`,
      familyId,
      ownerId: viewerId,
      contactId,
      contactName: hindi ? contactMember.hindiName : contactMember.name,
      sourceKind: handoff?.sourceKind ?? defaultSourceKind,
      sourceId: handoff?.sourceId ?? defaultSourceId,
      sourceRevision: handoff?.sourceRevision ?? defaultSourceText,
      sourceTitle: handoff?.sourceTitle ?? defaultSourceLabel,
      purpose: activeQuestion ?? (hindi ? `${contactMember.hindiName} से बात करें` : `Call ${contactMember.name}`),
      question: activeQuestion,
      evidenceQuote: activeEvidence,
      rawTimePhrase: analysis?.timePhrase ?? null,
      dueAtIso: due.toISOString(),
      timeZone: "Asia/Kolkata",
      state: "confirmed",
      origin: analysis?.origin === "prism-105b" ? "prism-proposal" : "user-confirmed",
      createdAtIso: new Date().toISOString(),
      completedAtIso: null,
    };
    onConfirmReminder(reminder);
    setRemindOpen(false);
  };

  return (
    <div
      className={`apna-content apna-trans-tab ${showMiniPlayer ? "has-mini" : ""}`}
      style={{ gap: "16px" }}
    >
      <header className="apna-header">
        <BrandLogo variant="dark" height={28} />
        <span className="apna-sandbox-note">{familyName}</span>
      </header>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
        <h1 className="apna-heading">{hindi ? "अधूरी बात" : "Adhuri baat"}</h1>
        <button
          type="button"
          className="apna-btn-secondary"
          style={{ width: "auto", minHeight: "40px", padding: "0 12px", fontSize: "13px" }}
          onClick={() => setVoiceSheetOpen(true)}
        >
          <Mic size={15} />
          <span>{hindi ? "APNA से बोलें" : "Voice guide"}</span>
        </button>
      </div>

      <div
        className="apna-empty-card"
        style={{ justifyContent: "flex-start", paddingTop: "14px", gap: "10px" }}
      >
        {contactMember && <FamilyAvatar member={contactMember} size={72} />}
        <p className="apna-kicker" style={{ marginTop: "2px", marginBottom: 0 }}>
          {defaultHeading}
        </p>

        <h2 className="apna-empty-title" style={{ fontSize: "20px", lineHeight: 1.4 }}>
          {analysis?.decision.suppressedForSensitivity
            ? hindi
              ? "इस संदेश को अपने आप आगे नहीं दिखाया गया। चाहें तो साधारण हाल-चाल पूछें।"
              : "This update was kept quiet for privacy. You can still call just to say hello."
            : activeQuestion ??
              (hindi
                ? "बस हाल-चाल पूछने के लिए भी फ़ोन कर सकते हैं।"
                : "Even a quick hello makes a good call.")}
        </h2>

        {activeEvidence && !analysis?.decision.suppressedForSensitivity && (
          <p className="apna-muted" style={{ fontSize: "12.5px", margin: 0, maxWidth: "300px" }}>
            {hindi ? "आधार: " : "Why this? "}“{activeEvidence}”
          </p>
        )}

        <button
          type="button"
          className="apna-text-link"
          style={{ fontSize: "12.5px", minHeight: "30px" }}
          onClick={onOpenSource}
        >
          {handoff ? handoff.sourceTitle : defaultSourceLabel}
        </button>

        {handoff && (
          <button
            type="button"
            className="apna-text-link"
            style={{ fontSize: "12px", color: "var(--ink-muted)", minHeight: "26px" }}
            onClick={onClearHandoff}
          >
            {hindi ? "सामान्य सुझाव दिखाएँ" : "Clear selected source"}
          </button>
        )}

        {analyzing && (
          <ProcessingWave label={hindi ? "संदेश देखा जा रहा है…" : "Checking this update…"} />
        )}

        {analysisError && (
          <p className="apna-muted" role="status" style={{ fontSize: "12.5px", margin: 0 }}>
            {analysisError}
          </p>
        )}

        <div style={{ display: "grid", gap: "10px", width: "100%", marginTop: "6px" }}>
          <button
            type="button"
            className="apna-btn-primary"
            disabled={!contactMember}
            onClick={() => contactMember && onOpenCallPreview(hindi ? contactMember.hindiName : contactMember.name)}
          >
            <Phone size={18} />
            {hindi
              ? `${contactMember?.hindiName ?? "परिवार"} को फ़ोन करें (प्रीव्यू)`
              : `Call ${contactMember?.name ?? "family"} (preview)`}
          </button>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
            <button
              type="button"
              className="apna-btn-secondary"
              disabled={!contactMember || isPrivateMode}
              onClick={openReminderSheet}
            >
              <Bell size={16} />
              <span>{hindi ? "याद दिलाएँ" : "Remind me"}</span>
            </button>

            <button
              type="button"
              className="apna-btn-secondary"
              onClick={onListenSource}
            >
              <Play size={16} />
              <span>{hindi ? "सुनें" : "Listen"}</span>
            </button>
          </div>

          {!isPrivateMode && contactMember && defaultSourceText.trim() && (
            <button
              type="button"
              className="apna-text-link"
              disabled={analyzing}
              style={{ justifySelf: "center", fontSize: "13px" }}
              onClick={() => void handleFindFollowUp()}
            >
              <Sparkles size={14} />
              <span>{hindi ? "नया सवाल सुझाएँ (Sarvam Prism)" : "Find a follow-up (Sarvam Prism)"}</span>
            </button>
          )}
        </div>
      </div>

      {active.length > 0 && (
        <section aria-label={hindi ? "तय की गई यादें" : "Your call reminders"} style={{ display: "grid", gap: "8px" }}>
          <h2 className="apna-section-title" style={{ fontSize: "17px", margin: 0 }}>
            {hindi ? "याद दिलाने के समय" : "Upcoming reminders"}
          </h2>
          {active.map((rem) => {
            const overdue = new Date(rem.dueAtIso).getTime() <= Date.now();
            return (
              <div
                key={rem.id}
                className="apna-callout"
                style={{ display: "grid", gap: "8px" }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "8px" }}>
                  <strong style={{ fontSize: "14.5px" }}>{rem.contactName}</strong>
                  <span style={{ fontSize: "12px", color: overdue ? "var(--record)" : "var(--ink-muted)", fontWeight: overdue ? 700 : 500 }}>
                    {overdue ? (hindi ? "समय हो गया · " : "Due · ") : ""}
                    {formatIstReminderLabel(rem.dueAtIso, locale)}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: "13.5px" }}>{rem.purpose}</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                  <button
                    type="button"
                    className="apna-btn-primary"
                    style={{ width: "auto", minHeight: "36px", padding: "0 12px", fontSize: "13px" }}
                    onClick={() => onCompleteReminder(rem.id)}
                  >
                    <Check size={14} />
                    <span>{hindi ? "बात हो गई" : "We spoke"}</span>
                  </button>
                  <button
                    type="button"
                    className="apna-btn-secondary"
                    style={{ width: "auto", minHeight: "36px", padding: "0 12px", fontSize: "13px" }}
                    onClick={() => downloadIcsFile(rem)}
                  >
                    <CalendarPlus size={14} />
                    <span>{hindi ? "कैलेंडर में जोड़ें" : "Add to calendar"}</span>
                  </button>
                  <button
                    type="button"
                    className="apna-btn-danger-link"
                    style={{ fontSize: "12.5px" }}
                    onClick={() => onRemoveReminder(rem.id)}
                  >
                    <Trash2 size={13} />
                    <span>{hindi ? "हटाएँ" : "Remove"}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {completed.length > 0 && (
        <section aria-label={hindi ? "पूरी हुई बातें" : "Completed calls"} style={{ display: "grid", gap: "6px" }}>
          <h2 className="apna-muted" style={{ fontSize: "13px", margin: 0, fontWeight: 600 }}>
            {hindi ? "हो चुकी बातचीत" : "Marked done"}
          </h2>
          {completed.map((rem) => (
            <div
              key={rem.id}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
                padding: "8px 12px",
                borderRadius: "12px",
                border: "1px solid var(--rule)",
                fontSize: "13px",
              }}
            >
              <span>{rem.contactName} · {rem.purpose}</span>
              <button
                type="button"
                className="apna-text-link"
                style={{ fontSize: "12.5px", minHeight: "30px" }}
                onClick={() => onUndoCompleteReminder(rem.id)}
              >
                <RotateCcw size={13} />
                <span>{hindi ? "वापस लें" : "Undo"}</span>
              </button>
            </div>
          ))}
        </section>
      )}

      <BottomSheet
        open={remindOpen}
        title={hindi ? "कब याद दिलाएँ?" : "Set a call reminder"}
        onClose={() => setRemindOpen(false)}
      >
        <p className="apna-muted" style={{ fontSize: "13.5px", margin: 0 }}>
          {hindi
            ? "इस डेमो में रिमाइंडर केवल रीफ़्रेश तक रहते हैं। कोई असली फ़ोन या नोटिफ़िकेशन नहीं भेजा जाता।"
            : "In this demo, reminders last until you refresh. Nothing is dialled or pushed automatically."}
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
          <button
            type="button"
            className="apna-btn-secondary"
            style={{ minHeight: "42px", fontSize: "13px" }}
            onClick={() => applyPreset(0, 19)}
          >
            {hindi ? "आज शाम 7 बजे" : "This evening · 7 pm"}
          </button>
          <button
            type="button"
            className="apna-btn-secondary"
            style={{ minHeight: "42px", fontSize: "13px" }}
            onClick={() => applyPreset(1, 19)}
          >
            {hindi ? "कल शाम 7 बजे" : "Tomorrow · 7 pm"}
          </button>
        </div>

        <label style={{ display: "grid", gap: "6px", fontSize: "13px", fontWeight: 600 }}>
          {hindi ? "अपना समय चुनें (IST)" : "Or pick a date & time (IST)"}
          <input
            type="datetime-local"
            className="apna-textarea"
            style={{ minHeight: "44px", resize: "none", fontSize: "13.5px" }}
            value={customDateTime}
            onChange={(e) => {
              const v = e.target.value;
              setCustomDateTime(v);
              if (v) {
                const parsed = new Date(`${v}:00+05:30`);
                if (!Number.isNaN(parsed.getTime())) {
                  setSelectedDueIso(parsed.toISOString());
                }
              }
            }}
          />
        </label>

        {selectedDueIso && (
          <div className="apna-callout" style={{ fontSize: "13.5px" }}>
            <strong>{hindi ? "चयनित समय: " : "Reminder for: "}</strong>
            {formatIstReminderLabel(selectedDueIso, locale)}
          </div>
        )}

        <button
          type="button"
          className="apna-btn-primary"
          disabled={!selectedDueIso || new Date(selectedDueIso).getTime() <= Date.now()}
          onClick={confirmSaveReminder}
        >
          <Check size={17} />
          <span>{hindi ? "रिमाइंडर सहेजें" : "Confirm reminder"}</span>
        </button>
      </BottomSheet>

      <BottomSheet
        open={voiceSheetOpen}
        title={hindi ? "APNA से बोलें" : "APNA voice guide"}
        onClose={() => setVoiceSheetOpen(false)}
      >
        <p className="apna-muted" style={{ fontSize: "14px", margin: 0 }}>
          {hindi
            ? "लाइव वॉयस एजेंट अभी इस सर्वर पर कॉन्फ़िगर नहीं है। आप नीचे बड़े बटन से वही सभी काम कर सकते हैं।"
            : "Live Voice Agents are not configured on this server yet. Use the direct tap shortcuts below."}
        </p>
        <div style={{ display: "grid", gap: "10px" }}>
          <button
            type="button"
            className="apna-btn-primary"
            onClick={() => {
              setVoiceSheetOpen(false);
              onListenSource();
            }}
          >
            <Play size={18} fill="currentColor" />
            <span>{hindi ? "ताज़ा ख़बर सुनें" : "Play latest update"}</span>
          </button>
          <button
            type="button"
            className="apna-btn-secondary"
            onClick={() => {
              setVoiceSheetOpen(false);
              onOpenYaadein();
            }}
          >
            <span>{hindi ? "मेरी यादें खोलें" : "Open Yaadein"}</span>
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
