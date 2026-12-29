"use client";

import { useUnsentNoteGuard } from "./useUnsentNoteGuard";
import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Pause, Play, RefreshCw, Send, Sparkles, Users } from "lucide-react";
import type { ActorId, FamilyMember } from "@/lib/contracts";
import { SHARMA_MEMBERS, formatClock } from "@/lib/sample-data";
import { FamilyAvatar } from "@/components/FamilyAvatar";
import { ProcessingWave } from "@/components/MotionPrimitives";
import { WaveformBars } from "@/components/WaveformBars";
import { hasUncertainty, reviewableEnding } from "@/lib/transcript-review";
import { refineClipWithDictate } from "@/lib/transcription";
import { recipientAfterRefinement, refinementDiff } from "@/lib/refinement";
import { suggestedRecipient } from "@/lib/selection";
import type { DraftCapture } from "./RecordView";

export interface PrivateRecipientOption {
  userId: string;
  displayName: string;
  relationship: string;
}

interface ReviewViewProps {
  member: FamilyMember;
  draft: DraftCapture;
  replyTo?: ActorId;
  retrying: boolean;
  /** Active demo household members and allowed slot IDs (prevents placeholder slot leaks). */
  members?: Record<ActorId, FamilyMember>;
  allowedMemberIds?: readonly ActorId[];
  /** Present ONLY in authenticated private family mode. */
  privateRecipients?: PrivateRecipientOption[];
  replyRecipientUserId?: string;
  isSending?: boolean;
  onSharePrivate?: (editedTranscript: string, recipientUserId: string) => void;
  onBack: () => void;
  onRecordAgain: () => void;
  onRetryTranscribe: () => void;
  onShare: (editedTranscript: string, recipient: ActorId, saveToYaadein?: boolean) => void;
}

export function ReviewView({
  member,
  draft,
  replyTo,
  retrying,
  members = SHARMA_MEMBERS,
  allowedMemberIds,
  privateRecipients,
  replyRecipientUserId,
  isSending = false,
  onSharePrivate,
  onBack,
  onRecordAgain,
  onRetryTranscribe,
  onShare,
}: ReviewViewProps) {
  const isPrivateMode = Boolean(privateRecipients);
  const demoMemberList = (allowedMemberIds ?? (Object.keys(members) as ActorId[]))
    .map((id) => members[id])
    .filter((m): m is FamilyMember => Boolean(m));
  const isAllowedDemoId = (id: ActorId | null | undefined): id is ActorId =>
    Boolean(id && id !== member.id && (!allowedMemberIds || allowedMemberIds.includes(id)) && members[id]);
  const hindi = member.locale === "hi-IN";
  const [edited, setEdited] = useState<string | null>(null);
  const text = edited ?? draft.transcript;
  const [choice, setChoice] = useState<ActorId | null | undefined>();
  const [privateChoice, setPrivateChoice] = useState<string>("");
  // undefined allows the initial suggestion. null explicitly requires a choice.
  const rawRecipient = isPrivateMode
    ? undefined
    : (replyTo ?? (choice === undefined ? suggestedRecipient(text, member.id, members, allowedMemberIds) : choice));
  const recipient = isAllowedDemoId(rawRecipient) ? rawRecipient : undefined;
  const selectedPrivateRecipient = isPrivateMode
    ? privateRecipients?.find(
        (m) => m.userId === (replyRecipientUserId ?? privateChoice)
      ) ?? null
    : null;
  const locked = retrying || isSending;
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const dictateAbortRef = useRef<AbortController | null>(null);
  const [trimmed, setTrimmed] = useState(false);
  const [playFailed, setPlayFailed] = useState(false);
  const [refining, setRefining] = useState(false);
  const [refinedText, setRefinedText] = useState<string | null>(null);
  const [refineError, setRefineError] = useState<string | null>(null);
  const [comparing, setComparing] = useState(false);
  const [beforeRefine, setBeforeRefine] = useState<{
    text: string;
    choice: ActorId | null | undefined;
    trimmed: boolean;
  } | null>(null);
  const diff = comparing && refinedText ? refinementDiff(text, refinedText) : null;

  useUnsentNoteGuard(true);

  useEffect(() => {
    const audioEl = audioRef.current;
    return () => {
      if (audioEl) {
        audioEl.pause();
      }
      dictateAbortRef.current?.abort();
    };
  }, []);

  const handleRefineTranscript = async () => {
    if (!draft.blob || dictateAbortRef.current || locked) return;
    // Reuse cached refined text without repeating the API call.
    if (refinedText) {
      setComparing(true);
      return;
    }
    const controller = new AbortController();
    dictateAbortRef.current = controller;
    setRefining(true);
    setRefineError(null);
    const names = demoMemberList.flatMap((m) => [m.name, m.hindiName]);
    const result = await refineClipWithDictate(
      draft.blob,
      draft.languageCode,
      controller.signal,
      names
    );
    if (controller.signal.aborted) return;
    dictateAbortRef.current = null;
    setRefining(false);
    if (result.error || !result.text) {
      setRefineError(
        result.error ??
          (hindi ? "पाठ साफ़ नहीं हो पाया। फिर कोशिश करें।" : "Couldn’t refine the transcript. Try again.")
      );
      return;
    }
    setRefinedText(result.text);
    setComparing(true);
  };

  const isEdited =
    Boolean(draft.originalTranscript) &&
    text.trim() !== draft.originalTranscript.trim();
  const suggestion = draft.source === "live-mic" && draft.audioUrl
    ? reviewableEnding(draft.originalTranscript)
    : null;
  const canTrim = suggestion && text === draft.originalTranscript;

  const togglePlayOriginal = () => {
    const audio = audioRef.current;
    if (!audio) return;
    setPlayFailed(false);
    if (audio.paused) {
      void audio.play().catch((error) => {
        if (error?.name !== "AbortError") setPlayFailed(true);
      });
    } else {
      audio.pause();
    }
  };

  return (
    <div className="apna-content no-nav apna-trans-forward" style={{ gap: "var(--space-4)" }}>
      <header className="apna-subpage-header">
        <button
          type="button"
          className="apna-icon-btn"
          aria-label={hindi ? "वापस जाएँ" : "Back to recorder"}
          disabled={locked}
          onClick={onBack}
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="apna-subpage-title">{hindi ? "अपना जवाब जाँचें" : "Check your update"}</h1>
        <span aria-hidden="true" />
      </header>

      <h2 className="apna-heading">{hindi ? "जवाब भेजें?" : "Ready to share?"}</h2>

      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <FamilyAvatar member={member} size={50} />
        <div>
          <p className="apna-person-name" style={{ fontSize: "16px" }}>
            {hindi ? member.hindiName : member.name}
          </p>
          <p className="apna-muted" style={{ fontSize: "13px" }}>
            {draft.source === "live-mic"
              ? (hindi ? "मूल रिकॉर्डिंग" : "Original recording")
              : draft.source === "sample"
                ? (hindi ? "उदाहरण" : "Labelled sample note")
                : (hindi ? "लिखा हुआ जवाब" : "Typed note")}
            {draft.audioUrl && ` · ${formatClock(draft.durationSec)}`}
          </p>
        </div>
      </div>

      {draft.audioUrl ? (
        <div className="apna-clip-card">
          <audio
            ref={audioRef}
            src={draft.audioUrl}
            preload="metadata"
            onPlaying={() => { setPlayFailed(false); setIsPlaying(true); }}
            onPause={() => setIsPlaying(false)}
            onError={() => { setIsPlaying(false); setPlayFailed(true); }}
            onEnded={() => setIsPlaying(false)}
          />
          <button
            type="button"
            className="apna-play-circle"
            style={{ width: "44px", height: "44px" }}
            aria-label={hindi ? (isPlaying ? "रोकें" : "अपनी आवाज़ सुनें") : isPlaying ? "Pause original clip" : "Play original clip"}
            onClick={togglePlayOriginal}
          >
            {isPlaying ? <Pause size={18} /> : <Play size={18} fill="currentColor" />}
          </button>
          <div style={{ flex: 1 }}>
            <p style={{ margin: 0, fontWeight: 600, fontSize: "14px" }}>
              {hindi ? "अपनी आवाज़ सुनें" : "Play your original clip"}
            </p>
            <p className="apna-muted" style={{ fontSize: "12px" }}>
              {formatClock(draft.durationSec)} · {hindi ? "सिर्फ़ इस टैब में" : "Stored in this browser tab only"}
            </p>
          </div>
        </div>
      ) : (
        <WaveformBars active={false} />
      )}

      {playFailed && (
        <div role="alert" className="apna-error-callout">
          {hindi ? "आवाज़ नहीं चली। दोबारा चलाएँ या फिर से रिकॉर्ड करें।" : "Couldn’t play the clip. Tap play again or record a new note."}
        </div>
      )}

      {draft.transcribeError && (
        <div className="apna-error-callout" role="alert">
          <p style={{ margin: "0 0 8px" }}>{draft.transcribeError}</p>
          {draft.blob && (
            <button
              type="button"
              className="apna-btn-secondary"
              style={{ minHeight: "40px", fontSize: "14px" }}
              disabled={refining || locked}
              onClick={() => { if (!text.trim()) setEdited(null); onRetryTranscribe(); }}
            >
              <RefreshCw size={15} />
              {hindi ? "फिर से कोशिश करें" : "Retry transcription"}
            </button>
          )}
        </div>
      )}

      <div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            marginBottom: "6px",
          }}
        >
          <label
            htmlFor="review-transcript"
            style={{ fontSize: "14px", fontWeight: 600 }}
          >
            {hindi ? "आपका जवाब" : "Transcript"}
          </label>
          {isEdited && (
            <span style={{ fontSize: "12px", color: "var(--record)", fontWeight: 600 }}>
              {hindi ? "बदला हुआ पाठ" : "Edited from original speech"}
            </span>
          )}
        </div>
        <textarea
          id="review-transcript"
          className="apna-textarea"
          value={text}
          placeholder={hindi ? "भेजने से पहले पढ़ें या बदलें…" : "Check or edit your words before sharing…"}
          maxLength={2000}
          rows={3}
          style={{ minHeight: 96 }}
          onChange={(e) => {
            setTrimmed(false);
            setBeforeRefine(null);
            setEdited(e.target.value);
          }}
        />
      </div>

      {draft.blob && draft.source === "live-mic" && (
        <div style={{ display: "grid", gap: "10px" }}>
          {!comparing && !beforeRefine && !refineError && (
            <button
              type="button"
              className="apna-btn-secondary"
              disabled={locked || refining}
              onClick={() => void handleRefineTranscript()}
            >
              <Sparkles size={16} />
              {refining
                ? hindi
                  ? "पाठ साफ़ हो रहा है…"
                  : "Refining transcript…"
                : hindi
                  ? "पाठ साफ़ करें"
                  : "Refine transcript"}
            </button>
          )}

          {refineError && (
            <div className="apna-error-callout" role="alert">
              <p style={{ margin: "0 0 8px" }}>{refineError}</p>
              <button
                type="button"
                className="apna-text-link"
                disabled={locked || refining}
                onClick={() => void handleRefineTranscript()}
              >
                {hindi ? "फिर से कोशिश करें" : "Retry refinement"}
              </button>
            </div>
          )}

          {diff && refinedText && (
            <div className="apna-callout" style={{ display: "grid", gap: 8, overflowWrap: "anywhere" }}>
              {diff.removed || diff.added ? (
                <>
                  <strong>{hindi ? "सुझाए गए बदलाव" : "Suggested changes"}</strong>
                  <div aria-hidden="true">
                    {diff.prefix}{" "}
                    {diff.removed && <del style={{ color: "var(--record)" }}>{diff.removed}</del>}{" "}
                    {diff.added && <ins style={{ color: "var(--primary)", fontWeight: 700 }}>{diff.added}</ins>}{" "}
                    {diff.suffix}
                  </div>
                  <span className="apna-sr-only">{hindi ? "सुधरा हुआ पाठ" : "Refined text"} {refinedText}</span>
                </>
              ) : (
                <span role="status">{hindi ? "कोई बदलाव नहीं।" : "No changes suggested."}</span>
              )}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {(diff.removed || diff.added) && (
                  <button
                    type="button"
                    className="apna-btn-primary"
                    disabled={locked}
                    style={{ minHeight: 44, fontSize: 14, width: "auto", padding: "0 12px" }}
                    onClick={() => {
                      setBeforeRefine({ text, choice, trimmed });
                      if (!replyTo) setChoice(recipientAfterRefinement(recipient ?? undefined, refinedText, member.id));
                      setEdited(refinedText);
                      setTrimmed(false);
                      setComparing(false);
                    }}
                  >
                    {hindi ? "यह पाठ अपनाएँ" : "Use refined text"}
                  </button>
                )}
                <button
                  type="button"
                  className="apna-text-link"
                  onClick={() => setComparing(false)}
                >
                  {hindi ? "मूल पाठ रखें" : "Keep original"}
                </button>
              </div>
            </div>
          )}

          {beforeRefine && (
            <div className="apna-callout" style={{ display: "flex", alignItems: "center", gap: 8 }} role="status">
              <span>{hindi ? "मूल आवाज़ सुरक्षित है।" : "Original audio unchanged."}</span>
              <button
                type="button"
                className="apna-text-link"
                disabled={locked}
                onClick={() => {
                  setEdited(beforeRefine.text);
                  setChoice(beforeRefine.choice);
                  setTrimmed(beforeRefine.trimmed);
                  setBeforeRefine(null);
                }}
              >
                {hindi ? "मूल पाठ वापस लाएँ" : "Restore original"}
              </button>
            </div>
          )}
        </div>
      )}

      {!comparing && !beforeRefine && suggestion && (canTrim || trimmed) ? (
        <div className="apna-callout">
          <div role="status">
            {trimmed
              ? (hindi ? "आखिरी वाक्य हटा दिया। मूल रिकॉर्डिंग सुरक्षित है।" : "Last sentence removed. Your recording is unchanged.")
              : (hindi ? "रिकॉर्डिंग के अंत में ये शब्द हैं?" : "Did the recording end with these words?")}
            {!trimmed && <strong> “{suggestion.ending}”</strong>}
          </div>
          <button
            type="button"
            className="apna-btn-danger-link"
            disabled={locked}
            onClick={() => {
              setEdited(trimmed ? null : suggestion.before);
              setTrimmed(!trimmed);
            }}
          >
            {trimmed
              ? (hindi ? "वापस लाएँ" : "Undo removal")
              : (hindi ? "आखिरी वाक्य हटाएँ" : "Remove last sentence")}
          </button>
        </div>
      ) : hasUncertainty(text) && (
        <div className="apna-callout">
          {hindi ? "कृपया जाँच लें कि क्या अभी तय नहीं हुआ है।" : "Check which details are still uncertain before sharing."}
        </div>
      )}

      {isPrivateMode ? (
        !replyRecipientUserId && (
          <label className="apna-muted">
            {hindi ? "किसे भेजें?" : "Who is this for?"}
            <select
              className="apna-textarea"
              style={{ minHeight: 46, marginTop: 6 }}
              disabled={locked}
              value={privateChoice}
              onChange={(e) => setPrivateChoice(e.target.value)}
            >
              <option disabled value="">
                {hindi ? "सदस्य चुनें" : "Choose a family member"}
              </option>
              {(privateRecipients ?? []).map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName} ({m.relationship})
                </option>
              ))}
            </select>
          </label>
        )
      ) : (
        !replyTo && (
          <label className="apna-muted">
            {hindi ? "किसे भेजें?" : "Who is this for?"}
            {choice === null && (
              <span role="alert" style={{ display: "block", color: "var(--record)" }}>
                {hindi ? "भेजने से पहले सदस्य चुनें।" : "Please choose who should receive this update."}
              </span>
            )}
            <select className="apna-textarea" style={{ minHeight: 46, marginTop: 6 }}
              disabled={locked} value={recipient ?? ""}
              onChange={e => {
                const selected = e.target.value as ActorId;
                setChoice(selected);
                // Undo only the text, never a later manual recipient choice.
                if (beforeRefine) setBeforeRefine({ ...beforeRefine, choice: selected });
              }}>
              <option disabled value="">{hindi ? "सदस्य चुनें" : "Choose a family member"}</option>
              {demoMemberList.filter(m => m.id !== member.id).map(m =>
                <option key={m.id} value={m.id}>{hindi ? m.hindiName : m.name}</option>
              )}
            </select>
          </label>
        )
      )}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          color: "var(--ink-muted)",
          fontSize: "14px",
        }}
      >
        <Users size={18} />
        <span>
          {isPrivateMode
            ? hindi
              ? `निजी परिवार · केवल ${selectedPrivateRecipient?.displayName ?? "चुने हुए सदस्य"} के लिए सुरक्षित${draft.audioUrl ? " · असली रिकॉर्डिंग शामिल" : ""}`
              : `Private family · Saved for ${selectedPrivateRecipient?.displayName ?? "your recipient"} only${draft.audioUrl ? " · Includes original recording" : ""}`
            : (
              <>
                {hindi
                  ? `डेमो · ${recipient ? members[recipient].hindiName : "परिवार"} के लिए · सिर्फ़ इस टैब में। रीलोड पर मिटेगा।`
                  : `Demo · ${recipient ? "For " + members[recipient].name : "This tab only"} · Cleared on reload`}
                {draft.audioUrl && (hindi ? " मूल आवाज़ भी सुनाई देगी।" : " · Includes original audio")}
              </>
            )}
        </span>
      </div>

      {retrying && !isSending && (
        <div style={{ display: "flex", justifyContent: "center" }}>
          <ProcessingWave label={hindi ? "कृपया रुकें…" : "Listening again…"} />
        </div>
      )}

      <button
        type="button"
        className="apna-btn-primary"
        aria-busy={isSending}
        disabled={
          locked ||
          !text.trim() ||
          text.trim().length > 2000 ||
          (isPrivateMode ? !selectedPrivateRecipient : !recipient)
        }
        onClick={() => {
          if (isPrivateMode) {
            if (selectedPrivateRecipient && onSharePrivate) {
              onSharePrivate(text.trim(), selectedPrivateRecipient.userId);
            }
          } else if (recipient) {
            onShare(text.trim(), recipient, false);
          }
        }}
      >
        <Send size={18} />
        {isSending
          ? hindi
            ? "भेजा जा रहा है…"
            : "Sending…"
          : hindi
            ? "सिर्फ़ जवाब भेजें"
            : isPrivateMode
              ? "Send update"
              : "Send only"}
      </button>

      {!isPrivateMode && replyTo && recipient && (
        <button
          type="button"
          className="apna-btn-secondary"
          disabled={locked || !text.trim() || text.trim().length > 2000}
          onClick={() => onShare(text.trim(), recipient, true)}
        >
          <Send size={16} />
          {hindi ? "भेजें और यादों में सहेजें" : "Send & save to Yaadein"}
        </button>
      )}

      <div style={{ textAlign: "center" }}>
        <button
          type="button"
          className="apna-btn-danger-link"
          disabled={locked}
          onClick={onRecordAgain}
        >
          {hindi ? "फिर से रिकॉर्ड करें" : "Record again"}
        </button>
      </div>
    </div>
  );
}
