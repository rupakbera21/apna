"use client";

import React, { useEffect, useState } from "react";
import {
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

export function ApnaApp() {
  const [screen, setScreen] = useState<ActiveScreen>("ghar");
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

  const currentMember = SHARMA_MEMBERS[activeActor];

  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json())
      .then((data: { sarvamConfigured?: boolean }) => {
        setSarvamConfigured(Boolean(data.sarvamConfigured));
      })
      .catch(() => setSarvamConfigured(false));
  }, []);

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
            "Showing your reviewed note directly while live Sarvam 105B is offline.",
          sourceIds: [newNote.id],
          languageCode: currentMember.locale,
          sourceRevisions: [newNote.id],
          createdAt: new Date().toISOString(),
          isLiveModel: false,
          isLiveAudio: false,
        });
        setNarrationError(payload.error ?? null);
      }
      setScreen("radio");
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
          payload.error ??
            "Language switch requires SARVAM_API_KEY in .env.local."
        );
      }
    } catch {
      setNarrationError("Network error switching edition language.");
    }
  };

  const handleNav = (tab: NavTab) => {
    setCallPreviewMsg(null);
    if (tab === "ghar") setScreen(activeActor === "dadi" ? "dadi-home" : "ghar");
    if (tab === "yaadein") setScreen("yaadein");
    if (tab === "calls") setScreen("calls");
    if (tab === "family") setScreen("family");
  };

  const renderGhar = () => {
    const firstNote = notes[0];
    const recentNotes = notes.slice(1, 3);
    const activeDurationLabel = firstNote
      ? `0:${String(firstNote.durationSec).padStart(2, "0")}`
      : "0:12";

    return (
      <div className="apna-content">
        <header className="apna-header">
          <button
            type="button"
            className="apna-header-brand"
            aria-label="APNA home"
            onClick={() => setScreen("ghar")}
          >
            <BrandLogo variant="dark" height={30} />
          </button>

          <button
            type="button"
            className="apna-header-right"
            style={{ background: "none", border: "none", padding: 0 }}
            aria-label="Open family settings"
            onClick={() => setScreen("family")}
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
            onClick={() => setScreen("radio")}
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
              onClick={() => setScreen("calls")}
            >
              See all
            </button>
          </div>

          <div className="apna-row-list">
            <button
              type="button"
              className="apna-person-row"
              onClick={() => setScreen("calls")}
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
                const author = SHARMA_MEMBERS[note.authorId] ?? SHARMA_MEMBERS.rohan;
                return (
                  <button
                    key={note.id}
                    type="button"
                    className="apna-person-row"
                    onClick={() => setScreen("radio")}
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
            <strong>Sample sandbox mode.</strong> Add{" "}
            <code>SARVAM_API_KEY</code> to <code>.env.local</code> to enable live
            Saaras transcription, Sarvam 105B editions, and Bulbul playback.
          </div>
        )}
      </div>
    );
  };

  const renderDadiHome = () => (
    <div className="apna-content no-nav">
      <header className="apna-header">
        <BrandLogo variant="dark" height={30} />
        <button
          type="button"
          className="apna-btn-danger-link"
          onClick={() => {
            setActiveActor("rohan");
            setScreen("ghar");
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
        <p className="apna-muted apna-hindi" style={{ marginTop: "4px", fontSize: "16px" }}>
          शर्मा परिवार
        </p>
      </div>

      <div style={{ display: "grid", gap: "14px", marginTop: "4px" }}>
        <button
          type="button"
          className="apna-simple-btn primary"
          onClick={() => setScreen("radio")}
        >
          <Play size={22} fill="currentColor" />
          खबरें सुनें
        </button>

        <button
          type="button"
          className="apna-simple-btn outline"
          onClick={() => setScreen("record")}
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

  const renderPlaceholderTab = (
    title: string,
    description: string,
    ctaLabel: string,
    onCta: () => void
  ) => (
    <div className="apna-content">
      <header className="apna-header">
        <BrandLogo variant="dark" height={28} />
        <span className="apna-sandbox-note">Sample sandbox</span>
      </header>
      <h1 className="apna-heading">{title}</h1>
      <p className="apna-muted" style={{ fontSize: "15px" }}>
        {description}
      </p>
      <button type="button" className="apna-btn-primary" onClick={onCta}>
        {ctaLabel}
      </button>
    </div>
  );

  const renderFamily = () => (
    <div className="apna-content">
      <header className="apna-header">
        <BrandLogo variant="dark" height={28} />
        <span className="apna-sandbox-note">Sample sandbox</span>
      </header>
      <h1 className="apna-heading">{SANDBOX_FAMILY_NAME}</h1>
      <p className="apna-muted">
        Role switching is enabled only inside this isolated sandbox so you can
        preview both Rohan’s view and Dadi’s Simple view.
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
                setScreen(id === "dadi" ? "dadi-home" : "ghar");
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
          setScreen("ghar");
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
      <main className="apna-shell">
        {screen === "ghar" && renderGhar()}
        {screen === "dadi-home" && renderDadiHome()}
        {screen === "record" && (
          <RecordView
            member={currentMember}
            onBack={() => setScreen(activeActor === "dadi" ? "dadi-home" : "ghar")}
            onComplete={(captured) => {
              setDraft(captured);
              setSubmitError(null);
              setScreen("review");
            }}
          />
        )}
        {screen === "review" && draft && (
          <ReviewView
            member={currentMember}
            draft={draft}
            isSubmitting={isSubmitting}
            submitError={submitError}
            onBack={() => setScreen("record")}
            onRecordAgain={() => setScreen("record")}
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
            onBack={() => setScreen(activeActor === "dadi" ? "dadi-home" : "ghar")}
            onSwitchLanguage={(lang) => void handleSwitchLanguage(lang)}
            onGenerateNarration={() =>
              void requestNarration(edition.spokenScript, edition.languageCode)
            }
            onReply={() => setScreen("record")}
          />
        )}
        {screen === "yaadein" &&
          renderPlaceholderTab(
            "Yaadein",
            "Consented family stories and recipes land here in Day 3 with original voice playback and search.",
            "Back to Ghar",
            () => setScreen("ghar")
          )}
        {screen === "calls" &&
          renderPlaceholderTab(
            "Adhuri baat",
            edition.suggestedQuestion
              ? `Next suggested question for Dadi: “${edition.suggestedQuestion}” (Full call handoff preview arrives in Day 3.)`
              : "Record a family note to generate one grounded question for your next real call.",
            "Open Family Radio",
            () => setScreen("radio")
          )}
        {screen === "family" && renderFamily()}

        {showBottomNav && (
          <BottomNav
            active={activeNavTab}
            onNavigate={handleNav}
            onRecord={() => setScreen("record")}
          />
        )}
      </main>
    </div>
  );
}
