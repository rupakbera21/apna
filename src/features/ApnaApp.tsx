"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  BookHeart,
  ChevronRight,
  Mic,
  Phone,
  Play,
  RotateCcw,
  X,
} from "lucide-react";
import type {
  ActorId,
  FamilyNote,
  StoredEdition,
} from "@/lib/contracts";
import { base64ToBlobUrl, extensionForMimeType } from "@/lib/audio";
import {
  SANDBOX_FAMILY_ID,
  SANDBOX_FAMILY_NAME,
  SHARMA_MEMBERS,
  createInitialSampleEdition,
  createInitialSampleNotes,
  formatDisplayDate,
  formatRelativeNoteTime,
} from "@/lib/sample-data";
import { BrandLogo } from "@/components/BrandLogo";
import { FamilyAvatar } from "@/components/FamilyAvatar";
import { TransistorHero } from "@/components/TransistorHero";
import { BottomNav, type NavTab } from "@/components/BottomNav";
import { SplashScreen } from "@/components/SplashScreen";
import { ToastNotice } from "@/components/MotionPrimitives";
import { RecordView, type DraftCapture } from "./RecordView";
import { ReviewView } from "./ReviewView";
import { RadioView } from "./RadioView";

type ActiveScreen =
  | "ghar"
  | "record"
  | "review"
  | "radio"
  | "yaadein"
  | "calls"
  | "family"
  | "dadi-home";

type TransitionMode = "stagger" | "forward" | "back" | "tab";

export function ApnaApp() {
  const [showSplash, setShowSplash] = useState(false);
  const [screen, setScreen] = useState<ActiveScreen>("ghar");
  const [transitionMode, setTransitionMode] =
    useState<TransitionMode>("stagger");
  const hasPlayedHomeEntranceRef = useRef(false);

  const [activeActor, setActiveActor] = useState<ActorId>("rohan");
  const [notes, setNotes] = useState<FamilyNote[]>(() =>
    createInitialSampleNotes()
  );
  const [edition, setEdition] = useState<StoredEdition>(() =>
    createInitialSampleEdition()
  );
  const [draft, setDraft] = useState<DraftCapture | null>(null);
  const [latestOriginalUrl, setLatestOriginalUrl] = useState<string | null>(
    null
  );
  const [narrationAudioUrl, setNarrationAudioUrl] = useState<string | null>(
    null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [narrationError, setNarrationError] = useState<string | null>(null);
  const [sarvamConfigured, setSarvamConfigured] = useState<boolean | null>(
    null
  );
  const [callPreviewMsg, setCallPreviewMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const currentMember = SHARMA_MEMBERS[activeActor];

  // Show the signature splash once per browser tab session
  useEffect(() => {
    try {
      const seen = window.sessionStorage.getItem("apna-splash-seen");
      if (!seen) {
        setShowSplash(true);
      }
    } catch {
      // Ignore storage restriction
    }
  }, []);

  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json())
      .then((data: { sarvamConfigured?: boolean }) => {
        setSarvamConfigured(Boolean(data.sarvamConfigured));
      })
      .catch(() => setSarvamConfigured(false));
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const dismissSplash = () => {
    setShowSplash(false);
    try {
      window.sessionStorage.setItem("apna-splash-seen", "1");
    } catch {
      // Ignore storage restriction
    }
  };

  const navigateTo = (next: ActiveScreen, mode: TransitionMode) => {
    if (next === "ghar") {
      hasPlayedHomeEntranceRef.current = true;
    }
    setTransitionMode(mode);
    setScreen(next);
  };

  const requestNarration = async (
    text: string,
    languageCode: "en-IN" | "hi-IN"
  ) => {
    setIsGeneratingAudio(true);
    setNarrationError(null);
    try {
      const res = await fetch("/api/narrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, languageCode }),
      });
      const payload = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };
      if (!res.ok || !payload.audioBase64) {
        setNarrationError(
          payload.error ??
            "Spoken voice is unavailable right now. You can read the bulletin text below."
        );
        return;
      }
      const nextUrl = base64ToBlobUrl(
        payload.audioBase64,
        payload.mimeType ?? "audio/wav"
      );
      setNarrationAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
    } catch {
      setNarrationError(
        "Could not reach narration service. Your bulletin text is still ready."
      );
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  const handleRetryTranscribe = async () => {
    if (!draft?.blob) return;
    setDraft((prev) => (prev ? { ...prev, transcribeError: undefined } : prev));
    try {
      const formData = new FormData();
      const ext = extensionForMimeType(draft.mimeType);
      formData.append("file", draft.blob, `note.${ext}`);
      formData.append("language_code", draft.languageCode);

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
        setDraft((prev) =>
          prev
            ? {
                ...prev,
                transcribeError:
                  payload.error ??
                  "Transcription still unavailable. You can type your words below.",
              }
            : prev
        );
        return;
      }
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              transcript: payload.transcript ?? "",
              originalTranscript: payload.transcript ?? "",
              isLiveTranscript: Boolean(payload.isLive),
              sttModelId: payload.modelId,
              transcribeError: undefined,
            }
          : prev
      );
    } catch {
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              transcribeError: "Network error while retrying transcription.",
            }
          : prev
      );
    }
  };

  const handleShareNote = async (editedTranscript: string) => {
    if (!draft || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);

    const newNoteId = `note-${Date.now()}`;
    const newNote: FamilyNote = {
      id: newNoteId,
      familyId: SANDBOX_FAMILY_ID,
      authorId: activeActor,
      authorName: currentMember.name,
      locale: draft.languageCode,
      transcript: editedTranscript,
      originalTranscript: draft.originalTranscript || editedTranscript,
      edited:
        Boolean(draft.originalTranscript) &&
        editedTranscript !== draft.originalTranscript,
      durationSec: draft.durationSec,
      createdAt: new Date().toISOString(),
      isSample: draft.source === "sample",
      source: draft.source,
      summaryLine:
        editedTranscript.length > 56
          ? `${editedTranscript.slice(0, 56).trim()}…`
          : editedTranscript,
      clientRequestId: `req-${Date.now()}`,
    };

    const updatedNotes = [newNote, ...notes].slice(0, 12);
    setNotes(updatedNotes);
    if (draft.audioUrl) {
      setLatestOriginalUrl(draft.audioUrl);
    }
    setNarrationAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });

    const contextNotes = updatedNotes.slice(0, 3).map((n) => ({
      id: n.id,
      authorName: n.authorName,
      locale: n.locale,
      transcript: n.transcript,
      createdAt: n.createdAt,
    }));

    try {
      const res = await fetch("/api/edition", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          familyId: SANDBOX_FAMILY_ID,
          targetLanguage: currentMember.locale,
          notes: contextNotes,
        }),
      });
      const payload = (await res.json()) as StoredEdition & { error?: string };

      if (res.ok && payload.spokenScript) {
        setEdition({
          ...payload,
          isLiveModel: true,
          isLiveAudio: false,
        });
        setNarrationError(null);
      } else {
        setEdition({
          id: `edition-local-${Date.now()}`,
          familyId: SANDBOX_FAMILY_ID,
          headline: newNote.summaryLine ?? "New family update",
          spokenScript: editedTranscript,
          speaker: currentMember.name,
          certainty: /\b(might|maybe|not confirmed|pending)\b/i.test(
            editedTranscript
          )
            ? "tentative"
            : "confirmed",
          certaintyNote:
            payload.error ??
            "Showing your reviewed note directly while live radio edition is offline.",
          sourceIds: [newNote.id],
          languageCode: currentMember.locale,
          sourceRevisions: [newNote.id],
          createdAt: new Date().toISOString(),
          isLiveModel: false,
          isLiveAudio: false,
        });
        setNarrationError(payload.error ?? null);
      }
      setToastMsg("Shared to Family Radio");
      navigateTo("radio", "forward");
    } catch {
      setSubmitError(
        "Could not generate the radio edition. Your note is saved in this tab—retry or open it directly."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSwitchLanguage = async (targetLanguage: "en-IN" | "hi-IN") => {
    setNarrationAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setNarrationError(null);
    try {
      const contextNotes = notes.slice(0, 3).map((n) => ({
        id: n.id,
        authorName: n.authorName,
        locale: n.locale,
        transcript: n.transcript,
        createdAt: n.createdAt,
      }));
      const res = await fetch("/api/edition", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          familyId: SANDBOX_FAMILY_ID,
          targetLanguage,
          notes: contextNotes,
        }),
      });
      const payload = (await res.json()) as StoredEdition & { error?: string };
      if (res.ok && payload.spokenScript) {
        setEdition({ ...payload, isLiveModel: true, isLiveAudio: false });
      } else {
        setEdition((prev) => ({
          ...prev,
          languageCode: targetLanguage,
        }));
        setNarrationError(
          payload.error ?? "Spoken translation is temporarily unavailable."
        );
      }
    } catch {
      setNarrationError("Network error switching edition language.");
    }
  };

  const handleNav = (tab: NavTab) => {
    setCallPreviewMsg(null);
    if (tab === "ghar") {
      navigateTo(activeActor === "dadi" ? "dadi-home" : "ghar", "tab");
    }
    if (tab === "yaadein") navigateTo("yaadein", "tab");
    if (tab === "calls") navigateTo("calls", "tab");
    if (tab === "family") navigateTo("family", "tab");
  };

  const getTransitionClass = (fallback: string) => {
    if (transitionMode === "back") return "apna-trans-back";
    if (transitionMode === "forward") return "apna-trans-forward";
    if (transitionMode === "tab") return "apna-trans-tab";
    return fallback;
  };

  const renderGhar = () => {
    const firstNote = notes[0];
    const recentNotes = notes.slice(1, 3);
    const activeDurationLabel = firstNote
      ? `0:${String(firstNote.durationSec).padStart(2, "0")}`
      : "0:12";

    const homeAnimClass = hasPlayedHomeEntranceRef.current
      ? getTransitionClass("apna-trans-tab")
      : "apna-stagger-in";

    return (
      <div className={`apna-content ${homeAnimClass}`}>
        <header className="apna-header">
          <button
            type="button"
            className="apna-header-brand"
            aria-label="APNA home"
            onClick={() => navigateTo("ghar", "tab")}
          >
            <BrandLogo variant="dark" height={30} />
          </button>

          <button
            type="button"
            className="apna-header-right"
            aria-label="Open family settings"
            onClick={() => navigateTo("family", "tab")}
          >
            <span className="apna-family-label">{SANDBOX_FAMILY_NAME}</span>
            <FamilyAvatar member={currentMember} size={40} />
          </button>
        </header>

        <section className="apna-greeting-block">
          <p className="apna-kicker">{formatDisplayDate()}</p>
          <h1 className="apna-heading">Namaste, {currentMember.name}</h1>
        </section>

        <section className="apna-hero-card" aria-label="Family Radio">
          <div className="apna-hero-copy">
            <p className="apna-hero-kicker">Family Radio</p>
            <h2 className="apna-hero-title">
              Ghar ki
              <br />
              khabar
            </h2>
          </div>

          <button
            type="button"
            className="apna-listen-btn"
            onClick={() => navigateTo("radio", "forward")}
          >
            <Play size={16} fill="currentColor" />
            <span>Listen · {activeDurationLabel}</span>
          </button>

          <TransistorHero className="apna-hero-art" />
        </section>

        <section>
          <div className="apna-section-head">
            <h2 className="apna-section-title">Adhuri baat</h2>
            <button
              type="button"
              className="apna-text-link"
              onClick={() => navigateTo("calls", "tab")}
            >
              See all
            </button>
          </div>

          <div className="apna-row-list">
            <button
              type="button"
              className="apna-person-row"
              onClick={() => navigateTo("calls", "forward")}
            >
              <FamilyAvatar member={SHARMA_MEMBERS.dadi} size={50} />
              <div className="apna-person-body">
                <p className="apna-person-name">Dadi</p>
                <p className="apna-person-text">
                  {edition.suggestedQuestion ??
                    "When does the masala go in the mango pickle?"}
                </p>
              </div>
              <ChevronRight size={18} className="apna-chevron" />
            </button>
          </div>
        </section>

        <section>
          <div className="apna-section-head">
            <h2 className="apna-section-title">Ghar se</h2>
          </div>

          <div className="apna-row-list">
            {(recentNotes.length > 0 ? recentNotes : notes.slice(0, 2)).map(
              (note) => {
                const author =
                  SHARMA_MEMBERS[note.authorId] ?? SHARMA_MEMBERS.rohan;
                return (
                  <button
                    key={note.id}
                    type="button"
                    className="apna-person-row"
                    onClick={() => navigateTo("radio", "forward")}
                  >
                    <FamilyAvatar member={author} size={50} />
                    <div className="apna-person-body">
                      <div className="apna-person-head">
                        <p className="apna-person-name">{note.authorName}</p>
                        <span className="apna-person-time">
                          {formatRelativeNoteTime(note.createdAt)}
                        </span>
                      </div>
                      <p className="apna-person-text">
                        {note.summaryLine ?? note.transcript}
                      </p>
                    </div>
                    <ChevronRight size={18} className="apna-chevron" />
                  </button>
                );
              }
            )}
          </div>
        </section>

        {sarvamConfigured === false && (
          <div className="apna-callout" style={{ fontSize: "13px" }}>
            Sample sandbox mode. Live voice generation turns on automatically
            when configured on the server.
          </div>
        )}
      </div>
    );
  };

  const renderDadiHome = () => (
    <div className={`apna-content no-nav ${getTransitionClass("apna-trans-tab")}`}>
      <header className="apna-header">
        <BrandLogo variant="dark" height={30} />
        <button
          type="button"
          className="apna-btn-danger-link"
          onClick={() => {
            setActiveActor("rohan");
            navigateTo("ghar", "back");
          }}
        >
          <X size={18} />
          <span className="apna-hindi">बाहर जाएँ</span>
        </button>
      </header>

      <div style={{ marginTop: "8px" }}>
        <FamilyAvatar member={SHARMA_MEMBERS.dadi} size={82} />
      </div>

      <div>
        <h1 className="apna-heading apna-hindi" style={{ fontSize: "34px" }}>
          नमस्ते दादी
        </h1>
        <p
          className="apna-muted apna-hindi"
          style={{ marginTop: "4px", fontSize: "16px" }}
        >
          शर्मा परिवार
        </p>
      </div>

      <div style={{ display: "grid", gap: "14px", marginTop: "4px" }}>
        <button
          type="button"
          className="apna-simple-btn primary"
          onClick={() => navigateTo("radio", "forward")}
        >
          <Play size={22} fill="currentColor" />
          खबरें सुनें
        </button>

        <button
          type="button"
          className="apna-simple-btn outline"
          onClick={() => navigateTo("record", "forward")}
        >
          <Mic size={22} />
          जवाब भेजें
        </button>

        <button
          type="button"
          className="apna-simple-btn outline"
          onClick={() =>
            setCallPreviewMsg(
              "Demo preview: this opens your phone dialler to call Rohan. No real call is placed in sandbox mode."
            )
          }
        >
          <Phone size={22} />
          रोहन को फ़ोन करें
        </button>
      </div>

      {callPreviewMsg ? (
        <div className="apna-callout" role="status">
          {callPreviewMsg}
        </div>
      ) : (
        <p className="apna-muted apna-hindi" style={{ fontSize: "15px" }}>
          रोहन ने आपके लिए एक संदेश भेजा है।
        </p>
      )}
    </div>
  );

  const renderYaadein = () => (
    <div className="apna-content apna-trans-tab">
      <header className="apna-header">
        <BrandLogo variant="dark" height={28} />
        <span className="apna-sandbox-note">{SANDBOX_FAMILY_NAME}</span>
      </header>

      <h1 className="apna-heading">Yaadein</h1>

      <div className="apna-empty-card">
        <div className="apna-empty-icon-wrap" aria-hidden="true">
          <BookHeart size={36} strokeWidth={1.65} />
        </div>
        <h2 className="apna-empty-title">
          Some voices deserve to stay forever.
        </h2>
        <p className="apna-empty-body">
          Save a family story and find it here whenever you miss home.
        </p>
        <button
          type="button"
          className="apna-btn-primary"
          style={{ marginTop: "8px", maxWidth: "240px" }}
          onClick={() => navigateTo("record", "forward")}
        >
          <Mic size={18} />
          Record a story
        </button>
      </div>
    </div>
  );

  const renderCalls = () => (
    <div className="apna-content apna-trans-tab">
      <header className="apna-header">
        <BrandLogo variant="dark" height={28} />
        <span className="apna-sandbox-note">{SANDBOX_FAMILY_NAME}</span>
      </header>

      <h1 className="apna-heading">Adhuri baat</h1>

      <div className="apna-empty-card" style={{ justifyContent: "flex-start", paddingTop: "12px" }}>
        <FamilyAvatar member={SHARMA_MEMBERS.dadi} size={74} />
        <h2 className="apna-empty-title">
          {edition.suggestedQuestion ??
            "When does the masala go in the mango pickle?"}
        </h2>
        <p className="apna-empty-body">
          A gentle question saved from your family’s latest note for your next
          real call with Dadi.
        </p>
        <div style={{ display: "grid", gap: "10px", width: "100%", marginTop: "8px" }}>
          <button
            type="button"
            className="apna-btn-primary"
            onClick={() =>
              setCallPreviewMsg(
                "Dialler preview: APNA hands you off to your phone app to call Dadi. No real number is dialled in sandbox mode."
              )
            }
          >
            <Phone size={18} />
            Call Dadi (preview)
          </button>
          <button
            type="button"
            className="apna-btn-secondary"
            onClick={() => navigateTo("radio", "forward")}
          >
            <Play size={16} />
            Listen to Family Radio
          </button>
        </div>
        {callPreviewMsg && (
          <div className="apna-callout" role="status" style={{ textAlign: "left", width: "100%" }}>
            {callPreviewMsg}
          </div>
        )}
      </div>
    </div>
  );

  const renderFamily = () => (
    <div className="apna-content apna-trans-tab">
      <header className="apna-header">
        <BrandLogo variant="dark" height={28} />
        <span className="apna-sandbox-note">Sample sandbox</span>
      </header>
      <h1 className="apna-heading">{SANDBOX_FAMILY_NAME}</h1>
      <p className="apna-muted">
        Switch between household views inside this sandbox to hear how APNA
        feels for Rohan and for Dadi.
      </p>

      <div className="apna-row-list">
        {(["rohan", "dadi", "anjali", "papa"] as ActorId[]).map((id) => {
          const m = SHARMA_MEMBERS[id];
          const isCurrent = id === activeActor;
          return (
            <button
              key={id}
              type="button"
              className="apna-person-row"
              onClick={() => {
                setActiveActor(id);
                setCallPreviewMsg(null);
                setToastMsg(`Viewing as ${m.name}`);
                navigateTo(id === "dadi" ? "dadi-home" : "ghar", "tab");
              }}
            >
              <FamilyAvatar member={m} size={48} />
              <div className="apna-person-body">
                <p className="apna-person-name">
                  {m.name} {isCurrent ? "· Active" : ""}
                </p>
                <p className="apna-person-text">{m.role}</p>
              </div>
              <ChevronRight size={18} className="apna-chevron" />
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="apna-btn-secondary"
        onClick={() => {
          setNotes(createInitialSampleNotes());
          setEdition(createInitialSampleEdition());
          setLatestOriginalUrl(null);
          setNarrationAudioUrl(null);
          setActiveActor("rohan");
          setToastMsg("Sample family reset");
          navigateTo("ghar", "tab");
        }}
      >
        <RotateCcw size={16} />
        Reset sample data
      </button>
    </div>
  );

  const showBottomNav =
    screen === "ghar" ||
    screen === "yaadein" ||
    screen === "calls" ||
    screen === "family";

  const activeNavTab: NavTab =
    screen === "yaadein" || screen === "calls" || screen === "family"
      ? screen
      : "ghar";

  const editionSpeakerMember =
    Object.values(SHARMA_MEMBERS).find(
      (m) => m.name.toLowerCase() === edition.speaker.toLowerCase()
    ) ?? currentMember;

  return (
    <div className="apna-viewport">
      {showSplash && <SplashScreen onDone={dismissSplash} />}

      <div className="apna-desktop-layout">
        <main className="apna-shell">
          {screen === "ghar" && renderGhar()}
          {screen === "dadi-home" && renderDadiHome()}
          {screen === "record" && (
            <RecordView
              member={currentMember}
              onBack={() =>
                navigateTo(activeActor === "dadi" ? "dadi-home" : "ghar", "back")
              }
              onComplete={(captured) => {
                setDraft(captured);
                setSubmitError(null);
                navigateTo("review", "forward");
              }}
            />
          )}
          {screen === "review" && draft && (
            <ReviewView
              member={currentMember}
              draft={draft}
              isSubmitting={isSubmitting}
              submitError={submitError}
              onBack={() => navigateTo("record", "back")}
              onRecordAgain={() => navigateTo("record", "back")}
              onRetryTranscribe={() => void handleRetryTranscribe()}
              onShare={(editedText) => void handleShareNote(editedText)}
            />
          )}
          {screen === "radio" && (
            <RadioView
              speakerMember={editionSpeakerMember}
              edition={edition}
              originalAudioUrl={latestOriginalUrl}
              narrationAudioUrl={narrationAudioUrl}
              narrationError={narrationError}
              isGeneratingAudio={isGeneratingAudio}
              onBack={() =>
                navigateTo(activeActor === "dadi" ? "dadi-home" : "ghar", "back")
              }
              onSwitchLanguage={(lang) => void handleSwitchLanguage(lang)}
              onGenerateNarration={() =>
                void requestNarration(edition.spokenScript, edition.languageCode)
              }
              onReply={() => navigateTo("record", "forward")}
            />
          )}
          {screen === "yaadein" && renderYaadein()}
          {screen === "calls" && renderCalls()}
          {screen === "family" && renderFamily()}

          {showBottomNav && (
            <BottomNav
              active={activeNavTab}
              onNavigate={handleNav}
              onRecord={() => navigateTo("record", "forward")}
            />
          )}
        </main>

        {/* Quiet desktop companion rail (visible >= 960px) */}
        <aside className="apna-desktop-rail" aria-label="Sharma family overview">
          <div className="apna-rail-card">
            <h2 className="apna-rail-title">Ghar ki awaaz</h2>
            <p className="apna-muted">
              A quiet voice radio for families living apart. Share a short
              update, hear it in your own language, and carry one warm question
              into your next call.
            </p>
            <button
              type="button"
              className="apna-btn-primary"
              onClick={() => navigateTo("record", "forward")}
            >
              <Mic size={18} />
              Record a family note
            </button>
          </div>

          <div className="apna-rail-card">
            <h2 className="apna-rail-title">{SANDBOX_FAMILY_NAME}</h2>
            <div className="apna-row-list">
              {(["rohan", "dadi", "anjali", "papa"] as ActorId[]).map((id) => {
                const m = SHARMA_MEMBERS[id];
                const isCurrent = id === activeActor;
                return (
                  <button
                    key={id}
                    type="button"
                    className="apna-person-row"
                    style={{ minHeight: "56px", padding: "8px 6px" }}
                    onClick={() => {
                      setActiveActor(id);
                      setToastMsg(`Viewing as ${m.name}`);
                      navigateTo(id === "dadi" ? "dadi-home" : "ghar", "tab");
                    }}
                  >
                    <FamilyAvatar member={m} size={38} />
                    <div className="apna-person-body">
                      <p className="apna-person-name" style={{ fontSize: "14.5px" }}>
                        {m.name} {isCurrent ? "· Active" : ""}
                      </p>
                      <p className="apna-person-text" style={{ fontSize: "12.5px" }}>
                        {m.role}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {toastMsg && <ToastNotice message={toastMsg} />}
    </div>
  );
}
