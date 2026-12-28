"use client";
import { getUiCatalog } from "@/lib/i18n/messages";
import {stories} from "@/lib/i18n/stories";
import {Pihu} from "@/components/Pihu";
import {labels} from "@/components/Interface";

import { reading } from "@/lib/i18n/reading";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  CalendarClock,
  CalendarPlus,
  Check,
  Mic,
  Phone,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
} from "lucide-react";
import type { ActorId, FamilyMember, SupportedLocale } from "@/lib/contracts";
import type {
  ActiveCallsHandoff,
  CallReminder,
  FollowUpApiResponse,
} from "@/lib/assistant-contracts";
import {
  buildIstPresetDate,
  buildReminderIcs,
  formatIstReminderLabel,
  parseCustomIstDateTime,
  toIstDateTimeLocalValue,
} from "@/lib/assistant-time";
import {
  buildLocalFollowUpFallback,
  selectViewerReminders,
  type ResolvedCallsSource,
} from "@/lib/assistant-selectors";
import { BrandLogo } from "@/components/BrandLogo";
import { FamilyAvatar } from "@/components/FamilyAvatar";
import { BottomSheet } from "@/components/BottomSheet";
import { ProcessingWave } from "@/components/MotionPrimitives";
import { resolveSaathiLocale } from "@/lib/voice-saathi-constants";
import { VoiceGuideSheet } from "./VoiceGuideSheet";
import type { VoiceActionProposal } from "@/lib/voice-intent";
import { SHARMA_MEMBERS } from "@/lib/sample-data";

interface CallsAssistantViewProps {
  familyName: string;
  familyId: string;
  members?: Record<ActorId, FamilyMember>;
  allowedMemberIds?: readonly ActorId[];
  memberAliases?: Partial<Record<ActorId, readonly string[]>>;
  isPrivateMode: boolean;
  viewerId: ActorId;
  locale: SupportedLocale;
  showMiniPlayer: boolean;
  /** Single authoritative source resolved strictly from current visible data. */
  source: ResolvedCallsSource | null;
  /** Validated memory handoff (only passed when source still exists). */
  handoff: ActiveCallsHandoff | null;
  scopedAnalysis: FollowUpApiResponse | null;
  onAnalysis: (scopeKey: string, result: FollowUpApiResponse) => void;
  isSuppressed: boolean;
  activeQuestion: string | null;
  scene?:string;
  ideas?:string[];
  relativeName?:string;
  onIdea?:(question:string)=>void;
  playableText: string;
  defaultHeading: string;
  /** Current in-memory Demo reminders. */
  reminders: CallReminder[];
  /** Whether the shared audio player is currently playing/loading this Calls text. */
  isPlayingCallsAudio: boolean;
  isGeneratingCallsAudio: boolean;
  /** Optional reminder ID focused when tapping a specific reminder row from Ghar. */
  focusedReminderId?: string | null;
  onClearFocusedReminder?: () => void;
  onClearHandoff: () => void;
  onOpenCallPreview: (name: string, id: ActorId, question?: string) => void;
  onPlaySourceText: (text: string, label: string, key: string) => void;
  /** Plays the newest visible update authored specifically by authorId. Returns false if none exists. */
  onPlayAuthorUpdate?: (authorId: ActorId) => boolean;
  onStopAudio: () => void;
  /** Cancels any pending/active Calls-only audio without disturbing unrelated Radio/Yaadein playback. */
  onCancelCallsAudio?: () => void;
  onOpenSource: () => void;
  onBack?: () => void;
  onGoHome?: () => void;
  /** Opens the app-level persistent APNA Saathi voice sheet. */
  onOpenSaathi?: () => void;
  /** Optional voice proposal dispatched from the app-level persistent Saathi session. */
  voiceControls?: React.ReactNode;
  previewReminder?: ActorId | null;
  onConsumePreviewReminder?: () => void;
  incomingSaathiProposal?: { id: number; proposal: VoiceActionProposal } | null;
  onConsumeSaathiProposal?: (id: number) => void;
  onConfirmReminder: (reminder: CallReminder) => void;
  onRescheduleReminder: (reminderId: string, dueAtIso: string) => void;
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
  members = SHARMA_MEMBERS,
  allowedMemberIds,
  memberAliases,
  isPrivateMode,
  viewerId,
  locale,
  showMiniPlayer,
  source,
  handoff,
  scopedAnalysis,
  onAnalysis,
  isSuppressed,
  activeQuestion,scene,ideas=[],onIdea,relativeName,
  playableText,
  defaultHeading,
  reminders,
  isPlayingCallsAudio,
  isGeneratingCallsAudio,
  focusedReminderId,
  onClearFocusedReminder,
  onClearHandoff,
  onOpenCallPreview,
  onPlaySourceText,
  onPlayAuthorUpdate,
  onStopAudio,
  onCancelCallsAudio,
  onOpenSource,
  onBack,
  onGoHome,
  onOpenSaathi,
  voiceControls,
  previewReminder,
  onConsumePreviewReminder,
  incomingSaathiProposal,
  onConsumeSaathiProposal,
  onConfirmReminder,
  onRescheduleReminder,
  onCompleteReminder,
  onUndoCompleteReminder,
  onRemoveReminder,
  onOpenYaadein,
}: CallsAssistantViewProps) {
  const words=stories[locale],ui=getUiCatalog(locale);
  const hindi = locale === "hi-IN";
  const scopeKey = source?.scopeKey ?? "none";

  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [choosingIdea, setChoosingIdea] = useState(false);
  const [remindOpen, setRemindOpen] = useState(false);
  const [editingReminderId, setEditingReminderId] = useState<string | null>(null);
  const [draftContactId, setDraftContactId] = useState<ActorId | null>(null);
  const [proposalMode, setProposalMode] = useState(false);
  const [selectedDueIso, setSelectedDueIso] = useState<string>("");
  const [customDateTime, setCustomDateTime] = useState<string>("");
  const [customError, setCustomError] = useState<string | null>(null);
  const [voiceSheetOpen, setVoiceSheetOpen] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const conversationCardRef = useRef<HTMLDivElement | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const reqSeqRef = useRef(0);
  const confirmingRef = useRef(false);
  const consumedSaathiProposalRef = useRef<number | null>(null);

  // Immediately clear stale derived state & cancel in-flight requests whenever
  // the viewer, source, revision, or mode changes.
  useEffect(() => {
    reqSeqRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    onCancelCallsAudio?.();
    setAnalyzing(false);
    // Analysis belongs to the shared Calls/Saathi scope, even across tab changes.
    setAnalysisError(null);
    setRemindOpen(false);
    setEditingReminderId(null);
    setDraftContactId(null);
    setProposalMode(false);
    setCustomError(null);
    setVoiceNotice(null);
    return () => {
      reqSeqRef.current += 1;
      abortRef.current?.abort();
    };
  }, [scopeKey, isPrivateMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Refresh due/overdue state when returning to foreground or every 30s.
  useEffect(() => {
    const refresh = () => setNowTick(Date.now());
    const id = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  // The audio owner can change while analysis is pending. Use the
  // current render's guarded callback for both server and local skip.
  React.useLayoutEffect(() => {
    if (isSuppressed) onCancelCallsAudio?.();
  }, [isSuppressed, onCancelCallsAudio]);

  const { active, completed } = useMemo(
    () => selectViewerReminders(reminders, viewerId, new Date(nowTick)),
    [reminders, viewerId, nowTick]
  );

  const focusedReminder = focusedReminderId
    ? active.find((r) => r.id === focusedReminderId) ?? null
    : null;

  const contactMember = source?.contactMember ?? null;
  const contactName = relativeName ?? (contactMember
    ? hindi
      ? contactMember.hindiName
      : contactMember.name
    : null);

  const activeEvidence = isSuppressed
    ? null
    : scopedAnalysis
      ? scopedAnalysis.evidenceQuote
      : handoff?.evidenceQuote ?? null;

  const isThisEveningAvailable = useMemo(() => {
    const now = new Date(nowTick);
    const slot = buildIstPresetDate(now, 0, 19, 0);
    return Boolean(slot && slot.getTime() > now.getTime());
  }, [nowTick]);

  const openReminderSheet = (options?: {
    dueIso?: string | null;
    fromProposal?: boolean;
    draftContactId?: ActorId | null;
    rescheduleReminder?: CallReminder | null;
  }) => {
    const now = new Date();
    setNowTick(now.getTime());
    setCustomError(null);
    confirmingRef.current = false;

    if (options?.rescheduleReminder) {
      setEditingReminderId(options.rescheduleReminder.id);
      setDraftContactId(options.rescheduleReminder.contactId);
      setProposalMode(false);
      setSelectedDueIso(options.rescheduleReminder.dueAtIso);
      setCustomDateTime(toIstDateTimeLocalValue(options.rescheduleReminder.dueAtIso));
      setRemindOpen(true);
      return;
    }

    setEditingReminderId(null);
    setDraftContactId(
      options?.fromProposal
        ? options.draftContactId && options.draftContactId !== viewerId
          ? options.draftContactId
          : null
        : options?.draftContactId && options.draftContactId !== viewerId
          ? options.draftContactId
          : source?.contactId ?? null
    );
    setProposalMode(Boolean(options?.fromProposal));

    if (options?.dueIso) {
      const parsed = new Date(options.dueIso);
      if (!Number.isNaN(parsed.getTime()) && parsed.getTime() > now.getTime()) {
        setSelectedDueIso(parsed.toISOString());
        setCustomDateTime(toIstDateTimeLocalValue(parsed.toISOString()));
        setRemindOpen(true);
        return;
      }
    }

    // If a proposal needs time clarification, do NOT silently substitute 19:00.
    if (options?.fromProposal) {
      setSelectedDueIso("");
      setCustomDateTime("");
      setRemindOpen(true);
      return;
    }

    // Manual scheduling default: Tomorrow 7:00 pm IST via shared calendar math.
    const tomorrow7pm = buildIstPresetDate(now, 1, 19, 0);
    const fallbackIso = tomorrow7pm ? tomorrow7pm.toISOString() : "";
    setSelectedDueIso(fallbackIso);
    setCustomDateTime(fallbackIso ? toIstDateTimeLocalValue(fallbackIso) : "");
    setRemindOpen(true);
  };

  const applyPreset = (dayOffset: number, hour: number) => {
    const now = new Date();
    setNowTick(now.getTime());
    setCustomError(null);
    const candidate = buildIstPresetDate(now, dayOffset, hour, 0);
    if (!candidate || candidate.getTime() <= now.getTime()) {
      setCustomError(
        hindi
          ? "यह समय पहले ही बीत चुका है। कृपया कोई आगे का समय चुनें।"
          : "That time has already passed. Please choose a future time."
      );
      return;
    }
    const iso = candidate.toISOString();
    setSelectedDueIso(iso);
    setCustomDateTime(toIstDateTimeLocalValue(iso));
  };

  // A tap is a manual reminder, with a known recipient and an editable preset.
  useEffect(() => {
    if (!previewReminder) return;
    if (!isPrivateMode && previewReminder !== viewerId && members[previewReminder]) {
      openReminderSheet({ draftContactId: previewReminder });
    }
    onConsumePreviewReminder?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewReminder]);

  // Consume proposals dispatched by the lifted app-level Saathi session.
  useEffect(() => {
    if (!incomingSaathiProposal) return;
    if (consumedSaathiProposalRef.current === incomingSaathiProposal.id) return;
    consumedSaathiProposalRef.current = incomingSaathiProposal.id;
    const { id, proposal } = incomingSaathiProposal;
    setVoiceNotice(null);
    if (proposal.kind === "OPEN_CONVERSATION") {
      window.setTimeout(() => {
        const el = conversationCardRef.current;
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.focus();
        }
      }, 0);
    } else if (proposal.kind === "PLAY_UPDATE" && proposal.contactId) {
      const ok = onPlayAuthorUpdate ? onPlayAuthorUpdate(proposal.contactId) : false;
      if (!ok) {
        const target = members[proposal.contactId];
        const name = target ? (hindi ? target.hindiName : target.name) : "";
        setVoiceNotice(
          hindi
            ? `${name} की कोई उपलब्ध ख़बर अभी नहीं मिली।`
            : `No eligible update from ${name} is available right now.`
        );
      }
    } else if (proposal.kind === "DRAFT_REMINDER") {
      openReminderSheet({
        draftContactId: proposal.contactId ?? null,
        dueIso: proposal.dueAtIso ?? null,
        fromProposal: true,
      });
    }
    onConsumeSaathiProposal?.(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingSaathiProposal, hindi]);

  const handleFindFollowUp = async () => {
    if (isPrivateMode || analyzing || !source || !source.approvedText.trim()) return;
    const reqId = ++reqSeqRef.current;
    const activeScope = source.scopeKey;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setAnalyzing(true);
    setAnalysisError(null);
    try {
      const res = await fetch("/api/assistant/follow-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          text: source.approvedText,
          sourceKind: source.sourceKind,
          sourceId: source.sourceId,
          sourceCreatedAt: source.sourceCreatedAt,
          speakerRole: source.speakerRole,
          speakerLabel: source.speakerLabel,
          listenerLabel: source.listenerLabel,
          locale,
        }),
      });
      if (reqSeqRef.current !== reqId) return;
      if (!res.ok) {
        const local = buildLocalFollowUpFallback({
          text: source.approvedText,
          speakerRole: source.speakerRole,
          speakerLabel: source.speakerLabel,
          listenerLabel: source.listenerLabel,
          locale,
          sourceKind: source.sourceKind,
          sourceCreatedAt: source.sourceCreatedAt,
        });
        onAnalysis(activeScope, local);
        setAnalysisError(
          hindi
            ? "अभी ऑनलाइन सुझाव उपलब्ध नहीं है। सुरक्षित स्थानीय सुझाव दिखाया गया है।"
            : "Live analysis unavailable right now. Showing a cautious local suggestion."
        );
        return;
      }
      const data = (await res.json()) as FollowUpApiResponse;
      if (reqSeqRef.current !== reqId) return;
      onAnalysis(activeScope, data);
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      if (reqSeqRef.current !== reqId) return;
      const local = buildLocalFollowUpFallback({
        text: source.approvedText,
        speakerRole: source.speakerRole,
        speakerLabel: source.speakerLabel,
        listenerLabel: source.listenerLabel,
        locale,
        sourceKind: source.sourceKind,
        sourceCreatedAt: source.sourceCreatedAt,
      });
      onAnalysis(activeScope, local);
      setAnalysisError(
        hindi
          ? "नेटवर्क समस्या है। सुरक्षित स्थानीय सुझाव दिखाया गया है।"
          : "Offline. Showing a cautious local suggestion."
      );
    } finally {
      if (reqSeqRef.current === reqId) {
        abortRef.current = null;
        setAnalyzing(false);
      }
    }
  };

  const confirmSaveReminder = () => {
    if (confirmingRef.current) return;
    if (!selectedDueIso) return;
    const due = new Date(selectedDueIso);
    if (Number.isNaN(due.getTime()) || due.getTime() <= Date.now()) {
      setCustomError(
        hindi ? "कृपया भविष्य का सही समय चुनें।" : "Please choose a valid future time."
      );
      return;
    }

    if (editingReminderId) {
      confirmingRef.current = true;
      onRescheduleReminder(editingReminderId, due.toISOString());
      setRemindOpen(false);
      setEditingReminderId(null);
      return;
    }

    const effectiveContactId = proposalMode
      ? draftContactId && draftContactId !== viewerId && draftContactId in members
        ? draftContactId
        : null
      : draftContactId && draftContactId !== viewerId && draftContactId in members
        ? draftContactId
        : source?.contactId ?? null;
    if (!effectiveContactId || effectiveContactId === viewerId) return;
    const effectiveMember = members[effectiveContactId];
    const effectiveContactName = hindi ? effectiveMember.hindiName : effectiveMember.name;
    confirmingRef.current = true;

    const matchingSource = !isSuppressed && source && source.contactId === effectiveContactId ? source : null;

    const reminder: CallReminder = {
      id:
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `rem-${Date.now()}`,
      familyId,
      ownerId: viewerId,
      contactId: effectiveContactId,
      contactName: effectiveContactName,
      sourceKind: matchingSource?.sourceKind ?? "note",
      sourceId: matchingSource?.sourceId ?? `manual-${effectiveContactId}`,
      sourceRevision: matchingSource?.sourceRevision ?? "manual",
      sourceTitle:
        matchingSource?.sourceTitle ??
        (hindi ? `${effectiveContactName} के लिए रिमाइंडर` : `Reminder for ${effectiveContactName}`),
      purpose:
        matchingSource && activeQuestion
          ? activeQuestion
          : hindi
            ? `${effectiveContactName} से बात करें`
            : `Call ${effectiveContactName}`,
      question: matchingSource ? activeQuestion : null,
      evidenceQuote: matchingSource && !isSuppressed ? activeEvidence : null,
      rawTimePhrase: matchingSource ? scopedAnalysis?.timePhrase ?? null : null,
      dueAtIso: due.toISOString(),
      timeZone: "Asia/Kolkata",
      state: "confirmed",
      origin:
        scopedAnalysis?.proposeReminder && scopedAnalysis.origin === "prism-105b"
          ? "prism-proposal"
          : "user-confirmed",
      createdAtIso: new Date().toISOString(),
      completedAtIso: null,
    };
    onConfirmReminder(reminder);
    setRemindOpen(false);
  };

  const showPromiseProposal = Boolean(
    scopedAnalysis?.proposeReminder && !isSuppressed && source && contactName
  );

  return (
    <div
      className={`apna-content apna-trans-tab ${showMiniPlayer ? "has-mini" : ""}`}
      style={{ gap: "16px" }}
    >
      <header className="apna-header">
        <BrandLogo variant="dark" height={28} />
        <span className="apna-sandbox-note">{familyName}</span>
      </header>

      <div style={{ display: "flex", flexWrap:"wrap",alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {onBack && (
            <button
              type="button"
              className="apna-btn-secondary"
              style={{ width: "auto", minHeight: "40px", padding: "0 12px", fontSize: "13px" }}
              onClick={onBack}
            >
              ← {ui.common.back}
            </button>
          )}
          <h1 className="apna-heading">{locale==="en-IN"?"Call ideas":labels[locale][0]}</h1>
        </div>
        <button
          type="button"
          className="apna-btn-secondary"
          style={{ width: "auto", minHeight: "40px", padding: "0 12px", fontSize: "13px" }}
          onClick={() => (onOpenSaathi ? onOpenSaathi() : setVoiceSheetOpen(true))}
        >
          <Mic size={15} />
          <span>{words.guide}</span>
        </button>
      </div>

      <div
        ref={conversationCardRef}
        tabIndex={-1}
        className="apna-empty-card call-story"
        style={{ justifyContent: "flex-start", gap: "14px" }}
      >
        {voiceNotice && (
          <p role="status" className="apna-muted" style={{ fontSize: "12.5px", margin: 0 }}>
            {voiceNotice}
          </p>
        )}
        <div className="call-pair">
          {contactMember && <FamilyAvatar member={contactMember} size={66} />}
          <Pihu scene={scene} size={61} level={isPlayingCallsAudio?0.35:0} prop="phone"
            mood={isSuppressed?"idle":analyzing||isGeneratingCallsAudio?"thinking":isPlayingCallsAudio?"listening":remindOpen?"knock":ideas.includes(activeQuestion??"") && activeQuestion!==ideas[0]?"happy":"curious"}/>
        </div>
        <p className="apna-kicker" style={{ marginTop: "2px", marginBottom: 0 }}>
          {locale==="en-IN"?defaultHeading:contactName??defaultHeading}
        </p>

        <h2 aria-live="polite" className="apna-empty-title" style={{ fontSize: "20px", lineHeight: 1.4 }}>
          {scopedAnalysis?.decision.suppressedForSensitivity
            ? hindi
              ? "इस संदेश को गोपनीय रखा गया है। चाहें तो साधारण हाल-चाल पूछें।"
              : "This update was kept quiet for privacy. You can still call just to say hello."
            : scopedAnalysis?.decision.nextStep === "skip"
              ? hindi
                ? "अभी किसी फॉलो-अप की ज़रूरत नहीं है।"
                : "No follow-up needed for this update."
              : activeQuestion ??
                (hindi
                  ? "बस हाल-चाल पूछने के लिए भी फ़ोन कर सकते हैं।"
                  : "Even a quick hello makes a good call.")}
        </h2>

        {ideas.length>1 && !focusedReminder && !isSuppressed && <div className="question-picker">
          <button id="call-idea" type="button" className="idea-trigger"
            aria-haspopup="dialog" aria-expanded={choosingIdea}
            disabled={analyzing} onClick={()=>setChoosingIdea(true)}>
            <span>{words.choose} · {contactName}</span><span aria-hidden="true">⌄</span>
          </button>
          <BottomSheet open={choosingIdea} title={words.choose + " · " + contactName}
            onClose={()=>setChoosingIdea(false)}>
            <div className="idea-list">
              {ideas.map((idea,i)=>(
                <button type="button" key={idea} aria-pressed={idea===activeQuestion}
                  disabled={analyzing} onClick={()=>{
                    if(idea !== activeQuestion){onCancelCallsAudio?.();onIdea?.(idea)}
                    setChoosingIdea(false);
                  }}>
                  <span aria-hidden="true">{idea===activeQuestion?<Check size={18}/>:i+1}</span>
                  {idea}
                </button>
              ))}
            </div>
          </BottomSheet>
        </div>}
        {activeEvidence && !isSuppressed && (
          <p className="apna-muted" style={{ fontSize: "12.5px", margin: 0, maxWidth: "310px" }}>
            {hindi ? "आधार: " : "Why this? "}“{activeEvidence}”
          </p>
        )}

        {showPromiseProposal && (
          <div
            className="apna-callout"
            style={{ width: "100%", textAlign: "left", display: "grid", gap: "8px" }}
          >
            <strong style={{ fontSize: "13.5px" }}>
              {hindi
                ? `${contactName} को फ़ोन करने का प्रस्ताव`
                : `Reminder proposal · Call ${contactName}`}
            </strong>
            <span style={{ fontSize: "13px" }}>
              {scopedAnalysis?.dueAtIso
                ? formatIstReminderLabel(scopedAnalysis.dueAtIso, locale)
                : hindi
                  ? "समय स्पष्ट नहीं है — पुष्टि से पहले समय चुनें।"
                  : "Time needs clarification — choose a time before confirming."}
            </span>
            <button
              type="button"
              className="apna-btn-primary"
              style={{ minHeight: "40px", fontSize: "13.5px" }}
              onClick={() =>
                openReminderSheet({
                  draftContactId: source?.contactId ?? null,
                  dueIso: scopedAnalysis?.dueAtIso ?? null,
                  fromProposal: true,
                })
              }
            >
              <Bell size={15} />
              <span>
                {hindi ? "समय देखें और पुष्टि करें" : "Review & confirm reminder"}
              </span>
            </button>
          </div>
        )}

        {source && (
          <button
            type="button"
            className="apna-text-link"
            style={{ fontSize: "12.5px", minHeight: "30px" }}
            onClick={onOpenSource}
          >
            {locale!=="en-IN" && locale!=="hi-IN" ? (source.sourceKind==="note"?ui.home.latestFromHome:reading[locale].memory)+(contactName?" · "+contactName:""):source.sourceTitle}
          </button>
        )}

        {handoff && (
          <button
            type="button"
            className="apna-text-link"
            style={{ fontSize: "12px", color: "var(--ink-muted)", minHeight: "26px" }}
            onClick={onClearHandoff}
          >
            {locale==="en-IN"?"Clear selected source":ui.common.back}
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
          <button data-testid="call-preview"
            type="button"
            className="apna-btn-primary"
            disabled={focusedReminder ? false : !contactMember || !contactName}
            onClick={() => {
              if (focusedReminder) {
                onOpenCallPreview(focusedReminder.contactName, focusedReminder.contactId);
              } else if (contactName && source) {
                onOpenCallPreview(contactName, source.contactId, isSuppressed ? undefined : activeQuestion ?? undefined);
              }
            }}
          >
            <Phone size={18} />
            {locale !== "en-IN" && !hindi ? <span>{reading[locale].preview} · {focusedReminder?.contactName ?? contactName}</span> : focusedReminder
              ? hindi
                ? `${focusedReminder.contactName} को फ़ोन करें (प्रीव्यू)`
                : `Call ${focusedReminder.contactName} (preview)`
              : hindi
                ? `${contactName ?? "परिवार"} को फ़ोन करें (प्रीव्यू)`
                : `Call ${contactName ?? "family"} (preview)`}
          </button>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
            <button
              type="button"
              className="apna-btn-secondary"
              disabled={!contactMember || isPrivateMode || isSuppressed}
              onClick={() => openReminderSheet()}
            >
              <Bell size={16} />
              <span>{reading[locale].remind}</span>
            </button>

            <button data-testid="listen-question"
              type="button"
              className="apna-btn-secondary"
              data-saathi-control="calls-play"
              aria-pressed={isPlayingCallsAudio}
              disabled={!playableText || isGeneratingCallsAudio}
              onClick={() => {
                if (isPlayingCallsAudio) {
                  onStopAudio();
                } else if (playableText && source) {
                  onPlaySourceText(
                    playableText,
                    source.sourceTitle,
                    `calls:${source.scopeKey}:${locale}:${playableText.slice(0, 24)}`
                  );
                }
              }}
            >
              {isPlayingCallsAudio ? <Square size={15} fill="currentColor" /> : <Play size={16} />}
              <span>
                {isPlayingCallsAudio
                  ? hindi
                    ? "रोकें"
                    : "Stop"
                  : isGeneratingCallsAudio
                    ? hindi
                      ? "तैयार हो रहा…"
                      : "Loading…"
                    : hindi
                      ? "सुनें"
                      : reading[locale].listen}
              </span>
            </button>
          </div>

          {!isPrivateMode && source && source.approvedText.trim() && (
            <div style={{ display: "grid", gap: "4px", justifyItems: "center" }}>
              <button
                type="button"
                className="apna-text-link"
                disabled={analyzing}
                style={{ justifySelf: "center", fontSize: "13px" }}
                onClick={() => void handleFindFollowUp()}
              >
                <Sparkles size={14} />
                <span>
                  {hindi ? "नया सवाल सुझाएँ" : locale==="en-IN"?"Suggest something to ask":getUiCatalog(locale).dadi.whatToAsk}
                </span>
              </button>
              <p className="apna-muted" style={{ fontSize: "13px", margin: 0, textAlign: "center" }}>
                {isSuppressed
                  ? hindi
                    ? "यह संदेश गोपनीय रखा गया है।"
                    : "This update is kept quiet for privacy."
                  : hindi
                    ? `समीक्षित टेक्स्ट Sarvam को भेजा जाएगा: “${source.approvedText.slice(0, 60)}${source.approvedText.length > 60 ? "…" : ""}”`
                    : `${words.sarvam} · “${source.approvedText.slice(0, 60)}${source.approvedText.length > 60 ? "…" : ""}”`}
              </p>
            </div>
          )}
        </div>
      </div>

      {active.length > 0 && (
        <section aria-label={hindi ? "तय की गई यादें" : "Your call reminders"} style={{ display: "grid", gap: "8px" }}>
          <h2 className="apna-section-title" style={{ fontSize: "17px", margin: 0 }}>
            {hindi ? "याद दिलाने के समय" : "Upcoming reminders"}
          </h2>
          {active.map((rem) => {
            const overdue = new Date(rem.dueAtIso).getTime() <= nowTick;
            const isFocused = focusedReminder?.id === rem.id;
            return (
              <div
                key={rem.id}
                className="apna-callout"
                data-reminder-id={rem.id}
                style={{
                  display: "grid",
                  gap: "8px",
                  outline: isFocused ? "2px solid var(--accent)" : undefined,
                }}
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
                    onClick={() => {
                      onClearFocusedReminder?.();
                      onCompleteReminder(rem.id);
                    }}
                  >
                    <Check size={14} />
                    <span>{hindi ? "बात हो गई" : "We spoke"}</span>
                  </button>
                  <button
                    type="button"
                    className="apna-btn-secondary"
                    style={{ width: "auto", minHeight: "36px", padding: "0 12px", fontSize: "13px" }}
                    onClick={() => openReminderSheet({ rescheduleReminder: rem })}
                  >
                    <CalendarClock size={14} />
                    <span>{hindi ? "समय बदलें" : "Reschedule"}</span>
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
        title={
          editingReminderId
            ? hindi
              ? "नया समय चुनें"
              : "Reschedule reminder"
            : proposalMode
              ? hindi
                ? "रिमाइंडर की पुष्टि करें"
                : "Review & confirm reminder"
              : hindi
                ? "कब याद दिलाएँ?"
                : "Set a call reminder"
        }
        onClose={() => {
          setRemindOpen(false);
          setEditingReminderId(null);
        }}
      >
        <p className="apna-muted" style={{ fontSize: "13.5px", margin: 0 }}>
          {hindi
            ? "इस डेमो में रिमाइंडर केवल रीफ़्रेश तक रहते हैं। कोई असली फ़ोन या नोटिफ़िकेशन नहीं भेजा जाता।"
            : "In this demo, reminders last until you refresh. Nothing is dialled or pushed automatically."}
        </p>

        {voiceControls}
        {voiceControls && proposalMode && !editingReminderId && (
          <p className="apna-muted" data-saathi-reminder="" role="status">
            {hindi
              ? "नाम और समय जाँचें। ‘रिमाइंडर की पुष्टि करो’ या ‘वापस जाओ’ बोलें।"
              : "Check the name and time. Say “Confirm reminder” or “Go back”."}
          </p>
        )}
        {proposalMode && !selectedDueIso && (
          <div className="apna-callout" style={{ fontSize: "13px" }}>
            {hindi
              ? "संदेश में पूरा समय स्पष्ट नहीं था। कृपया नीचे से तारीख और समय चुनें।"
              : "The message did not specify an unambiguous future time. Please pick a date & time below."}
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
          <button
            type="button"
            className="apna-btn-secondary"
            disabled={!isThisEveningAvailable}
            style={{ minHeight: "42px", fontSize: "13px" }}
            onClick={() => applyPreset(0, 19)}
          >
            {hindi ? "आज शाम 7 बजे" : "This evening · 7 pm"}
          </button>
          <button
            type="button"
            className="apna-btn-secondary"
            style={{ minHeight: "42px", fontSize: "13px" }}
            data-saathi-control="tomorrow" onClick={() => applyPreset(1, 19)}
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
              if (!v) {
                setSelectedDueIso("");
                setCustomError(null);
                return;
              }
              const parsed = parseCustomIstDateTime(v);
              if (!parsed) {
                setSelectedDueIso("");
                setCustomError(
                  hindi ? "कृपया मान्य तारीख और समय दर्ज करें।" : "Please enter a valid date and time."
                );
                return;
              }
              if (parsed.getTime() <= Date.now()) {
                setSelectedDueIso("");
                setCustomError(
                  hindi ? "कृपया भविष्य का समय चुनें।" : "Please choose a time in the future."
                );
                return;
              }
              setCustomError(null);
              setSelectedDueIso(parsed.toISOString());
            }}
          />
        </label>

        {customError && (
          <p role="alert" style={{ margin: 0, fontSize: "12.5px", color: "var(--record)" }}>
            {customError}
          </p>
        )}

        {(proposalMode || !draftContactId) && !editingReminderId && (
          <label style={{ display: "grid", gap: "6px", fontSize: "13px", fontWeight: 600 }}>
            {hindi ? "किसे फ़ोन करना है?" : "Who is this reminder for?"}
            <select
              className="apna-textarea"
              style={{ minHeight: "44px", resize: "none", fontSize: "13.5px" }}
              data-saathi-control="contact" value={draftContactId ?? ""}
              onChange={(e) => {
                const v = e.target.value as ActorId;
                setDraftContactId(v && v !== viewerId && v in members ? v : null);
              }}
            >
              <option value="">{hindi ? "सदस्य चुनें" : "Choose a family member"}</option>
              {Object.values(members)
                .filter((m) => m.id !== viewerId)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {hindi ? m.hindiName : m.name}
                  </option>
                ))}
            </select>
          </label>
        )}

        {selectedDueIso && (
          <div className="apna-callout" style={{ fontSize: "13.5px" }}>
            <strong>{hindi ? "चयनित समय: " : "Reminder for: "}</strong>
            {draftContactId && draftContactId in members
              ? `${hindi ? members[draftContactId].hindiName : members[draftContactId].name} · `
              : !proposalMode && contactName
                ? `${contactName} · `
                : ""}
            {formatIstReminderLabel(selectedDueIso, locale)}
          </div>
        )}

        <button
          type="button"
          className="apna-btn-primary"
          disabled={
            !selectedDueIso ||
            new Date(selectedDueIso).getTime() <= Date.now() ||
            (proposalMode && !draftContactId)
          }
          data-saathi-control="confirm" onClick={confirmSaveReminder}
        >
          <Check size={17} />
          <span>{hindi ? "रिमाइंडर सहेजें" : "Confirm reminder"}</span>
        </button>
      </BottomSheet>

      <VoiceGuideSheet
        key={familyId}
        isSharmaDadi={!isPrivateMode && familyId === "sharma-sandbox" && viewerId === "dadi"}
        open={voiceSheetOpen}
        screen="calls"
        onVoiceHint={setVoiceNotice}
        locale={resolveSaathiLocale(locale, !isPrivateMode && familyId === "sharma-sandbox" && viewerId === "dadi")}
        viewerId={viewerId}
        members={members}
        allowedMemberIds={allowedMemberIds}
        memberAliases={memberAliases}
        isPrivateMode={isPrivateMode}
        canPlayCurrentPrompt={Boolean(playableText)}
        isGeneratingCallsAudio={isGeneratingCallsAudio}
        onClose={() => setVoiceSheetOpen(false)}
        onBeforeStartVoice={() => onCancelCallsAudio?.()}
        onPlayCurrentPrompt={() => {
          if (playableText && source && !isGeneratingCallsAudio) {
            onPlaySourceText(
              playableText,
              source.sourceTitle,
              `calls:${source.scopeKey}:${locale}:${playableText.slice(0, 24)}`
            );
          }
        }}
        onOpenYaadein={onOpenYaadein}
        onExecuteProposal={(proposal: VoiceActionProposal) => {
          setVoiceNotice(null);
          if (proposal.kind === "OPEN_MEMORIES") {
            onOpenYaadein();
          } else if (proposal.kind === "GO_HOME") {
            onGoHome?.();
          } else if (proposal.kind === "GO_BACK") {
            onBack?.();
          } else if (proposal.kind === "OPEN_CONVERSATION") {
            // Defer focus past BottomSheet cleanup so prevActive restore does not override it.
            window.setTimeout(() => {
              const el = conversationCardRef.current;
              if (el) {
                el.scrollIntoView({ behavior: "smooth", block: "center" });
                el.focus();
              }
            }, 0);
          } else if (proposal.kind === "PLAY_UPDATE" && proposal.contactId) {
            const ok = onPlayAuthorUpdate ? onPlayAuthorUpdate(proposal.contactId) : false;
            if (!ok) {
              const target = members[proposal.contactId];
              const name = target ? (hindi ? target.hindiName : target.name) : "";
              setVoiceNotice(
                hindi
                  ? `${name} की कोई उपलब्ध ख़बर अभी नहीं मिली।`
                  : `No eligible update from ${name} is available right now.`
              );
            }
          } else if (proposal.kind === "DRAFT_REMINDER") {
            openReminderSheet({
              draftContactId: proposal.contactId ?? null,
              dueIso: proposal.dueAtIso ?? null,
              fromProposal: true,
            });
          }
        }}
      />
    </div>
  );
}
