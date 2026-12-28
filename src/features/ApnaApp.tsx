"use client";
import { playbackLabels } from "@/lib/i18n/playback";
import {householdName,placeLabel} from "@/lib/i18n/household";
import {stories} from "@/lib/i18n/stories";
import {Pihu} from "@/components/Pihu";
import {familyText} from "@/lib/i18n/family";

import { WeeklyBrief } from "./WeeklyBrief";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { homeNotes, incomingNotes, openingMessage, greetingEdition, homeEdition, gharLabels } from "@/lib/ghar";
import { PihuIdleHelp, guidance, tourSeen } from "./PihuHelp";
import { PihuGuide, usePihuWindow } from "./PihuGuide";
import {PrivatePihu} from "./PrivatePihu";
import {useWindowsPihu} from "./useWindowsPihu";
import {PihuCompanion,usePerch} from "./PihuCompanion";
import {prefKey,type Choice} from "@/lib/pihu-companion";
import {pihuLines} from "@/lib/pihu";
import { pihuKey } from "@/lib/pihu";
import Image from "next/image";
import {
  AudioLines,
  Bell,
  ChevronDown,
  ChevronRight,
  Globe,
  Image as ImageIcon,
  Mic,
  Phone,
  Play,
  RotateCcw,
  X,
} from "lucide-react";
import type {
  ActorId,
  FamilyMember,
  FamilyNote,
  StoredEdition,
  SupportedLocale,
} from "@/lib/contracts";
import {
  canReplyToPrivateNote,
  isAuthorisedPrivateNote,
  otherPerson,
  resolvePrivateRecipientByUuid,
  reviewedEdition,
  selectEdition,
  selectPrivateEdition,
  visibleNotes,
} from "@/lib/selection";
import { transcribeClip } from "@/lib/transcription";
import { base64ToBlobUrl } from "@/lib/audio";
import { resolveCallStarter } from "@/lib/call-starter";
import { demoVoiceFamily, narrationRate, resolveVoiceProfile, VOICE_PROFILE_VERSION, type DeliveryTone, type VoiceActorId } from "@/lib/voice-profiles";
import {
  SANDBOX_FAMILY_ID,
  SHARMA_MEMBERS,
  createInitialSampleEdition,

  formatRelativeNoteTime,
  getTimeAwareGreeting,
} from "@/lib/sample-data";
import {
  DEFAULT_DEMO_FAMILY_ID, DEMO_FAMILY_IDS,
  getDemoFamily,

  type DemoFamilyId,
} from "@/lib/demo-families";
import type { HomeId, Home } from "@/lib/home-setup";
import { DemoFamilySheet } from "./DemoFamilySheet";
import { HomeSceneBackdrop, StoryObjectArt } from "@/components/HomeScene";
import { BrandLogo } from "@/components/BrandLogo";
import { FamilyAvatar } from "@/components/FamilyAvatar";
import { FamilySyncPanel } from "@/features/FamilySyncPanel";
import { PrivateInboxSection } from "@/features/PrivateInboxSection";
import {
  usePrivateFamily,
  type PrivateNoteRow,
} from "@/features/usePrivateFamily";
import { WindowDetail } from "@/components/WindowDetail";
import { TransistorHero } from "@/components/TransistorHero";
import { BottomNav, type NavTab } from "@/components/BottomNav";
import { BottomSheet } from "@/components/BottomSheet";
import { MiniPlayer } from "@/components/MiniPlayer";
import {welcomeCopy} from "@/lib/i18n/welcome";
import {Welcome,welcomeKey,type Entry} from "./Welcome";
import {Look,homeLook,Embroidery} from "@/components/HomeLook";
import {Street} from "@/components/Street";
import {DisplayOptions,Offline,labels,hello} from "@/components/Interface";
import { SplashScreen } from "@/components/SplashScreen";
import { ToastNotice } from "@/components/MotionPrimitives";
import { RecordView, type DraftCapture } from "./RecordView";
import { ReviewView } from "./ReviewView";
import { RadioView } from "./RadioView";
import { LanguageSheet } from "./LanguageSheet";
import { getLanguageMeta, resolveNoteSourceLocale } from "@/lib/languages";
import { forgetSelection, readSelection, rememberSelection } from "@/lib/demo-resume";
import { callNext } from "@/lib/i18n/call-next";
import { previewNotice, reading } from "@/lib/i18n/reading";
import { getUiCatalog, interpolate } from "@/lib/i18n/messages";
import {
  clearLanguagePrefs,
  loadLanguagePrefs,
  saveLanguagePrefs,
} from "@/lib/language-prefs";
import { YaadeinView } from "./YaadeinView";
import { YaadeinComposer } from "./YaadeinComposer";
import { YaadeinDetailView } from "./YaadeinDetailView";
import { CallsAssistantView } from "./CallsAssistantView";
import type { ActiveCallsHandoff, CallReminder, FollowUpApiResponse } from "@/lib/assistant-contracts";
import { resolveActiveCallsSource, selectViewerReminders } from "@/lib/assistant-selectors";
import { formatIstReminderLabel } from "@/lib/assistant-time";
import { canViewMemory } from "@/lib/yaadein-selectors";
import { type MemoryKind, type YaadeinMemory } from "@/lib/yaadein-contracts";
import {
  chunkTextForNarration,
  createSamplePickleMemory,
} from "@/lib/yaadein-selectors";

import { VoiceGuideSheet } from "./VoiceGuideSheet";
import { SaathiPersistentStrip } from "./SaathiPersistentStrip";
import type { VoiceSessionStatus } from "@/lib/voice-agent-client";
import type { VoiceActionProposal } from "@/lib/voice-intent";
import { resolveSaathiLocale } from "@/lib/voice-saathi-constants";

type ActiveScreen =
  | "ghar"
  | "record"
  | "review"
  | "radio"
  | "yaadein"
  | "yaadein-create"
  | "yaadein-detail"
  | "calls"
  | "family"
  | "dadi-home";

type TransitionMode = "stagger" | "forward" | "back" | "tab";

export function ApnaApp({
  demoFamiliesEnabled = true, allowSetup = true,
}: {
  demoFamiliesEnabled?: boolean; allowSetup?: boolean;
}) {
  const [showSplash, setShowSplash] = useState(true);
  const [intro,setIntro]=useState(false);
  const [setupFirst,setSetupFirst]=useState(false);
  const [setupLanguage,setSetupLanguage]=useState<SupportedLocale>();
  const [screen, setScreen] = useState<ActiveScreen>("ghar");
  const [transitionMode, setTransitionMode] =
    useState<TransitionMode>("stagger");
  const hasPlayedHomeEntranceRef = useRef(false);

  const [homes,setHomes]=useState<Home[]>([]);
  const [activeDemoFamilyId, setActiveDemoFamilyId] = useState<HomeId>(
    DEFAULT_DEMO_FAMILY_ID
  );
  const [familySheetOpen, setFamilySheetOpen] = useState(false);
  const [pendingSwitchFamilyId, setPendingSwitchFamilyId] = useState<HomeId | null>(null);
  const demoSnapshotsRef = useRef<
    Map<
      HomeId,
      {
        notes: FamilyNote[];
        demoMemories: YaadeinMemory[];
        reminders: CallReminder[];
        activeActor: ActorId;
        edition: StoredEdition;
      }
    >
  >(new Map());
  const activeDemoFamily = homes.find(h=>h.id===activeDemoFamilyId) ?? getDemoFamily(activeDemoFamilyId as DemoFamilyId);
  const activeDemoMembers = activeDemoFamily.members;
  const activeDemoMemberIds = activeDemoFamily.memberIds;

  const [activeActor, setActiveActor] = useState<ActorId>("rohan");
  const [opened,setOpened]=useState<Set<string>>(()=>new Set());
  const readKey=(note:FamilyNote)=>[activeDemoFamilyId,activeActor,note.id].join("/");
  const [notes, setNotes] = useState<FamilyNote[]>(() =>
    homeNotes(activeDemoFamily)
  );
  const [edition, setEdition] = useState<StoredEdition>(() =>
    homeEdition(activeDemoFamily,notes,activeActor,activeDemoMembers[activeActor].locale)
  );
  const [draft, setDraft] = useState<DraftCapture | null>(null);
  const clips = useRef(new Map<string, string>());
  const [, setClipVersion] = useState(0);
  const retryRef = useRef<AbortController | null>(null);
  const [retrying, setRetrying] = useState(false);
  const sending = useRef(false);
  const autoplayRef = useRef<string | null>(null);
  const [pendingLanguage, setPendingLanguage] = useState<SupportedLocale | null>(null);
  const [retryLanguage, setRetryLanguage] = useState<SupportedLocale | null>(null);
  const [replyParentNoteId, setParentId] = useState<string | null>(null);
  const [callRecipient, setCallRecipient] = useState<ActorId | null>(null);
  const setReplyParentNoteId = useCallback((id: string | null) => {
    setCallRecipient(null);
    setParentId(id);
  }, []);
  const [selectedPrivateNote, setSelectedPrivateNote] = useState<PrivateNoteRow | null>(null);
  const [selectedPrivateNoteId, setSelectedPrivateNoteId] = useState<string | null>(null);
  const [selectedPrivateSyncVersion, setSelectedPrivateSyncVersion] = useState(0);
  const selectedPrivateNoteIdRef = useRef<string | null>(null);
  selectedPrivateNoteIdRef.current = selectedPrivateNoteId;
  const [replyTargetPrivate, setReplyTargetPrivate] = useState<{
    parentNoteId: string;
    recipientUserId: string;
    recipientName: string;
    recipientAvatar: ActorId;
  } | null>(null);
  const [privateAudioError, setPrivateAudioError] = useState<string | null>(null);
  const [demoMemories, setDemoMemories] = useState<YaadeinMemory[]>(() => [
    createSamplePickleMemory(),
  ]);
  const [privateMemories, setPrivateMemories] = useState<YaadeinMemory[]>([]);
  const [selectedMemoryId, setSelectedMemoryId] = useState<string | null>(null);
  const [yaadeinCreateKind, setYaadeinCreateKind] = useState<MemoryKind>("photo");
  const [yaadeinPreset, setYaadeinPreset] = useState<
    { imageUrl: string; title?: string; locale?: SupportedLocale } | undefined
  >(undefined);
  const [yaadeinDetailFromGhar, setYaadeinDetailFromGhar] = useState(false);
  const [reminders, setReminders] = useState<CallReminder[]>([]);
  const [callsHandoff, setCallsHandoff] = useState<ActiveCallsHandoff | null>(null);
  const [focusedReminderId, setFocusedReminderId] = useState<string | null>(null);
  const [languageSheetOpen, setLanguageSheetOpen] = useState(false);
  const [languageSheetMode, setLanguageSheetMode] = useState<"ui" | "radio">("ui");
  const [demoDisplayLocale, setDemoDisplayLocale] = useState<SupportedLocale | null>(null);
  const [demoListeningLocale, setDemoListeningLocale] = useState<SupportedLocale | null>(null);
  const [demoCaptureLocale, setDemoCaptureLocale] = useState<SupportedLocale | "auto" | null>(null);

  const [callsDecision, setCallsDecision] = useState<{
    scopeKey: string;
    result: FollowUpApiResponse;
  } | null>(null);
  const [saathiSheetOpen, setSaathiSheetOpen] = useState(false);
  const [saathiStopSignal, setSaathiStopSignal] = useState(0);
  const [saathiContact, setSaathiContact] = useState<{id: ActorId; showMessage: boolean} | null>(null);
  const swipeStart = useRef<{x: number; y: number; screen: ActiveScreen} | null>(null);
  const [voiceScroll, setVoiceScroll] = useState<{ direction: VoiceActionProposal["scroll"] } | null>(null);
  useEffect(() => {
    if (!voiceScroll) return;
    // After sheet dismissal (including its focus restoration) and route commit.
    const frame = requestAnimationFrame(() => {
      const direction = voiceScroll.direction;
      const step = Math.max(120, window.innerHeight * 0.62);
      const top = direction === "down" ? window.scrollY + step
        : direction === "up" ? window.scrollY - step
        : direction === "bottom" ? document.documentElement.scrollHeight : 0;
      window.scrollTo({ top, behavior: direction && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "smooth" : "instant" });
      setVoiceScroll(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [voiceScroll]);
  const saathiProposalSeqRef = useRef(0);
  const saathiHistoryRef = useRef<ActiveScreen[]>([]);
  const screenRef = useRef<ActiveScreen>(screen);
  screenRef.current = screen;
  const [pendingSaathiProposal, setPendingSaathiProposal] = useState<{
    id: number;
    proposal: VoiceActionProposal;
  } | null>(null);
  const [saathiCompact, setSaathiCompact] = useState<{
    active: boolean;
    status: VoiceSessionStatus;
    muted: boolean;
    audioLevel: number;
    goodbyeText: string | null;
    idleSecondsLeft: number | null;
    stop: () => void;
    toggleMute: () => void;
  } | null>(null);
  const [pendingCallsAudioToken, setPendingCallsAudioToken] = useState<number | null>(null);
  const callsAudioTokenRef = useRef(0);
  const [gharNowTick, setGharNowTick] = useState<number>(() => Date.now());

  useEffect(() => {
    const refresh = () => setGharNowTick(Date.now());
    const id = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const [narrationAudioUrl, setNarrationAudioUrl] = useState<string | null>(
    null
  );
  const [overrideAudioUrl, setOverrideAudioUrl] = useState<string | null>(null);
  const [isPrivateSending, setIsPrivateSending] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [clipExpanded, setClipExpanded] = useState(false);
  const [clip, setClip] = useState<{
    key: string; text: string; language: SupportedLocale; actor?: VoiceActorId; original?: boolean; seconds?: number;
  } | null>(null);
  const [activeAudioKey, setActiveAudioKey] = useState<string | null>(null);

  // Stale-request & tab-local edition/audio cache guards
  const sessionScopeEpochRef = useRef(0);
  const pendingShareReqRef = useRef<{ signature: string; requestId: string } | null>(null);
  const prevScopeKeyRef = useRef<string>("demo");
  const editionController = useRef<AbortController | null>(null);
  const editionCacheRef = useRef<Map<string, StoredEdition>>(new Map());
  const narrationReqSeqRef = useRef(0);
  const narrationRates = useRef(new Map<string, number>());
  const narrationCacheRef = useRef<Map<string, string>>(new Map());
  const narrationQueueRef = useRef<{
    chunks: string[];
    index: number;
    languageCode: SupportedLocale;
    actorId?: VoiceActorId;
    deliveryTone?: DeliveryTone;
    isMixedSource?: boolean;
    sourceKey: string;
    assetKey: string;
  } | null>(null);
  const failedNarrationChunkRef = useRef<{
    chunks: string[];
    index: number;
    languageCode: SupportedLocale;
    actorId?: VoiceActorId;
    deliveryTone?: DeliveryTone;
    isMixedSource?: boolean;
    sourceKey: string;
    assetKey: string;
  } | null>(null);

  // Single shared audio state across the entire app (zero duplicate <audio> instances)
  const sharedAudioRef = useRef<HTMLAudioElement | null>(null);
  const [activeAudioSource, setActiveAudioSource] = useState<
    "narration" | "original"
  >("narration");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [miniDismissed, setMiniDismissed] = useState(false);

  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [narrationError, setNarrationError] = useState<string | null>(null);
  const [sarvamConfigured, setSarvamConfigured] = useState<boolean | null>(
    null
  );

  // Reusable iOS-style bottom sheets
  const [previewReminder, setPreviewReminder] = useState<ActorId | null>(null);
  const [callSheetTarget, setCallSheetTarget] = useState<{
    name: string; id: ActorId; question?: string;
  } | null>(null);
  const [resetSheetOpen, setResetSheetOpen] = useState(false);

  // V4: Dadi Reading Mode (A / A+) persisted in localStorage
  const [dadiLargeText, setDadiLargeText] = useState(false);

  // V4: Non-destructive pull-to-refresh state on Ghar
  const pullStartYRef = useRef<number | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    try {
      setDadiLargeText(
        window.localStorage.getItem("apna-dadi-large-text") === "1"
      );
    } catch {
      // Ignore storage restriction
    }
  }, []);

  const toggleDadiTextSize = (large: boolean) => {
    setDadiLargeText(large);
    try {
      window.localStorage.setItem("apna-dadi-large-text", large ? "1" : "0");
    } catch {
      // Ignore storage restriction
    }
  };

  const refreshHealthStatus = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      const data = (await res.json()) as { sarvamConfigured?: boolean };
      setSarvamConfigured(Boolean(data.sarvamConfigured));
      setAnnouncement("Family radio refreshed.");
    } catch {
      // Preserve existing state silently on transient failure
    } finally {
      window.setTimeout(() => {
        setIsRefreshing(false);
        setPullDistance(0);
      }, 420);
    }
  }, []);

  const currentMember = activeDemoMembers[activeActor] ?? activeDemoMembers[activeDemoFamily.defaultViewer];
  useEffect(() => {
    const originals = clips.current;
    const cachedNarration = narrationCacheRef.current;
    return () => {
      retryRef.current?.abort();
      editionController.current?.abort();
      for (const url of originals.values()) {
        if (url.startsWith("blob:")) URL.revokeObjectURL(url);
      }
      for (const url of cachedNarration.values()) URL.revokeObjectURL(url);
      cachedNarration.clear();
    };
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

  const pauseSharedAudio = useCallback(() => {
    const el = sharedAudioRef.current;
    if (el && !el.paused) {
      el.pause();
    }
    setIsPlaying(false);
  }, []);

  const resetPrivateToDemo = useCallback(() => {
    sessionScopeEpochRef.current += 1;
    setClip(null);
    setClipExpanded(false);
    setConfirmDiscard(false);
    narrationQueueRef.current = null;
    failedNarrationChunkRef.current = null;
    pendingShareReqRef.current = null;
    editionController.current?.abort();
    retryRef.current?.abort();
    narrationReqSeqRef.current += 1;
    autoplayRef.current = null;
    editionCacheRef.current.clear();
    pauseSharedAudio();
    setIsGeneratingAudio(false);
    setPendingLanguage(null);
    setRetryLanguage(null);
    setNarrationError(null);
    setNarrationAudioUrl(null);
    setOverrideAudioUrl(null);
    setActiveAudioKey(null);
    setActiveAudioSource("narration");
    setCurrentTime(0);
    setDuration(0);
    setIsCompleted(false);
    setMiniDismissed(true);
    for (const url of clips.current.values()) {
      if (url.startsWith("blob:")) URL.revokeObjectURL(url);
    }
    clips.current.clear();
    setClipVersion((v) => v + 1);
    for (const url of narrationCacheRef.current.values()) {
      URL.revokeObjectURL(url);
    }
    narrationCacheRef.current.clear();
    setSelectedPrivateNote(null);
    setSelectedPrivateNoteId(null);
    setReplyTargetPrivate(null);
    setPrivateAudioError(null);
    setPrivateMemories([]);
    setSelectedMemoryId(null);
    setYaadeinPreset(undefined);
    setReminders([]);
    setCallsHandoff(null);
    setFocusedReminderId(null);
    setSaathiSheetOpen(false);
    setPendingSaathiProposal(null);
    setCallsDecision(null);
    saathiHistoryRef.current = [];
    setSaathiStopSignal((n) => n + 1);
    setPendingCallsAudioToken(null);
    callsAudioTokenRef.current += 1;
    setDraft(null);
    setReplyParentNoteId(null);
    setPreviewReminder(null);
    setCallSheetTarget(null);
    setEdition(createInitialSampleEdition());
    setScreen("ghar");
  }, [pauseSharedAudio, setReplyParentNoteId]);

  const privateFamilyMembersRef = useRef<Array<{ user_id: string; display_name: string }>>([]);
  const privateFamily = usePrivateFamily({
    onIncomingNote: (note) => {
      const sender = privateFamilyMembersRef.current.find((m) => m.user_id === note.sender_id);
      setToastMsg(`New update from ${sender?.display_name ?? "your family"}`);
      setAnnouncement(`New private update received from ${sender?.display_name ?? "your family"}.`);
    },
    onSignOutCleanup: resetPrivateToDemo,
  });
  privateFamilyMembersRef.current = privateFamily.members;

  const navigateTo = useCallback(
    (next: ActiveScreen, mode: TransitionMode) => {
      // Never let recording and radio playback compete for audio
      if (next === "record" || (next !== "radio" && !sharedAudioRef.current)) {
        narrationReqSeqRef.current += 1;
        autoplayRef.current = null;
        setIsGeneratingAudio(false);
      }
      if (next !== "family") setSaathiContact(null);
      if (next === "record" || next === "yaadein-create") {
        pauseSharedAudio();
        setSaathiSheetOpen(false);
        setSaathiStopSignal((n) => n + 1);
      }
      const prevScreen = screenRef.current;
      const isReturnable =
        prevScreen === "ghar" ||
        prevScreen === "dadi-home" ||
        prevScreen === "yaadein" ||
        prevScreen === "yaadein-detail" ||
        prevScreen === "calls" ||
        prevScreen === "radio" ||
        prevScreen === "family";
      if (mode !== "back" && next !== prevScreen && isReturnable && next !== "dadi-home" && next !== "ghar") {
        const nextHistory = [...saathiHistoryRef.current, prevScreen];
        saathiHistoryRef.current = nextHistory.slice(-10);
      }
      if (next === "ghar" || next === "dadi-home") saathiHistoryRef.current = [];
      if (next === "ghar") {
        hasPlayedHomeEntranceRef.current = true;
      }
      // Reminder focus belongs to this visit from Ghar only.
      if (next !== "calls" || mode === "tab") setFocusedReminderId(null);
      setTransitionMode(mode);
      setScreen(next);
    },
    [pauseSharedAudio]
  );

  const voiceFamily = privateFamily.enabled && privateFamily.session && privateFamily.family
    ? undefined : demoVoiceFamily(activeDemoFamilyId);
  const requestNarration = useCallback(
    async (options: {
      text: string;
      languageCode: SupportedLocale;
      actorId?: VoiceActorId;
      deliveryTone?: DeliveryTone;
      isMixedSource?: boolean;
      sourceKey: string;
      assetKey?: string;
      chunkIndex?: number;
      chunksOverride?: string[];
    }) => {
      const {
        text,
        languageCode,
        actorId,
        deliveryTone,
        isMixedSource,
        sourceKey,
        assetKey,
        chunkIndex,
        chunksOverride,
      } = options;
      const targetKey = assetKey ?? sourceKey;
      const pendingRetry =
        chunkIndex === undefined &&
        failedNarrationChunkRef.current?.assetKey === targetKey &&
        failedNarrationChunkRef.current.sourceKey === sourceKey &&
        failedNarrationChunkRef.current.languageCode === languageCode
          ? failedNarrationChunkRef.current
          : null;
      const resolvedChunks = pendingRetry?.chunks ?? chunksOverride ?? chunkTextForNarration(text, 1200);
      const resolvedIndex = pendingRetry?.index ?? chunkIndex ?? 0;
      if (targetKey.startsWith("calls:") || targetKey.startsWith("yaadein:")) {
        if (resolvedIndex === 0) setClipExpanded(false);
        setClip({ key: targetKey, text: resolvedChunks.join(" "), language: languageCode, actor: actorId });
      } else {
        setClip(null);
        setClipExpanded(false);
      }
      const activeChunkText = resolvedChunks[resolvedIndex] ?? text.slice(0, 1200);
      const cacheKey = [
        sourceKey,
        `c${resolvedIndex}`,
        activeChunkText,
        languageCode,
        isMixedSource ? "family-radio" : (actorId ?? "family-radio"),
        deliveryTone ?? "everyday",
        voiceFamily ?? "default",
        VOICE_PROFILE_VERSION,
      ].join("|");

      narrationQueueRef.current = {
        chunks: resolvedChunks,
        index: resolvedIndex,
        languageCode,
        actorId,
        deliveryTone,
        isMixedSource,
        sourceKey,
        assetKey: targetKey,
      };

      // Even a cache hit supersedes a pending network request.
      const reqId = ++narrationReqSeqRef.current;
      const cachedUrl = narrationCacheRef.current.get(cacheKey);
      if (cachedUrl) {
        setIsGeneratingAudio(false);
        failedNarrationChunkRef.current = null;
        setOverrideAudioUrl(null);
        setActiveAudioKey(targetKey);
        setNarrationAudioUrl(cachedUrl);
        setActiveAudioSource("narration");
        setMiniDismissed(false);
        setIsCompleted(false);
        setCurrentTime(0);
        setNarrationError(null);
        setAnnouncement("Audio ready to play.");
        const el = sharedAudioRef.current;
        if (el && (el.src === cachedUrl || el.currentSrc === cachedUrl)) {
          autoplayRef.current = null;
          el.currentTime = 0;
          void el.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
        } else {
          autoplayRef.current = cachedUrl;
        }
        return;
      }


      const scopeEpoch = sessionScopeEpochRef.current;
      // Separate pending from playable ownership: never mark activeAudioKey until
      // a valid playable WAV arrives, so retries after 503 stay tied to this memory.
      setOverrideAudioUrl(null);
      setActiveAudioKey(null);
      setNarrationAudioUrl(null);
      setIsGeneratingAudio(true);
      setNarrationError(null);
      setAnnouncement("Preparing audio.");
      try {
        const res = await fetch("/api/narrate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: activeChunkText,
            voiceFamily,
            languageCode,
            actorId: isMixedSource ? "family-radio" : (actorId ?? "family-radio"),
            deliveryTone: deliveryTone ?? "everyday",
            isMixedSource: Boolean(isMixedSource),
          }),
        });
        if (reqId !== narrationReqSeqRef.current || scopeEpoch !== sessionScopeEpochRef.current) return;
        const payload = (await res.json()) as {
          pace?: number;
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        };
        if (reqId !== narrationReqSeqRef.current || scopeEpoch !== sessionScopeEpochRef.current) return;
        if (!res.ok || !payload.audioBase64) {
          failedNarrationChunkRef.current = {
            chunks: resolvedChunks,
            index: resolvedIndex,
            languageCode,
            actorId,
            deliveryTone,
            isMixedSource,
            sourceKey,
            assetKey: targetKey,
          };
          narrationQueueRef.current = null;
          setActiveAudioKey(null);
          setNarrationAudioUrl(null);
          setNarrationError(
            languageCode === "hi-IN"
              ? "ऑडियो तैयार नहीं हो पाया। फिर कोशिश करें या नीचे संदेश पढ़ें।"
              : "We couldn't prepare the audio. Try again or read the update below."
          );
          return;
        }
        failedNarrationChunkRef.current = null;
        const nextUrl = base64ToBlobUrl(
          payload.audioBase64,
          payload.mimeType ?? "audio/wav"
        );
        // Bound cache to 8 entries and revoke evicted blob URLs cleanly
        if (narrationCacheRef.current.size >= 8) {
          const oldestKey = narrationCacheRef.current.keys().next().value;
          if (oldestKey) {
            const oldestUrl = narrationCacheRef.current.get(oldestKey);
            narrationCacheRef.current.delete(oldestKey);
            if (oldestUrl) URL.revokeObjectURL(oldestUrl);
          }
        }
        const rates = narrationRates.current;
        for (const url of rates.keys()) {
          if (![...narrationCacheRef.current.values()].includes(url)) rates.delete(url);
        }
        const targetPace = resolveVoiceProfile({actorId,languageCode,deliveryTone,isMixedSource,voiceFamily}).pace;
        rates.set(nextUrl, narrationRate(payload.pace, targetPace));
        narrationCacheRef.current.set(cacheKey, nextUrl);
        autoplayRef.current = nextUrl;
        setActiveAudioKey(targetKey);
        setNarrationAudioUrl(nextUrl);
        setActiveAudioSource("narration");
        setMiniDismissed(false);
        setIsCompleted(false);
        setCurrentTime(0);
        setAnnouncement("Audio ready to play.");
      } catch {
        if (reqId !== narrationReqSeqRef.current || scopeEpoch !== sessionScopeEpochRef.current) return;
        failedNarrationChunkRef.current = {
          chunks: resolvedChunks,
          index: resolvedIndex,
          languageCode,
          actorId,
          deliveryTone,
          isMixedSource,
          sourceKey,
          assetKey: targetKey,
        };
        narrationQueueRef.current = null;
        setActiveAudioKey(null);
        setNarrationAudioUrl(null);
        setNarrationError(
          languageCode === "hi-IN"
            ? "ऑडियो तैयार नहीं हो पाया। फिर कोशिश करें या नीचे संदेश पढ़ें।"
            : "We couldn't prepare the audio. Try again or read the update below."
        );
      } finally {
        if (reqId === narrationReqSeqRef.current && scopeEpoch === sessionScopeEpochRef.current) {
          setIsGeneratingAudio(false);
        }
      }
    },
    [voiceFamily]
  );

  const isPrivateModeNow = Boolean(
    privateFamily.enabled && privateFamily.family && privateFamily.session
  );
  const syncedSincePrivateSelection =
    privateFamily.inboxSyncVersion > selectedPrivateSyncVersion;
  const resolvedClipNoteId = isPrivateModeNow
    ? (() => {
        if (!selectedPrivateNoteId) return undefined;
        const inInbox = privateFamily.notes.find((n) => n.id === selectedPrivateNoteId);
        const candidate =
          inInbox ??
          (syncedSincePrivateSelection
            ? null
            : selectedPrivateNote?.id === selectedPrivateNoteId
              ? selectedPrivateNote
              : null);
        return candidate?.audio_object_path ? candidate.id : undefined;
      })()
    : edition.sourceIds[0];
  const latestOriginalUrl = resolvedClipNoteId ? clips.current.get(resolvedClipNoteId) : undefined;
  const activeAudioUrl =
    overrideAudioUrl ??
    (activeAudioSource === "original" ? latestOriginalUrl : narrationAudioUrl);

  // Chromium can report Infinity for live WebM until the first complete play.
  // Use only metadata owned by the loaded recording. Never borrow Radio duration for TTS.
  const originalSeconds = activeAudioSource !== "original" ? 0 : overrideAudioUrl
    ? (clip?.original && clip.key === activeAudioKey ? clip.seconds : 0)
    : isPrivateModeNow
      ? (selectedPrivateNote?.id === resolvedClipNoteId ? selectedPrivateNote?.duration_sec : 0)
      : notes.find(n => n.id === resolvedClipNoteId)?.durationSec;
  const playbackDuration = duration || (activeAudioUrl && originalSeconds && originalSeconds > 0 ? originalSeconds : 0);

  const restartLongAudio = useCallback(() => {
    const q = narrationQueueRef.current;
    if (!q || q.assetKey !== activeAudioKey || q.chunks.length < 2) return false;
    void requestNarration({ ...q, text: q.chunks[0], chunkIndex: 0, chunksOverride: q.chunks });
    return true;
  }, [activeAudioKey, requestNarration]);

  const narrateEdition = useCallback((item: StoredEdition) => {
    const mixed = item.sourceIds.length > 1;
    void requestNarration({
      text: item.spokenScript, languageCode: item.languageCode,
      actorId: mixed ? "family-radio" : (item.speakerId ?? "family-radio"),
      deliveryTone: item.deliveryTone ?? (item.certainty === "tentative" ? "tentative" : "everyday"),
      isMixedSource: mixed, sourceKey: item.sourceRevisions.join(","),
    });
  }, [requestNarration]);

  const toggleSharedPlay = useCallback(() => {
    if (pendingLanguage || isGeneratingAudio) return;
    if (!activeAudioUrl) {
      if (activeAudioSource === "narration") narrateEdition(edition);
      return;
    }
    const el = sharedAudioRef.current;
    if (!el) return;
    if (el.ended && activeAudioSource === "narration" && restartLongAudio()) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
      setAnnouncement("Audio paused.");
    } else {
      el.play()
        .then(() => {
          setIsCompleted(false);
          setMiniDismissed(false);
          setIsPlaying(true);
          setAnnouncement("Playing audio.");
        })
        .catch(() => setIsPlaying(false));
    }
  }, [pendingLanguage, isGeneratingAudio, activeAudioSource, activeAudioUrl, edition, isPlaying, narrateEdition, restartLongAudio]);

  const handleSeek = useCallback((time: number) => {
    const el = sharedAudioRef.current;
    if (!el || !playbackDuration || !Number.isFinite(time)) return;
    const clamped = Math.max(0, Math.min(time, playbackDuration));
    el.currentTime = clamped;
    setCurrentTime(clamped);
    setIsCompleted(false);
  }, [playbackDuration]);

  const handleReplay = useCallback(() => {
    const el = sharedAudioRef.current;
    if (!el || !activeAudioUrl || isGeneratingAudio || pendingLanguage) return;
    if (activeAudioSource === "narration" && restartLongAudio()) return;
    el.currentTime = 0;
    setCurrentTime(0);
    setIsCompleted(false);
    el.play()
      .then(() => {
        setIsPlaying(true);
        setAnnouncement("Replaying from the start.");
      })
      .catch(() => setIsPlaying(false));
  }, [activeAudioUrl, isGeneratingAudio, pendingLanguage, activeAudioSource, restartLongAudio]);

  // Reset playback state and duration when source URL changes
  useEffect(() => {
    const el = sharedAudioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    setIsPlaying(false);
    setIsCompleted(false);
    setCurrentTime(0);
    setDuration(0);
    if (el && activeAudioUrl && autoplayRef.current === activeAudioUrl) {
      autoplayRef.current = null;
      const id = narrationReqSeqRef.current;
      void el.play().then(() => {
        if (id === narrationReqSeqRef.current && !el.paused) setIsPlaying(true);
      }).catch(() => {
        if (id === narrationReqSeqRef.current) setNarrationError(
          edition.languageCode === "hi-IN" ? "सुनने के लिए प्ले दबाएँ।" : "Audio ready. Tap play to listen."
        );
      });
    }
  }, [activeAudioUrl, edition.languageCode]);

  // Global keyboard shortcuts (avoid conflicts with text inputs & open sheets)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open],[role=dialog]") || showSplash || callSheetTarget || resetSheetOpen) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.code === "Space" && screen === "radio" && tag !== "button") {
        e.preventDefault();
        toggleSharedPlay();
      } else if (e.key === "Escape") {
        if (screen === "review" && !retrying && !isPrivateSending) {
          setConfirmDiscard(true);
        } else if (screen === "record") {
          document.querySelector<HTMLButtonElement>("[data-record-back]")?.click();
        } else if (screen === "radio") {
          navigateTo(activeActor === "dadi" ? "dadi-home" : "ghar", "back");
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeActor,
    draft,
    isPrivateSending,
    retrying,
    callSheetTarget,
    navigateTo,
    resetSheetOpen,
    screen,
    showSplash,
    toggleSharedPlay,
  ]);

  const discardDraft = () => {
    setConfirmDiscard(false);
    pendingShareReqRef.current = null;
    if (draft?.audioUrl) URL.revokeObjectURL(draft.audioUrl);
    setDraft(null);
    navigateTo("record", "back");
  };

  const handleRetryTranscribe = async () => {
    if (!draft?.blob || retryRef.current) return;
    const controller = new AbortController();
    retryRef.current = controller;
    setRetrying(true);
    setDraft({ ...draft, transcribeError: undefined });
    const result = await transcribeClip(draft.blob, draft.languageCode, controller.signal);
    if (controller.signal.aborted) return;
    retryRef.current = null;
    setRetrying(false);
    setDraft(prev => prev?.blob === draft.blob ? { ...prev, ...result } : prev);
  };

  const clearPlayer = useCallback(() => {
    setClip(null);
    setClipExpanded(false);
    editionController.current?.abort();
    narrationReqSeqRef.current += 1;
    narrationQueueRef.current = null;
    failedNarrationChunkRef.current = null;
    autoplayRef.current = null;
    pauseSharedAudio();
    setIsGeneratingAudio(false);
    setDuration(0);
    setPendingLanguage(null);
    setRetryLanguage(null);
    setNarrationError(null);
    setNarrationAudioUrl(null);
    setOverrideAudioUrl(null);
    setActiveAudioKey(null);
    setActiveAudioSource("narration");
  }, [pauseSharedAudio]);

  const isPrivateMode = Boolean(
    privateFamily.enabled && privateFamily.family && privateFamily.session
  );

  const scopeKey = isPrivateMode && privateFamily.session && privateFamily.family
    ? `private:${privateFamily.session.userId}:${privateFamily.family.id}`
    : "demo";

  // Synchronously clear stale private UI whenever account/family scope changes.
  useEffect(() => {
    const prev = prevScopeKeyRef.current;
    prevScopeKeyRef.current = scopeKey;
    if (prev !== scopeKey) {
      if (prev.startsWith("private:") && scopeKey === "demo") {
        resetPrivateToDemo();
      } else if (prev.startsWith("private:") && scopeKey.startsWith("private:")) {
        sessionScopeEpochRef.current += 1;
        pendingShareReqRef.current = null;
        editionController.current?.abort();
        retryRef.current?.abort();
        narrationReqSeqRef.current += 1;
        autoplayRef.current = null;
        editionCacheRef.current.clear();
        pauseSharedAudio();
        setNarrationAudioUrl(null);
        setActiveAudioSource("narration");
        for (const url of clips.current.values()) {
          if (url.startsWith("blob:")) URL.revokeObjectURL(url);
        }
        clips.current.clear();
        setClipVersion((v) => v + 1);
        for (const url of narrationCacheRef.current.values()) {
          URL.revokeObjectURL(url);
        }
        narrationCacheRef.current.clear();
        setSelectedPrivateNote(null);
        setSelectedPrivateNoteId(null);
        setReplyTargetPrivate(null);
        setPrivateAudioError(null);
        setDraft(null);
        setReplyParentNoteId(null);
        setScreen("ghar");
      } else if (prev === "demo" && scopeKey.startsWith("private:")) {
        sessionScopeEpochRef.current += 1;
        editionController.current?.abort();
        narrationReqSeqRef.current += 1;
        autoplayRef.current = null;
        pauseSharedAudio();
        setNarrationAudioUrl(null);
        setActiveAudioSource("narration");
        setSelectedPrivateNote(null);
        setSelectedPrivateNoteId(null);
        setReplyTargetPrivate(null);
        setPrivateAudioError(null);
      }
    }
  }, [scopeKey, resetPrivateToDemo, pauseSharedAudio, setReplyParentNoteId]);

  const activePrivateMember = isPrivateMode ? privateFamily.currentMember : null;
  const activeDisplayLocale: SupportedLocale = isPrivateMode
    ? (activePrivateMember?.preferred_locale ?? "en-IN")
    : (demoDisplayLocale ?? currentMember.locale);
  const activeListeningLocale: SupportedLocale = isPrivateMode
    ? activeDisplayLocale
    : (demoListeningLocale ?? activeDisplayLocale);
  const displayFamilyName = householdName(activeDemoFamily,activeDisplayLocale);
  const uiCatalog = getUiCatalog(activeDisplayLocale);
  const activeLangMeta = getLanguageMeta(activeDisplayLocale);
  const activeListeningMeta = getLanguageMeta(activeListeningLocale);
  // The active edition belongs to one note. A previous note's temporary choice must not follow it.
  const radioItemLocale = pendingLanguage ?? edition.languageCode;

  // Hydrate scoped demo language prefs on persona switch (never stores notes/private data).
  useEffect(() => {
    if (isPrivateMode) return;
    const loaded = loadLanguagePrefs(activeDemoFamilyId, activeActor, currentMember.locale);
    setDemoDisplayLocale(loaded.displayLocale);
    setDemoListeningLocale(loaded.listeningLocale);
    setDemoCaptureLocale(loaded.captureLocale);
  }, [isPrivateMode, activeDemoFamilyId, activeActor, currentMember.locale]);

  // Restore only a validated demo identity, below the splash and after hydration.
  const resumed = useRef(false);
  useEffect(()=>{
    if(!demoFamiliesEnabled || privateFamily.enabled || document.documentElement.hasAttribute("data-pihu-desktop") || location.port==="43172")return;
    try{if(!localStorage.getItem(welcomeKey) && !readSelection())setIntro(true)}catch{}
  },[demoFamiliesEnabled,privateFamily.enabled]);
  const canResume = demoFamiliesEnabled && !privateFamily.enabled && !isPrivateMode;
  useEffect(() => {
    if (resumed.current) return;
    resumed.current = true;
    if (!canResume) return;
    const saved = readSelection();
    if (!saved) return;
    const family = getDemoFamily(saved.family);
    const member = family.members[saved.actor];
    const seeded = homeNotes(family);
    const prefs = loadLanguagePrefs(saved.family, saved.actor, member.locale);
    setActiveDemoFamilyId(saved.family);
    setActiveActor(saved.actor);
    setNotes(seeded);
    setDemoMemories(family.createSeedMemories());
    setEdition(homeEdition(family, seeded, saved.actor, prefs.listeningLocale));
    setDemoDisplayLocale(prefs.displayLocale);
    setDemoListeningLocale(prefs.listeningLocale);
    setDemoCaptureLocale(prefs.captureLocale);
    setScreen(member.simpleView ? "dadi-home" : "ghar");
  }, [canResume]);

  // Keep <html lang> synced to the active reading language.
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = activeDisplayLocale;
    }
  }, [activeDisplayLocale]);

  const selectAppLanguage = useCallback(
    (next: SupportedLocale) => {
      if (isPrivateMode) {
        setToastMsg(
          next === "en-IN" || next === "hi-IN"
            ? uiCatalog.language.savedToast.replace("{lang}", getLanguageMeta(next).nativeName)
            : "Private family storage supports English and Hindi right now. Demo supports all 10 Indian languages."
        );
        return;
      }
      setDemoDisplayLocale(next);
      setDemoListeningLocale(next);
      setDemoCaptureLocale(next);
      clearPlayer();
      setEdition(homeEdition(activeDemoFamily, notes, activeActor, next));
      saveLanguagePrefs(activeDemoFamilyId, activeActor, {
        version: 1,
        displayLocale: next,
        listeningLocale: next,
        captureLocale: next,
      });
      setToastMsg(
        interpolate(getUiCatalog(next).language.savedToast, {
          lang: getLanguageMeta(next).nativeName,
        })
      );
    },
    [isPrivateMode, activeDemoFamily, activeDemoFamilyId, activeActor, notes, uiCatalog.language.savedToast, clearPlayer]
  );
  const activeDisplayName = isPrivateMode
    ? (activePrivateMember?.display_name ?? "Family")
    : currentMember.name;
  const activeAvatarMember: FamilyMember = isPrivateMode
    ? {
        ...(SHARMA_MEMBERS[activePrivateMember?.avatar_key ?? "rohan"] ?? SHARMA_MEMBERS.rohan),
        name: activeDisplayName,
        hindiName: activeDisplayName,
        role: activePrivateMember?.relationship ?? "Member",
        locale: activeDisplayLocale,
        simpleView: Boolean(activePrivateMember?.simple_view),
      }
    : currentMember;

  const mapPrivateNote = useCallback(
    (privNote: PrivateNoteRow): FamilyNote => {
      const sender = privateFamily.members.find((m) => m.user_id === privNote.sender_id);
      const recip = privateFamily.members.find((m) => m.user_id === privNote.recipient_id);
      return {
        id: privNote.id,
        familyId: privNote.family_id,
        authorId: sender?.avatar_key ?? "rohan",
        authorName: sender?.display_name ?? "Family",
        recipientId: recip?.avatar_key,
        locale: privNote.source_locale,
        transcript: privNote.transcript,
        originalTranscript: privNote.original_transcript ?? undefined,
        edited: privNote.edited,
        durationSec: privNote.duration_sec,
        createdAt: privNote.created_at,
        parentNoteId: privNote.parent_note_id ?? undefined,
        isSample: false,
        source: privNote.source_type,
        summaryLine:
          privNote.transcript.length > 56
            ? privNote.transcript.slice(0, 56).trim() + "…"
            : privNote.transcript,
        clientRequestId: privNote.client_request_id,
      };
    },
    [privateFamily.members]
  );

  const showEdition = async (source: FamilyNote, target: SupportedLocale, listen = false) => {
    clearPlayer();
    const owner = narrationReqSeqRef.current;
    const ready = (item: StoredEdition) => {
      setEdition(item);
      if (listen && owner === narrationReqSeqRef.current) narrateEdition(item);
    };
    const scopeEpoch = sessionScopeEpochRef.current;
    // Use explicit active mode — NEVER treat Chatterjee or Iyer demo notes as private!
    const isPrivateSource = isPrivateMode;
    let selected: { key: string; request: { familyId: string; targetLanguage: SupportedLocale; notes: Array<{ id: string; authorId: ActorId; authorName: string; locale: SupportedLocale; transcript: string; createdAt: string }> } };
    try {
      if (isPrivateSource) {
        if (!privateFamily.enabled || !privateFamily.family || !privateFamily.session) {
          throw new Error("Note unavailable");
        }
        selected = selectPrivateEdition(
          source,
          privateFamily.session.userId,
          privateFamily.family.id,
          target
        );
      } else {
        // Strict exact-household match: unknown or foreign familyId fails closed!
        if (source.familyId !== activeDemoFamilyId) {
          throw new Error("Note unavailable");
        }
        selected = selectEdition(source, activeActor, target, activeDemoFamilyId);
      }
    } catch {
      setToastMsg(target === "hi-IN" ? "यह संदेश अभी उपलब्ध नहीं है।" : "This update is not available right now.");
      if (isPrivateSource) {
        // Never render reviewedEdition or cached fallback on private selection/access rejection.
        setSelectedPrivateNote(null);
        setSelectedPrivateNoteId(null);
        setEdition(createInitialSampleEdition());
      } else if (source.familyId === activeDemoFamilyId) {
        setEdition(reviewedEdition(source));
      }
      return;
    }
    const { key, request } = selected;
    const prepared = !isPrivateSource && greetingEdition(activeDemoFamily,source,target);
    if (prepared) {
      ready(prepared);
      setPendingLanguage(null);
      setRetryLanguage(null);
      return;
    }
    const localEd = !isPrivateSource && openingMessage(activeDemoFamily, source, target);
    if (localEd) {
      ready(localEd);
      setPendingLanguage(null);
      setRetryLanguage(null);
      setAnnouncement(
        `${activeDemoFamily.name} radio ready in ${getLanguageMeta(target).englishName}.`
      );
      return;
    }
    // Secondary demo senders also have approved native text. A same-language
    // Listen should not need a network round-trip through the editor.
    if (!isPrivateSource && source.isSample && !source.edited && source.locale === target) {
      ready(reviewedEdition(source));
      setPendingLanguage(null);
      setRetryLanguage(null);
      return;
    }
    const controller = new AbortController();
    editionController.current = controller;
    const cached = editionCacheRef.current.get(key);
    if (cached) {
      ready(cached);
      return;
    }
    setPendingLanguage(target);
    setEdition(reviewedEdition(source));
    try {
      // Load validation alongside the request, keeping Zod off the initial Ghar bundle.
      const [res, { StoredEditionSchema }] = await Promise.all([
        fetch("/api/edition", {
          method: "POST", headers: { "Content-Type": "application/json" },
          signal: controller.signal, body: JSON.stringify(request),
        }),
        import("@/lib/contracts"),
      ]);
      const next = StoredEditionSchema.parse(await res.json());
      if (controller.signal.aborted || scopeEpoch !== sessionScopeEpochRef.current) return;
      if (!res.ok || next.familyId !== source.familyId || next.sourceIds.length !== 1 ||
          next.sourceIds[0] !== source.id || next.languageCode !== target) {
        throw new Error("Unmatched edition");
      }
      next.speakerId = source.authorId;
      next.speaker = isPrivateSource
        ? source.authorName
        : (target === "hi-IN" ? activeDemoMembers[source.authorId].hindiName : source.authorName);
      editionCacheRef.current.set(key, next);
      ready(next);
      setAnnouncement(target === "hi-IN" ? "खबरें तैयार हैं।" : "Family radio ready.");
    } catch {
      if (controller.signal.aborted || scopeEpoch !== sessionScopeEpochRef.current) return;
      setRetryLanguage(target);
    } finally {
      if (!controller.signal.aborted && scopeEpoch === sessionScopeEpochRef.current) setPendingLanguage(null);
    }
  };



  const handleSharePrivate = async (editedTranscript: string, recipientUserId: string) => {
    if (!draft || sending.current || retryRef.current || !privateFamily.session || !privateFamily.family) return;
    const lockedParentId = replyTargetPrivate?.parentNoteId ?? replyParentNoteId ?? undefined;
    const lockedRecipientId = replyTargetPrivate?.recipientUserId ?? recipientUserId;
    const targetMember = resolvePrivateRecipientByUuid(
      privateFamily.members,
      privateFamily.session.userId,
      lockedRecipientId
    );
    if (!targetMember) {
      setToastMsg("Please choose a valid family member before sharing.");
      return;
    }
    if (lockedParentId) {
      const parentInInbox = privateFamily.notes.some((n) => n.id === lockedParentId);
      const parentFreshOptimistic =
        privateFamily.inboxSyncVersion <= selectedPrivateSyncVersion &&
        selectedPrivateNote?.id === lockedParentId;
      if (!parentInInbox && !parentFreshOptimistic) {
        setToastMsg("This update is no longer available to reply to.");
        return;
      }
    }

    const signature = JSON.stringify([
      privateFamily.family.id,
      targetMember.user_id,
      lockedParentId ?? null,
      draft.source,
      editedTranscript,
    ]);
    const requestId =
      pendingShareReqRef.current?.signature === signature
        ? pendingShareReqRef.current.requestId
        : crypto.randomUUID();
    pendingShareReqRef.current = { signature, requestId };

    sending.current = true;
    setIsPrivateSending(true);
    setToastMsg("Sending…");
    const scopeEpoch = sessionScopeEpochRef.current;
    try {
      const resolvedLocale: SupportedLocale = resolveNoteSourceLocale(
        editedTranscript,
        draft.languageCode
      );

      const res = await privateFamily.sendPrivateNote({
        recipientId: targetMember.user_id,
        transcript: editedTranscript,
        originalTranscript: draft.originalTranscript || editedTranscript,
        edited: Boolean(draft.originalTranscript) && editedTranscript !== draft.originalTranscript,
        refined: Boolean(draft.originalTranscript && editedTranscript !== draft.originalTranscript),
        sourceLocale: resolvedLocale,
        sourceType: draft.source === "live-mic" ? "live-mic" : "typed",
        durationSec: draft.durationSec,
        parentNoteId: lockedParentId,
        blob: draft.blob ?? undefined,
        clientRequestId: requestId,
      });

      if (scopeEpoch !== sessionScopeEpochRef.current) return;
      if (!res.ok) {
        setToastMsg(res.error ?? "Couldn’t send. Try again.");
        return;
      }

      pendingShareReqRef.current = null;
      if (draft.audioUrl && res.note.audio_object_path) {
        clips.current.set(res.note.id, draft.audioUrl);
        setClipVersion((v) => v + 1);
      }
      const savedNote = mapPrivateNote(res.note);
      setSelectedPrivateNote(res.note);
      setSelectedPrivateNoteId(res.note.id);
      setSelectedPrivateSyncVersion(privateFamily.inboxSyncVersion);
      setPrivateAudioError(null);
      setDraft(null);
      setReplyParentNoteId(null);
      setReplyTargetPrivate(null);
      setToastMsg(`Shared with ${targetMember.display_name}`);
      setAnnouncement(`Shared with ${targetMember.display_name}.`);
      navigateTo("radio", "forward");
      void showEdition(savedNote, activeDisplayLocale);
    } catch {
      if (scopeEpoch === sessionScopeEpochRef.current) {
        setToastMsg("Couldn’t send. Try again.");
      }
    } finally {
      if (scopeEpoch === sessionScopeEpochRef.current) {
        sending.current = false;
        setIsPrivateSending(false);
      } else {
        sending.current = false;
      }
    }
  };

  const handleShareNote = (
    editedTranscript: string,
    recipientId: ActorId,
    saveToYaadein: boolean = false
  ) => {
    if (
      !draft ||
      sending.current ||
      retryRef.current ||
      activeActor === recipientId ||
      (callRecipient !== null && recipientId !== callRecipient) ||
      !activeDemoMemberIds.includes(recipientId) ||
      !activeDemoMembers[recipientId]
    ) {
      return;
    }
    sending.current = true;
    const reqId = crypto.randomUUID();
    const resolvedLocale: SupportedLocale = resolveNoteSourceLocale(
      editedTranscript,
      draft.languageCode
    );

    const nowIso = new Date().toISOString();
    const newNote: FamilyNote = {
      id: crypto.randomUUID(),
      familyId: activeDemoFamilyId,
      authorId: activeActor,
      authorName: activeDemoMembers[activeActor]?.name ?? currentMember.name,
      recipientId,
      locale: resolvedLocale,
      transcript: editedTranscript,
      originalTranscript: draft.originalTranscript || editedTranscript,
      edited: Boolean(draft.originalTranscript) && editedTranscript !== draft.originalTranscript,
      durationSec: draft.durationSec,
      createdAt: nowIso,
      parentNoteId: replyParentNoteId ?? undefined,
      isSample: false,
      source: draft.source,
      summaryLine: editedTranscript.length > 56 ? editedTranscript.slice(0, 56).trim() + "…" : editedTranscript,
      clientRequestId: reqId,
    };
    if (draft.audioUrl) clips.current.set(newNote.id, draft.audioUrl);
    const seedIds = new Set(homeNotes(activeDemoFamily).map((s) => s.id));
    const retained = notes.filter((n) => !seedIds.has(n.id)).slice(0, 11);
    retained.push(...notes.filter((n) => seedIds.has(n.id)));
    for (const expired of notes.filter((n) => !retained.includes(n))) {
      const url = clips.current.get(expired.id);
      if (url) URL.revokeObjectURL(url);
      clips.current.delete(expired.id);
    }
    setNotes([newNote, ...retained]);
    if (saveToYaadein && !isPrivateMode) {
      const targetName = activeDemoMembers[recipientId]?.name ?? "Family";
      const linkedMemory: YaadeinMemory = {
        id: `mem-${newNote.id}`,
        familyId: activeDemoFamilyId,
        kind: draft.audioUrl ? "voice" : "document",
        provenance: draft.source === "live-mic" ? "live-provider" : "manual",
        title: `${currentMember.name}’s reply`,
        approvedText: editedTranscript,
        originalText: draft.originalTranscript || undefined,
        textChecked: true,
        pageLocale: resolvedLocale,
        locale: resolvedLocale,
        confirmedDate: null,
        storytellerId: activeActor,
        storytellerName: currentMember.name,
        storytellerAvatar: activeActor,
        recipientId,
        recipientName: targetName,
        originalAudioUrl: draft.audioUrl ?? undefined,
        originalAudioDurationSec: draft.audioUrl ? draft.durationSec : undefined,
        sourceNoteId: newNote.id,
        parentNoteId: newNote.parentNoteId,
        resurfaceEnabled: false,
        hiddenForDate: null,
        savedAt: nowIso,
        isSample: false,
        clientOpId: `op-${reqId}`,
        consentOwnerId: activeActor,
        consentAt: nowIso,
      };
      setDemoMemories((prev) =>
        prev.some((m) => m.clientOpId === linkedMemory.clientOpId)
          ? prev
          : [linkedMemory, ...prev]
      );
    }
    setDraft(null);
    setReplyParentNoteId(null);
    editionCacheRef.current.clear();
    setAnnouncement(
      activeActor === "dadi"
        ? saveToYaadein ? "जवाब भेजा और यादों में सहेजा गया" : "जवाब इस टैब में है"
        : saveToYaadein ? "Sent and saved to Yaadein" : "Added to this demo tab"
    );
    navigateTo("radio", "forward");
    void showEdition(newNote, activeListeningLocale);
  };

  const inbox = visibleNotes(notes, activeActor, activeDemoFamilyId);
  const demoLatestNote = inbox.find(n => n.id === edition.sourceIds[0]);

  const evictPrivateNoteState = useCallback(
    (noteId: string) => {
      editionController.current?.abort();
      narrationReqSeqRef.current += 1;
      autoplayRef.current = null;
      pauseSharedAudio();
      setIsGeneratingAudio(false);
      setDuration(0);
      setCurrentTime(0);
      setIsCompleted(false);
      setMiniDismissed(true);
      setPendingLanguage(null);
      setRetryLanguage(null);
      setNarrationError(null);
      setNarrationAudioUrl(null);
      setActiveAudioSource("narration");

      const cachedClip = clips.current.get(noteId);
      if (cachedClip) {
        if (cachedClip.startsWith("blob:")) URL.revokeObjectURL(cachedClip);
        clips.current.delete(noteId);
        setClipVersion((v) => v + 1);
      }
      for (const key of Array.from(editionCacheRef.current.keys())) {
        if (key.includes(noteId)) editionCacheRef.current.delete(key);
      }
      for (const [key, url] of Array.from(narrationCacheRef.current.entries())) {
        if (key.includes(noteId)) {
          URL.revokeObjectURL(url);
          narrationCacheRef.current.delete(key);
        }
      }
      setSelectedPrivateNote((prev) => (prev?.id === noteId ? null : prev));
      setSelectedPrivateNoteId((prev) => (prev === noteId ? null : prev));
      setPrivateAudioError(null);
      setReplyTargetPrivate((prev) => (prev?.parentNoteId === noteId ? null : prev));
      setParentId((prev) => (prev === noteId ? null : prev));
      setEdition(createInitialSampleEdition());
    },
    [pauseSharedAudio]
  );

  // Reconcile selected private note against authoritative inbox refreshes.
  // Skips transient network failures (inboxSyncVersion does not advance)
  // and keeps freshly sent optimistic notes until a newer sync completes.
  // Evicts immediately when a newer successful page omits the selected note —
  // even on a full 50-note page, since a full page cannot prove whether a
  // missing note was withdrawn or simply paged out.
  useEffect(() => {
    if (!isPrivateMode || !selectedPrivateNoteId) return;
    if (privateFamily.inboxSyncVersion <= selectedPrivateSyncVersion) return;

    const fresh = privateFamily.notes.find((n) => n.id === selectedPrivateNoteId);
    if (fresh) {
      setSelectedPrivateNote(fresh);
      setSelectedPrivateSyncVersion(privateFamily.inboxSyncVersion);
      return;
    }

    evictPrivateNoteState(selectedPrivateNoteId);
    if (screen === "radio") {
      setScreen("ghar");
    }
    setToastMsg(
      privateFamily.inboxHasMore
        ? activeDisplayLocale === "hi-IN"
          ? "ताज़ा करने पर यह संदेश अभी सूची में नहीं दिखा। इनबॉक्स से फिर चुनें।"
          : "Selection cleared after refresh. Open an update from your inbox."
        : activeDisplayLocale === "hi-IN"
          ? "यह संदेश अब उपलब्ध नहीं है।"
          : "This update is no longer available."
    );
  }, [
    isPrivateMode,
    selectedPrivateNoteId,
    selectedPrivateSyncVersion,
    privateFamily.inboxSyncVersion,
    privateFamily.notes,
    privateFamily.inboxHasMore,
    evictPrivateNoteState,
    screen,
    activeDisplayLocale,
  ]);

  const activePrivateNote: PrivateNoteRow | null = (() => {
    if (!isPrivateMode || !privateFamily.session || !privateFamily.family) return null;
    if (!selectedPrivateNoteId) return null;
    const inInbox = privateFamily.notes.find((n) => n.id === selectedPrivateNoteId);
    const syncedSinceSelection =
      privateFamily.inboxSyncVersion > selectedPrivateSyncVersion;
    const candidate =
      inInbox ??
      (syncedSinceSelection
        ? null
        : selectedPrivateNote?.id === selectedPrivateNoteId
          ? selectedPrivateNote
          : null);
    if (!candidate) return null;
    if (
      !isAuthorisedPrivateNote(
        candidate,
        privateFamily.session.userId,
        privateFamily.family.id,
        privateFamily.members
      )
    ) {
      return null;
    }
    return candidate;
  })();

  const activePrivateMapped = activePrivateNote ? mapPrivateNote(activePrivateNote) : undefined;
  const latestNote = isPrivateMode ? activePrivateMapped : demoLatestNote;

  const recipient = !isPrivateMode && demoLatestNote ? otherPerson(demoLatestNote, activeActor) : undefined;
  const demoContact = recipient && activeDemoMemberIds.includes(recipient) ? activeDemoMembers[recipient] : undefined;
  const privateCounterpartMember =
    isPrivateMode && activePrivateNote && privateFamily.session
      ? privateFamily.members.find(
          (m) =>
            m.user_id ===
            (activePrivateNote.sender_id === privateFamily.session!.userId
              ? activePrivateNote.recipient_id
              : activePrivateNote.sender_id)
        ) ?? null
      : null;
  const contactName = isPrivateMode
    ? (privateCounterpartMember?.display_name ?? null)
    : (demoContact?.name ?? null);
  const contactAvatarMember = isPrivateMode
    ? (privateCounterpartMember
        ? {
            ...(SHARMA_MEMBERS[privateCounterpartMember.avatar_key] ?? SHARMA_MEMBERS.rohan),
            name: privateCounterpartMember.display_name,
            hindiName: privateCounterpartMember.display_name,
            role: privateCounterpartMember.relationship,
          }
        : null)
    : (demoContact || null);

  const replyParent = !isPrivateMode ? inbox.find(n => n.id === replyParentNoteId) : undefined;
  const replyToMember: FamilyMember | undefined = isPrivateMode
    ? (replyTargetPrivate
        ? {
            ...(SHARMA_MEMBERS[replyTargetPrivate.recipientAvatar] ?? SHARMA_MEMBERS.rohan),
            name: replyTargetPrivate.recipientName,
            hindiName: replyTargetPrivate.recipientName,
          }
        : undefined)
    : callRecipient ? activeDemoMembers[callRecipient] : (replyParent && activeDemoMemberIds.includes(replyParent.authorId) ? activeDemoMembers[replyParent.authorId] : undefined);
  const received = isPrivateMode ? [] : incomingNotes(activeDemoFamily,notes,activeActor);
  const incoming = received[0];
  const sender = incoming && activeDemoMembers[incoming.authorId];
  const senderLabel = sender && (activeDisplayLocale === activeDemoFamily.primaryIndicLocale ? sender.hindiName : sender.name);
  const homeCopy = gharLabels(activeDisplayLocale);
  const railNote = !isPrivateMode && (screen==="ghar" || screen==="dadi-home") ? incoming : latestNote;
  const incomingText = incoming && homeEdition(activeDemoFamily, notes, activeActor, activeDisplayLocale).headline;

  const loadPrivateSignedAudio = useCallback(
    (noteId: string) => {
      const epoch = sessionScopeEpochRef.current;
      setPrivateAudioError(null);
      void privateFamily.fetchSignedAudioUrl(noteId).then((url) => {
        if (epoch !== sessionScopeEpochRef.current) return;
        if (selectedPrivateNoteIdRef.current !== noteId) return;
        if (url) {
          clips.current.set(noteId, url);
          setClipVersion((v) => v + 1);
          setPrivateAudioError(null);
        } else {
          clips.current.delete(noteId);
          setClipVersion((v) => v + 1);
          setPrivateAudioError(
            activeDisplayLocale === "hi-IN"
              ? "असली रिकॉर्डिंग अभी लोड नहीं हो पाई।"
              : "Couldn’t load the original recording right now."
          );
        }
      });
    },
    [privateFamily, activeDisplayLocale]
  );

  const openNote = (note: FamilyNote, listen = false) => {
    setOpened(prev=>new Set(prev).add(readKey(note)));
    navigateTo("radio", "forward");
    if (!clip && activeAudioUrl && latestNote?.id === note.id && edition.sourceIds.length === 1 &&
        edition.sourceIds[0] === note.id && edition.languageCode === activeListeningLocale) {
      if (listen && !isPlaying) toggleSharedPlay();
      return;
    }
    void showEdition(note, activeListeningLocale, listen);
  };

  const openPrivateNote = (privNote: PrivateNoteRow) => {
    if (!privateFamily.session || !privateFamily.family) return;
    if (
      !isAuthorisedPrivateNote(
        privNote,
        privateFamily.session.userId,
        privateFamily.family.id,
        privateFamily.members
      )
    ) {
      setToastMsg("This update is not available.");
      return;
    }
    const mapped = mapPrivateNote(privNote);
    setSelectedPrivateNote(privNote);
    setSelectedPrivateNoteId(privNote.id);
    setSelectedPrivateSyncVersion(privateFamily.inboxSyncVersion);
    setPrivateAudioError(null);
    if (privNote.recipient_id === privateFamily.session.userId && !privNote.read_at) {
      void privateFamily.markNoteRead(privNote.id);
    }
    navigateTo("radio", "forward");
    void showEdition(mapped, activeDisplayLocale);
    if (privNote.audio_object_path) {
      loadPrivateSignedAudio(privNote.id);
    }
  };

  // Only an explicit Listen action authorizes synthesis. Opening Radio,
  // switching language and navigating from a tour remain silent.
  const listenFromHome = () => {
    if (isPrivateMode || !incoming) { openSelected(); return; }
    if (isGeneratingAudio || pendingLanguage) return;
    openNote(incoming, true);
  };

  const openSelected = () => {
    if (clip) clearPlayer();
    if (isPrivateMode) {
      if (activePrivateNote) {
        openPrivateNote(activePrivateNote);
      } else {
        setReplyParentNoteId(null);
        setReplyTargetPrivate(null);
        navigateTo("record", "forward");
      }
      return;
    }
    if ((screen==="ghar" || screen==="dadi-home") && incoming) {
      if (incoming.id !== latestNote?.id) return openNote(incoming);
      setOpened(prev=>new Set(prev).add(readKey(incoming)));
    }
    if (
      latestNote &&
      (edition.languageCode !== activeListeningLocale ||
        !edition.sourceIds.includes(latestNote.id) ||
        (edition.noteTextFallback && !pendingLanguage && !retryLanguage && !activeAudioUrl))
    ) {
      openNote(latestNote);
    } else {
      navigateTo("radio", "forward");
    }
  };

  const switchDemoFamily = (nextId: HomeId, forceDiscard = false, created?:Home, resetting = false, viewer?:ActorId) => {
    if (nextId === activeDemoFamilyId) {
      setFamilySheetOpen(false);
      return;
    }
    if (!forceDiscard && draft && (draft.transcript.trim() || draft.blob)) {
      setFamilySheetOpen(false);
      setPendingSwitchFamilyId(nextId);
      return;
    }
    // Synchronously save current household snapshot & claim a fresh generation.
    if (!resetting) demoSnapshotsRef.current.set(activeDemoFamilyId, {
      notes,
      demoMemories,
      reminders,
      activeActor,
      edition,
    });
    sessionScopeEpochRef.current += 1;
    clearPlayer();
    setSaathiSheetOpen(false);
    setPendingSaathiProposal(null);
    setSaathiContact(null);
    setSaathiStopSignal((n) => n + 1);
    setCallsDecision(null);
    setCallsHandoff(null);
    setFocusedReminderId(null);
    setSelectedMemoryId(null);
    setYaadeinDetailFromGhar(false);
    setReplyParentNoteId(null);
    setReplyTargetPrivate(null);
    setDraft(null);
    setPreviewReminder(null);
    setCallSheetTarget(null);
    saathiHistoryRef.current = [];
    setFamilySheetOpen(false);
    setPendingSwitchFamilyId(null);

    const nextFam = created ?? homes.find(h=>h.id===nextId) ?? getDemoFamily(nextId as DemoFamilyId);
    const snap = demoSnapshotsRef.current.get(nextId);
    const nextNotes = snap?.notes ?? homeNotes(nextFam);
    const nextMems = snap?.demoMemories ?? nextFam.createSeedMemories();
    const nextRems = snap?.reminders ?? [];
    const nextActor = viewer ?? (
      !resetting && snap?.activeActor && nextFam.memberIds.includes(snap.activeActor)
        ? snap.activeActor
        : nextFam.defaultViewer);
    const nextPrefs = loadLanguagePrefs(nextId, nextActor, nextFam.members[nextActor].locale);
    const nextEd =
      homeEdition(nextFam,nextNotes,nextActor,nextPrefs.listeningLocale);

    if (canResume && !resetting) rememberSelection(nextId, nextActor);
    setActiveDemoFamilyId(nextId);
    setNotes(nextNotes);
    setDemoMemories(nextMems);
    setReminders(nextRems);
    setActiveActor(nextActor);
    setDemoDisplayLocale(nextPrefs.displayLocale);
    setDemoListeningLocale(nextPrefs.listeningLocale);
    setDemoCaptureLocale(nextPrefs.captureLocale);
    setEdition(nextEd);
    setScreen(nextFam.members[nextActor]?.simpleView ? "dadi-home" : "ghar");
    const switched=householdName(nextFam,nextPrefs.displayLocale)+" · "+placeLabel(nextFam.cities,nextPrefs.displayLocale);
    setAnnouncement(switched);
    setToastMsg(switched);
  };

  const changeActor = (actor: ActorId) => {
    if (!isPrivateMode && !activeDemoMemberIds.includes(actor)) return;
    const nextMember = activeDemoMembers[actor];
    if (!isPrivateMode && !nextMember) return;
    clearPlayer();
    setReplyParentNoteId(null);
    const targetLocale = loadLanguagePrefs(activeDemoFamilyId, actor, nextMember.locale).listeningLocale;
    setEdition(homeEdition(activeDemoFamily,notes,actor,targetLocale));
    if (canResume) rememberSelection(activeDemoFamilyId, actor);
    setPreviewReminder(null);
    setCallSheetTarget(null);
    setActiveActor(actor);
    setCallsHandoff(null);
    setFocusedReminderId(null);
    setSaathiSheetOpen(false);
    setPendingSaathiProposal(null);
    setCallsDecision(null);
    saathiHistoryRef.current = [];
    setSaathiStopSignal((n) => n + 1);
    if (callsAudioTokenRef.current > 0 || activeAudioKey?.startsWith("calls:")) {
      narrationReqSeqRef.current += 1;
      callsAudioTokenRef.current += 1;
      setPendingCallsAudioToken(null);
      if (activeAudioKey?.startsWith("calls:")) {
        clearPlayer();
      }
    }
    setToastMsg(null);
    navigateTo(nextMember.simpleView ? "dadi-home" : "ghar", "tab");
  };

  const handleNav = (tab: NavTab) => {
    if (tab === "ghar") {
      navigateTo(currentMember.simpleView ? "dadi-home" : "ghar", "tab");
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

  const confirmResetSampleData = () => {
    clearLanguagePrefs(activeDemoFamilyId);
    for(const id of activeDemoMemberIds){
      try{localStorage.removeItem(pihuKey(activeDemoFamilyId,id));localStorage.removeItem(prefKey(pihuKey(activeDemoFamilyId,id)))}catch{}
    }
    perch.reload();
    setFloating(null);
    companionWindow.host?.close();
    demoSnapshotsRef.current.delete(activeDemoFamilyId);
    setDemoDisplayLocale(null);
    setDemoListeningLocale(null);
    setDemoCaptureLocale(null);
    sessionScopeEpochRef.current += 1;
    clearPlayer();
    const toRevoke = new Set<string>();
    const activeNoteIds = new Set(notes.map((n) => n.id));
    for (const [id, url] of clips.current.entries()) {
      if (activeNoteIds.has(id) && url.startsWith("blob:")) {
        toRevoke.add(url);
        clips.current.delete(id);
      }
    }
    setClipVersion((v) => v + 1);
    for (const url of narrationCacheRef.current.values()) {
      if (url.startsWith("blob:")) toRevoke.add(url);
    }
    narrationCacheRef.current.clear();
    for (const mem of demoMemories) {
      if (mem.imageUrl?.startsWith("blob:")) toRevoke.add(mem.imageUrl);
      if (mem.originalAudioUrl?.startsWith("blob:")) toRevoke.add(mem.originalAudioUrl);
    }
    if (draft?.audioUrl?.startsWith("blob:")) toRevoke.add(draft.audioUrl);
    for (const url of toRevoke) URL.revokeObjectURL(url);

    editionCacheRef.current.clear();
    setDemoMemories(activeDemoFamily.createSeedMemories());
    setSelectedMemoryId(null);
    setYaadeinPreset(undefined);
    setReminders([]);
    setCallsHandoff(null);
    setFocusedReminderId(null);
    setSaathiSheetOpen(false);
    setPendingSaathiProposal(null);
    setCallsDecision(null);
    saathiHistoryRef.current = [];
    setSaathiStopSignal((n) => n + 1);
    setPendingCallsAudioToken(null);
    callsAudioTokenRef.current += 1;
    setDraft(null);
    const resetNotes=homeNotes(activeDemoFamily);
    setNotes(resetNotes);
    setOpened(prev=>new Set([...prev].filter(k=>!k.startsWith(activeDemoFamilyId+"/"))));
    setEdition(homeEdition(activeDemoFamily,resetNotes,activeDemoFamily.defaultViewer,activeDemoFamily.members[activeDemoFamily.defaultViewer].locale));
    setReplyParentNoteId(null);
    setPreviewReminder(null);
    setCallSheetTarget(null);
    setActiveActor("rohan");
    setResetSheetOpen(false);
    if (canResume) forgetSelection();
    if (activeDemoFamilyId !== DEFAULT_DEMO_FAMILY_ID) {
      switchDemoFamily(DEFAULT_DEMO_FAMILY_ID, true, undefined, true);
    }
    setToastMsg("Sample family reset");
    navigateTo("ghar", "tab");
  };

  const [laterPrompt, leaveNote, remindLater, callbackText] = callNext[activeDisplayLocale];
  const openDemoCall = (name: string, id: ActorId, question?: string) => {
    if (isPrivateMode || id === activeActor || !activeDemoMemberIds.includes(id)) return;
    setCallSheetTarget({ name, id, question: question?.trim() });
  };

  const continueCall = (action: "note" | "reminder") => {
    if (!callSheetTarget || isPrivateMode || draft) return;
    const { id, question } = callSheetTarget;
    if (id === activeActor || !activeDemoMemberIds.includes(id)) return;
    clearPlayer();
    setPreviewReminder(null);
    setCallSheetTarget(null);
    setFocusedReminderId(null);
    setSaathiStopSignal(n => n + 1);
    if (action === "reminder") {
      setPreviewReminder(id);
      navigateTo("calls", "forward");
      return;
    }
    const text = question || callbackText;
    setParentId(null);
    setCallRecipient(id);
    sending.current = false;
    setDraft({
      blob: null, audioUrl: null, mimeType: "text/plain", durationSec: 0,
      transcript: text, originalTranscript: text, languageCode: activeDisplayLocale,
      source: "typed", isLiveTranscript: false,
    });
    navigateTo("review", "forward");
  };

  const showBottomNav =
    screen === "ghar" ||
    screen === "yaadein" ||
    screen === "calls" ||
    screen === "family";

  const showMiniPlayer =
    showBottomNav && Boolean(activeAudioUrl) && !miniDismissed;

  const playingClip = clip && activeAudioKey === clip.key ? clip : null;
  const clipMember = playingClip?.actor && playingClip.actor !== "family-radio"
    ? activeDemoMembers[playingClip.actor] : undefined;
  const clipLabel = playingClip ? [
    playingClip.key.startsWith("calls:") ? uiCatalog.nav.calls : uiCatalog.nav.yaadein,
    clipMember?.name, getLanguageMeta(playingClip.language).nativeName,
    playingClip.original ? uiCatalog.common.originalRecording : uiCatalog.common.aiNarration
  ].filter(Boolean).join(" · ") : "";
  const playbackControls = (
    <div style={{display:"grid",gap:8}}>
      {playbackDuration > 0 && <progress aria-label={playbackLabels(activeDisplayLocale).seek} style={{width:"100%"}} max={playbackDuration} value={currentTime} />}
      <button className="apna-simple-btn primary elder-player" onClick={toggleSharedPlay}>
        {isPlaying ? "Ⅱ " : "▶ "}{isPlaying ? reading[activeDisplayLocale].pause : reading[activeDisplayLocale].listen} · {Math.floor(currentTime)}s
      </button>
      <button className="apna-btn-secondary" data-testid="stop-source" onClick={clearPlayer}>
        ■ {playbackLabels(activeDisplayLocale).stop}
      </button>
    </div>
  );

  const activeNavTab: NavTab =
    screen === "yaadein" || screen === "calls" || screen === "family"
      ? screen
      : "ghar";

  const editionSpeakerMember: FamilyMember = isPrivateMode
    ? (() => {
        const sender = activePrivateNote
          ? privateFamily.members.find((m) => m.user_id === activePrivateNote.sender_id)
          : null;
        const base = SHARMA_MEMBERS[sender?.avatar_key ?? edition.speakerId ?? "rohan"] ?? SHARMA_MEMBERS.rohan;
        const name = sender?.display_name ?? activePrivateMapped?.authorName ?? "Family";
        return {
          ...base,
          name,
          hindiName: name,
          role: sender?.relationship ?? "Family",
        };
      })()
    : ((edition.speakerId && activeDemoMemberIds.includes(edition.speakerId) ? activeDemoMembers[edition.speakerId] : undefined) ??
        activeDemoMemberIds
          .map((id) => activeDemoMembers[id])
          .find(
            (m) =>
              m.name.toLowerCase() === edition.speaker.toLowerCase() ||
              m.hindiName === edition.speaker
          ) ??
        currentMember);

  const hasMatchingOriginalAudio = Boolean(latestNote && latestOriginalUrl);
  const heroSubtitle = isPrivateMode
    ? (activePrivateMapped?.summaryLine ?? "")
    : (edition.headline || latestNote?.summaryLine || "");

  const canReplyToCurrent = isPrivateMode
    ? Boolean(
        privateFamily.session &&
          privateFamily.family &&
          canReplyToPrivateNote(
            activePrivateNote,
            privateFamily.session.userId,
            privateFamily.family.id,
            privateFamily.members
          )
      )
    : Boolean(latestNote && latestNote.authorId !== activeActor);

  const callStarter = isPrivateMode
    ? resolveCallStarter({
        note: activePrivateMapped,
        edition:
          activePrivateMapped && edition.sourceIds[0] === activePrivateMapped.id
            ? edition
            : activePrivateMapped
              ? reviewedEdition(activePrivateMapped)
              : createInitialSampleEdition(),
        viewerId: activeAvatarMember.id,
        targetLanguage: activeDisplayLocale,
      })
    : resolveCallStarter({
        note: latestNote,
        edition,
        viewerId: activeActor,
        targetLanguage: activeDisplayLocale,
        members: activeDemoMembers,
        allowedIds: activeDemoMemberIds,
        nativeLocale: activeDemoFamily.primaryIndicLocale,
      });

  const renderWeek = () => !isPrivateMode && (
    <WeeklyBrief key={JSON.stringify([activeDemoFamilyId, activeActor, activeDisplayLocale])}
      home={activeDemoFamily} viewer={activeActor} notes={notes} reminders={reminders}
      now={Math.max(gharNowTick,Date.now())} blocked={blockedNote} locale={activeDisplayLocale}
      onCall={id => openDemoCall(activeDisplayLocale===activeDemoFamily.primaryIndicLocale ? activeDemoMembers[id].hindiName : activeDemoMembers[id].name,id)}
      onReply={note => {
        clearPlayer();
        setReplyParentNoteId(note.id);
        navigateTo("record","forward");
      }}
      onPlan={(id, existing) => {
        setFocusedReminderId(existing ?? null);
        setPreviewReminder(existing ? null : id);
        navigateTo("calls","forward");
      }}
    />
  );

  const renderGhar = () => {
    const unread=received.filter(n=>!opened.has(readKey(n))).length;
    const recentNotes = received.slice(1);
    const playingHere = isPlaying && (isPrivateMode || (incoming?.id === latestNote?.id && !activeAudioKey?.startsWith("calls:") && !activeAudioKey?.startsWith("yaadein:")));

    const homeAnimClass = hasPlayedHomeEntranceRef.current
      ? getTransitionClass("apna-trans-tab")
      : "apna-stagger-in";

    return (
      <div
        className={`apna-content ${homeAnimClass} ${showMiniPlayer ? "has-mini" : ""}`}
        onTouchStart={(e) => {
          if (window.scrollY <= 0 && !isRefreshing) {
            pullStartYRef.current = e.touches[0]?.clientY ?? null;
          }
        }}
        onTouchMove={(e) => {
          if (pullStartYRef.current === null || isRefreshing) return;
          const delta = (e.touches[0]?.clientY ?? 0) - pullStartYRef.current;
          if (delta > 0 && window.scrollY <= 0) {
            setPullDistance(Math.min(72, Math.round(delta * 0.5)));
          }
        }}
        onTouchEnd={() => {
          if (pullStartYRef.current === null) return;
          pullStartYRef.current = null;
          if (pullDistance >= 52 && !isRefreshing) {
            void refreshHealthStatus();
          } else {
            setPullDistance(0);
          }
        }}
      >
        {(pullDistance > 6 || isRefreshing) && (
          <div
            className="apna-pull-indicator"
            style={{
              height: `${isRefreshing ? 36 : Math.min(44, pullDistance * 0.7)}px`,
              opacity: isRefreshing ? 1 : Math.min(1, pullDistance / 48),
            }}
            aria-live="polite"
          >
            <span className="apna-processing-bars" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span>{isRefreshing ? "Refreshing…" : "Release to refresh"}</span>
          </div>
        )}
        <header className="apna-header">
          <button
            type="button"
            className="apna-header-brand"
            aria-label="APNA home"
            onClick={() => navigateTo("ghar", "tab")}
          >
            <BrandLogo variant="dark" height={28} />
          </button>

          <div className="apna-header-controls">
            <button
              type="button"
              className="apna-lang-pill"
              data-testid="ghar-lang-btn"
              aria-label={`${uiCatalog.language.chooseLanguage}: ${activeLangMeta.nativeName}`}
              onClick={() => {
                setLanguageSheetMode("ui");
                setLanguageSheetOpen(true);
              }}
            >
              <Globe size={15} aria-hidden="true" />
              <span lang={activeLangMeta.code}>{activeLangMeta.nativeName}</span>
            </button>

            <button
              type="button"
              className="apna-header-right"
              data-tour="family" aria-label={uiCatalog.home.switchPerson}
              onClick={() => navigateTo("family", "tab")}
              style={{ gap: "6px" }}
            >
              <FamilyAvatar member={activeAvatarMember} size={38} />
            </button>
          </div>
        </header>

        <section className="apna-greeting-block" style={{ marginTop: "2px", gap: "2px" }}>
          {isPrivateMode && privateFamily.family ? (
            <p className="apna-kicker" style={{ fontSize: "12px" }}>
              {privateFamily.family.name}
            </p>
          ) : (
            <button
              type="button"
              className="apna-family-switch-btn"
              data-testid="ghar-family-switch"
              aria-haspopup="dialog"
              onClick={() => setFamilySheetOpen(true)}
            >
              <span>{displayFamilyName}</span>
              <span aria-hidden="true">⌄</span>
              <span className="apna-muted" style={{ fontWeight: 500, fontSize: "11px" }}>
                · {uiCatalog.home.demoSuffix}
              </span>
            </button>
          )}
          <h1 className="apna-heading" style={{ fontSize: "24px", lineHeight: 1.2 }}>
            {!showSplash && (activeDisplayLocale==="bn-IN" ? "নমস্কার, "+(activeDemoFamilyId==="chatterjee-sandbox"?activeAvatarMember.hindiName:activeAvatarMember.name) :
              activeDisplayLocale==="ta-IN" ? "வணக்கம், "+(activeDemoFamilyId==="iyer-sandbox"?activeAvatarMember.hindiName:activeAvatarMember.name) :
              hello[activeDisplayLocale] ?
              hello[activeDisplayLocale]+", "+activeAvatarMember.name :
              getTimeAwareGreeting(
              activeAvatarMember.name,
              activeAvatarMember.hindiName,
              activeDisplayLocale
            ))}
          </h1>
        </section>

        {toastMsg && <div className="home-notice" role="status">{toastMsg}</div>}
        {!toastMsg && !isPrivateMode && unread>0 && <span className="unread-count"><AudioLines size={15}/>{uiCatalog.home.latestFromHome} · {unread} {homeCopy.fresh}</span>}
        {guide}
        <div className={isPrivateMode?undefined:"ghar-letter"} data-testid="ghar-letter" data-sender={incoming?.authorId}>
        <section
          className={`apna-hero-card ${playingHere ? "is-playing" : ""}`}
          aria-label={uiCatalog.home.familyRadio}
          style={{ padding: "18px 18px 16px", minHeight: "152px", overflow: "hidden" }}
        >
          {!isPrivateMode && <HomeSceneBackdrop familyId={activeDemoFamily.sceneClass==="apna-scene-iyer"?"iyer-sandbox":activeDemoFamily.sceneClass==="apna-scene-chatterjee"?"chatterjee-sandbox":"sharma-sandbox"} />}
          <div className="apna-hero-glow" aria-hidden="true" />
          <div className="apna-hero-copy">
            <p className="apna-hero-kicker" data-testid="ghar-author">
              {isPrivateMode && privateFamily.family ? privateFamily.family.name : senderLabel ?? uiCatalog.home.familyRadio}
              {!isPrivateMode && incoming && !opened.has(readKey(incoming)) && <span className="ghar-new">{homeCopy.fresh}</span>}
            </p>
            <h2 className="apna-hero-title" style={{ fontSize: "22px", lineHeight: 1.15 }}>
              {isPrivateMode ? heroSubtitle || uiCatalog.home.familyRadio : incomingText || uiCatalog.home.emptyFeed}
            </h2>
          </div>

          <button
            type="button"
            className="apna-listen-btn"
            aria-label={
              playingHere
                ? "Family radio is playing, tap to expand player"
                : isPrivateMode && !activePrivateNote
                  ? "Record your first private family update"
                  : interpolate(uiCatalog.home.listenIn, { lang: activeListeningMeta.nativeName })
            }
            data-tour="listen" onClick={listenFromHome}
          >
            {playingHere ? (
              <>
                <span className="apna-mini-bars" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span>Playing…</span>
              </>
            ) : isPrivateMode && !activePrivateNote ? (
              <>
                <Mic size={16} />
                <span>{uiCatalog.home.sendNote}</span>
              </>
            ) : (
              <>
                <Play size={16} fill="currentColor" />
                <span>{interpolate(uiCatalog.home.listenIn, { lang: activeListeningMeta.nativeName })}</span>
              </>
            )}
          </button>

          {!isPrivateMode && <div className="home-window" aria-hidden="true">
            <i className="home-sun"/><Embroidery/><WindowDetail scene={activeDemoFamily.sceneClass}/>
            <FamilyAvatar member={sender ?? currentMember} bare size={116}/>
          </div>}
          <TransistorHero className="apna-hero-art" isPlaying={playingHere} />
        </section>

          {!isPrivateMode && incoming && senderLabel && (
            <div className="ghar-respond">
              <button type="button" data-tour="call" data-testid="ghar-call" onClick={()=>openDemoCall(senderLabel, incoming.authorId)}>
                <Phone size={19}/><span>{reading[activeDisplayLocale].preview} · {senderLabel}</span>
              </button>
              <button type="button" data-tour="reply" data-testid="ghar-reply" onClick={()=>{
                clearPlayer();
                setReplyParentNoteId(incoming.id);
                navigateTo("record","forward");
              }}><Mic size={19}/>{uiCatalog.dadi.reply}</button>
            </div>
          )}
        </div>
        {renderWeek()}
        {!isPrivateMode && (() => {
          const st = activeDemoFamily.story;
          const featuredMem = demoMemories.find(
            (m) => m.id === st.featuredMemoryId && canViewMemory(m, activeActor)
          );
          if (!featuredMem) return null;
          const title = st.objectKind === "pickle" && activeDisplayLocale !== "en-IN" && activeDisplayLocale !== "hi-IN"
            ? uiCatalog.home.pickleTitle
            : st.titleByLocale[activeDisplayLocale] ?? familyStoryTitle ?? st.titleByLocale["en-IN"];
          const question = st.objectKind === "pickle" && activeDisplayLocale !== "en-IN" && activeDisplayLocale !== "hi-IN"
            ? uiCatalog.home.pickleQuestion
            : st.questionByLocale[activeDisplayLocale] ?? familyQuestion ?? st.questionByLocale["en-IN"];
          const seeLabel = st.objectKind === "pickle" && activeDisplayLocale !== "en-IN" && activeDisplayLocale !== "hi-IN"
            ? uiCatalog.home.seeRecipe
            : st.sourceActionByLocale[activeDisplayLocale] ?? reading[activeDisplayLocale].memory;
          const askLabel = st.objectKind === "pickle" && activeDisplayLocale !== "en-IN" && activeDisplayLocale !== "hi-IN"
            ? uiCatalog.home.askDadi
            : st.askActionByLocale[activeDisplayLocale] ?? uiCatalog.dadi.whatToAsk;
          const targetMember = activeDemoMembers[st.targetContactId];
          const isSelfTarget = activeActor === st.targetContactId;
          return (
            <section className="apna-story-bridge" aria-label={title} data-testid="ghar-story-bridge">
              {st.objectKind === "pickle" ? (
                <Image
                  src={featuredMem.imageUrl ?? "/samples/mango-pickle-jar.jpg"}
                  alt={title}
                  width={76}
                  height={76}
                  unoptimized
                  className="apna-story-thumb"
                />
              ) : (
                <StoryObjectArt kind={st.objectKind} alt={title} size={76} />
              )}
              <div className="apna-story-body">
                <span className="next-call"><Phone size={13}/>{labels[activeDisplayLocale][0]}</span>
                <p className="apna-story-title">{title}</p>
                <p className="apna-story-question">{question}</p>
                <div className="apna-story-actions">
                  <button
                    type="button"
                    className="apna-story-btn"
                    data-testid="ghar-see-recipe"
                    onClick={() => {
                      setSelectedMemoryId(featuredMem.id);
                      setYaadeinDetailFromGhar(true);
                      navigateTo("yaadein-detail", "forward");
                    }}
                  >
                    {seeLabel}
                  </button>
                  {!isSelfTarget && (
                    <button
                      type="button"
                      className="apna-story-btn primary"
                      data-testid="ghar-ask-dadi"
                      onClick={() => {
                        setCallsHandoff({
                          sourceKind: "memory",
                          sourceId: featuredMem.id,
                          sourceTitle: featuredMem.title,
                          sourceRevision: featuredMem.approvedText,
                          contactId: st.targetContactId,
                          question: st.objectKind === "pickle" && activeDisplayLocale !== "en-IN" ? question : featuredMem.groundedQuestion ?? st.callsQuestion,
                          evidenceQuote: (() => {
                            const raw = featuredMem.approvedText.trim();
                            if (raw.length <= 140) return raw;
                            const cut = raw.slice(0, 140);
                            const sp = cut.lastIndexOf(" ");
                            return `${(sp > 40 ? cut.slice(0, sp) : cut).trim()}…`;
                          })(),
                          origin: "sample",
                        });
                        navigateTo("calls", "forward");
                      }}
                    >
                      {askLabel}
                    </button>
                  )}
                  {isSelfTarget && targetMember && (
                    <button
                      type="button"
                      className="apna-story-btn primary"
                      data-testid="ghar-ask-dadi"
                      onClick={() => navigateTo("calls", "forward")}
                    >
                      {uiCatalog.home.planCall}
                    </button>
                  )}
                </div>
              </div>
            </section>
          );
        })()}

        <nav className="apna-quick-actions" aria-label="Quick actions">
          <button
            type="button"
            className="apna-quick-action-btn"
            data-testid="ghar-action-send"
            onClick={() => {
              setReplyParentNoteId(null);
              setReplyTargetPrivate(null);
              navigateTo("record", "forward");
            }}
          >
            <Mic size={18} aria-hidden="true" />
            <span>{uiCatalog.home.sendNote}</span>
          </button>
          <button
            type="button"
            className="apna-quick-action-btn"
            data-testid="ghar-action-memory"
            onClick={() => {
              setYaadeinPreset(undefined);
              navigateTo("yaadein-create", "forward");
            }}
          >
            <ImageIcon size={18} aria-hidden="true" />
            <span>{uiCatalog.home.addMemory}</span>
          </button>
          <button
            type="button"
            className="apna-quick-action-btn"
            data-testid="ghar-action-call"
            onClick={() => navigateTo("calls", "tab")}
          >
            <Phone size={18} aria-hidden="true" />
            <span>{uiCatalog.home.planCall}</span>
          </button>
        </nav>

        {!isPrivateMode && (selectViewerReminders(reminders,activeActor,new Date(gharNowTick)).active.length > 0 || (callStarter.question && incoming?.id===latestNote?.id)) && (
        <section>
          <div className="apna-section-head">
            <h2 className="apna-section-title">{labels[activeDisplayLocale][0]}</h2>
            <button
              type="button"
              className="apna-text-link"
              onClick={() => navigateTo("calls", "tab")}
            >
              See all
            </button>
          </div>

          <div className="apna-row-list">
            {(() => {
              const vr = selectViewerReminders(reminders, activeActor, new Date(gharNowTick));
              const nextRem = vr.active[0] ?? null;
              if (nextRem) {
                const remMember = activeDemoMembers[nextRem.contactId] ?? contactAvatarMember;
                const overdue = new Date(nextRem.dueAtIso).getTime() <= gharNowTick;
                return (
                  <button
                    type="button"
                    className="apna-person-row"
                    onClick={() => {
                      setFocusedReminderId(nextRem.id);
                      navigateTo("calls", "forward");
                    }}
                  >
                    {remMember && <FamilyAvatar member={remMember} size={50} />}
                    <div className="apna-person-body">
                      <p className="apna-person-name">
                        {`${nextRem.contactName} · ${overdue ? "Due" : formatIstReminderLabel(nextRem.dueAtIso, activeDisplayLocale)}`}
                      </p>
                      <p className="apna-person-text">{nextRem.purpose}</p>
                    </div>
                    <ChevronRight size={18} className="apna-chevron" />
                  </button>
                );
              }
              return (
                <button
                  type="button"
                  className="apna-person-row"
                  onClick={() => navigateTo("calls", "forward")}
                >
                  {contactAvatarMember && <FamilyAvatar member={contactAvatarMember} size={50} />}
                  <div className="apna-person-body">
                    <p className="apna-person-name">{contactName ?? "Family"}</p>
                    <p className="apna-person-text">
                      {callStarter.question ??
                        (callStarter.isStale
                          ? "Open the radio edition to refresh this question."
                          : "No open question for this note.")}
                    </p>
                  </div>
                  <ChevronRight size={18} className="apna-chevron" />
                </button>
              );
            })()}
          </div>
        </section>
        )}

        {recentNotes.length>0 && (
        <section>
          <div className="apna-section-head">
            <h2 className="apna-section-title">{uiCatalog.home.latestFromHome}</h2>
          </div>

          <div className="apna-row-list">
            {recentNotes.map(
              (note) => {
                const author =
                  activeDemoMembers[note.authorId] ?? currentMember;
                return (
                  <button
                    key={note.id} data-testid="ghar-incoming" data-author={note.authorId}
                    type="button"
                    className="apna-person-row"
                    onClick={() => openNote(note)}
                  >
                    <FamilyAvatar member={author} size={50} />
                    <div className="apna-person-body">
                      <div className="apna-person-head">
                        <p className="apna-person-name">{note.authorName}</p>
                        <span className="apna-person-time">
                          {!opened.has(readKey(note)) ? homeCopy.fresh : !showSplash && formatRelativeNoteTime(note.createdAt)}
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

        )}
        {!isPrivateMode && (
          <button type="button" className="apna-home-saathi" data-testid="ghar-saathi"
            aria-haspopup="dialog" onClick={openDesktopVoice}>
            <AudioLines size={21} aria-hidden="true" />
            <span>{activeDisplayLocale === "hi-IN" ? "पीहू से बात करें" : activeDisplayLocale==="bn-IN"?"পিহুর সাথে কথা বলুন":activeDisplayLocale==="ta-IN"?"பிஹுவுடன் பேசுங்கள்":activeDisplayLocale==="en-IN"?"Talk to Pihu":words.guide}</span>
            <small><span lang="hi">हिन्दी</span> · English</small>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        )}

        {isPrivateMode && privateFamily.family && privateFamily.session ? (
          <PrivateInboxSection
            familyName={privateFamily.family.name}
            currentUserId={privateFamily.session.userId}
            members={privateFamily.members}
            notes={privateFamily.notes}
            loading={privateFamily.loading}
            syncError={privateFamily.syncError}
            realtimeStatus={privateFamily.realtimeStatus}
            onRefresh={() => void privateFamily.refreshInbox()}
            onOpenNote={openPrivateNote}
            onWithdrawNote={(noteId) => {
              void privateFamily.withdrawNote(noteId).then((r) => {
                if (r.withdrawn) {
                  if (
                    selectedPrivateNoteIdRef.current === noteId ||
                    replyTargetPrivate?.parentNoteId === noteId
                  ) {
                    evictPrivateNoteState(noteId);
                  }
                  setToastMsg(
                    r.ok
                      ? "Shared update withdrawn"
                      : (r.error ?? "Update withdrawn, but audio cleanup is still pending.")
                  );
                } else {
                  setToastMsg(r.error ?? "Couldn’t withdraw update. Try again.");
                }
              });
            }}
            onRecord={() => {
              setReplyParentNoteId(null);
              setReplyTargetPrivate(null);
              navigateTo("record", "forward");
            }}
          />
        ) : (
        <>
        {sarvamConfigured === false && (
          <div className="apna-callout" style={{ fontSize: "13px" }}>
            {uiCatalog.common.demoNote}
          </div>
        )}
        </>
        )}
      </div>
    );
  };

  const renderDadiHome = () => {
    const elder = activeDemoMembers[activeActor] ?? currentMember;
    const isBn = activeDisplayLocale === "bn-IN";
    const isTa = activeDisplayLocale === "ta-IN";
    const isHi = activeDisplayLocale === "hi-IN";
    const incomingAuthor = incoming && activeDemoMemberIds.includes(incoming.authorId)
      ? activeDemoMembers[incoming.authorId]
      : null;
    const incomingDisplayName = senderLabel ?? "";
    const elderFamilyLabel = displayFamilyName;
    const elderExitLabel = isBn ? "বেরোন" : isTa ? "வெளியே" : isHi ? "बाहर" : uiCatalog.dadi.exitSimple;
    const elderListenLabel = isBn ? "খবর শুনুন" : isTa ? "செய்தியைக் கேள்" : isHi ? "खबरें सुनें" : uiCatalog.dadi.listenFamily;
    const elderReplyLabel = isBn ? "উত্তর পাঠান" : isTa ? "பதில் அனுப்பு" : isHi ? "जवाब भेजें" : uiCatalog.dadi.reply;
    const elderCallLabel = incomingAuthor
      ? isBn
        ? `${incomingDisplayName}-কে ফোন করুন`
        : isTa
          ? `${incomingDisplayName}-ஐ அழைக்கவும்`
          : isHi
            ? `${incomingDisplayName} को फ़ोन करें`
            : `Call ${incomingDisplayName}`
      : isBn ? "ফোন করুন" : isTa ? "அழைக்கவும்" : isHi ? "फ़ोन करें" : "Call";
    const elderSaathiLabel = isBn ? "পিহুর সাথে কথা বলুন" : isTa ? "பிஹுவுடன் பேசுங்கள்" : isHi ? "पीहू से बोलें" : activeDisplayLocale==="en-IN"?"Talk to Pihu":words.guide;
    const elderEmptyLabel = isBn ? "এখনও কোনো বার্তা নেই।" : isTa ? "இன்னும் செய்திகள் இல்லை." : isHi ? "अभी कोई संदेश नहीं है।" : "No updates yet.";
    const elderGreeting = isBn
      ? `নমস্কার ${elder.hindiName}`
      : isTa
        ? `வணக்கம் ${elder.hindiName}`
        : isHi
          ? getTimeAwareGreeting(elder.name, elder.hindiName, "hi-IN")
          : hello[activeDisplayLocale] ? hello[activeDisplayLocale]+", "+elder.name : getTimeAwareGreeting(elder.name, elder.hindiName, "en-IN");

    return (
    <div
      className={`apna-content no-nav ${getTransitionClass("apna-trans-tab")} ${
        dadiLargeText ? "apna-dadi-large" : ""
      }`}
    >
      <header className="apna-header apna-header-wrap">
        <BrandLogo variant="dark" height={30} />
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", justifyContent: "flex-end" }}>
          <button
            type="button"
            className="apna-lang-pill"
            data-testid="dadi-lang-btn"
            aria-label={`${uiCatalog.language.chooseLanguage}: ${activeLangMeta.nativeName}`}
            onClick={() => {
              setLanguageSheetMode("ui");
              setLanguageSheetOpen(true);
            }}
          >
            <Globe size={15} aria-hidden="true" />
            <span lang={activeLangMeta.code}>{activeLangMeta.nativeName}</span>
          </button>
          <div
            className="apna-text-size-toggle"
            role="group"
            aria-label="Text size"
          >
            <button
              type="button"
              className={`apna-size-btn ${!dadiLargeText ? "active" : ""}`}
              aria-pressed={!dadiLargeText}
              onClick={() => toggleDadiTextSize(false)}
            >
              A
            </button>
            <button
              type="button"
              className={`apna-size-btn ${dadiLargeText ? "active" : ""}`}
              aria-pressed={dadiLargeText}
              onClick={() => toggleDadiTextSize(true)}
            >
              A+
            </button>
          </div>
          <button
            type="button"
            className="apna-btn-danger-link"
            style={{ padding: "6px 10px" }}
            onClick={() => {
              changeActor(activeDemoFamily.defaultViewer);
            }}
          >
            <X size={18} />
            <span className="apna-hindi">{elderExitLabel}</span>
          </button>
        </div>
      </header>



      <div>
        <h1 className="apna-heading apna-hindi" style={{ fontSize: "34px" }}>
          {elderGreeting}
        </h1>
        <button
          type="button"
          className="apna-family-switch-btn"
          data-testid="elder-family-switch"
          onClick={() => setFamilySheetOpen(true)}
          style={{ marginTop: "4px", fontSize: "15px" }}
        >
          <span>{elderFamilyLabel}</span>
          <ChevronDown size={14} aria-hidden="true" />
        </button>
      </div>

      {guide}
      {activeAudioUrl && <section data-testid="elder-playback">
        <strong>{playingClip ? clipLabel : editionSpeakerMember.name+" · "+getLanguageMeta(edition.languageCode).nativeName}</strong>
        {playbackControls}
      </section>}
      {incomingAuthor && <div className="ghar-elder" data-testid="elder-letter" data-sender={incoming.authorId}>
        <FamilyAvatar member={incomingAuthor} size={76}/>
        <div><strong>{incomingDisplayName}</strong><p>{incomingText}</p></div>
      </div>}
      <div style={{ display: "grid", gap: "14px", marginTop: "4px" }}>
        <button
          type="button"
          className="apna-simple-btn primary"
          disabled={!incoming}
          data-tour="listen" onClick={listenFromHome}
        >
          <Play size={22} fill="currentColor" />
          {elderListenLabel}
        </button>

        <button
          type="button"
          className="apna-simple-btn outline"
          data-tour="reply" disabled={!incoming}
          onClick={() => {
            setReplyParentNoteId(incoming?.id ?? null);
            navigateTo("record", "forward");
          }}
        >
          <Mic size={22} />
          {elderReplyLabel}
        </button>

        <button
          type="button"
          className="apna-simple-btn outline"
          data-tour="call" disabled={!incoming || !incomingAuthor}
          onClick={() => incomingAuthor && openDemoCall(incomingDisplayName, incomingAuthor.id)}
        >
          <Phone size={22} />
          {elderCallLabel} · {reading[activeDisplayLocale].preview}
        </button>
      </div>

      <p className="apna-muted apna-hindi" style={{ fontSize: "15px" }}>
        {incoming ? uiCatalog.common.demoNote : elderEmptyLabel}
      </p>

      <button
        type="button"
        className="apna-simple-btn outline apna-hindi"
        onClick={openDesktopVoice}
      >
        <Mic size={20} />
        <span>{elderSaathiLabel}</span>
      </button>

      {renderWeek()}
      {(() => {
        const vr = selectViewerReminders(reminders, activeActor);
        if (vr.active.length === 0 && !incoming) return null;
        return (
          <button
            type="button"
            className="apna-simple-btn outline apna-hindi"
            onClick={() => navigateTo("calls", "forward")}
          >
            <Bell size={20} />
            <span>
              {vr.active.length > 0
                ? `${vr.active.length} · ${isHi ? "अधूरी बात देखें" : "Open Calls"}`
                : isHi ? "अधूरी बात देखें" : isBn ? "কথা বাকি দেখুন" : isTa ? "அழைப்புகளைத் திற" : "Open Calls"}
            </span>
          </button>
        );
      })()}
    </div>
    );
  };

  const sampleIndex=DEMO_FAMILY_IDS.findIndex(id=>id===activeDemoFamilyId);
  const words=stories[activeDisplayLocale];
  const familyStoryTitle=[uiCatalog.home.pickleTitle,welcomeCopy[activeDisplayLocale][11],welcomeCopy[activeDisplayLocale][12]][sampleIndex];
  const familyQuestion=[uiCatalog.home.pickleQuestion,welcomeCopy[activeDisplayLocale][13],welcomeCopy[activeDisplayLocale][14]][sampleIndex];
  const activeMemories = isPrivateMode ? privateMemories : demoMemories;
  const selectedMemory =
    activeMemories.find((m) => m.id === selectedMemoryId) ?? null;

  const renderYaadein = () => (
    <YaadeinView
      familyName={
        isPrivateMode && privateFamily.family
          ? privateFamily.family.name
          : displayFamilyName
      }
      isPrivateMode={isPrivateMode}
      viewerId={isPrivateMode ? (privateFamily.session?.userId ?? "") : activeActor}
      locale={activeDisplayLocale}
      memories={activeMemories}
      sampleTitle={isPrivateMode?undefined:familyStoryTitle}
      scene={isPrivateMode?undefined:activeDemoFamily.sceneClass}
      showMiniPlayer={showMiniPlayer}
      storyArt={
        !isPrivateMode && activeDemoFamily.story.objectKind !== "pickle"
          ? (
              <StoryObjectArt
                kind={activeDemoFamily.story.objectKind}
                alt={activeDemoFamily.story.titleByLocale[activeDisplayLocale] ?? activeDemoFamily.story.titleByLocale["en-IN"]}
                size={96}
              />
            )
          : undefined
      }
      storyCaption={
        !isPrivateMode
          ? (familyQuestion ?? activeDemoFamily.story.questionByLocale[activeDisplayLocale] ?? activeDemoFamily.story.questionByLocale["en-IN"])
          : undefined
      }
      showPickleSamples={!isPrivateMode && activeDemoFamilyId === SANDBOX_FAMILY_ID}
      onOpenMemory={(memory) => {
        setSelectedMemoryId(memory.id);
        navigateTo("yaadein-detail", "forward");
      }}
      onStartCreate={(kind, preset) => {
        setYaadeinCreateKind(kind);
        setYaadeinPreset(preset);
        navigateTo("yaadein-create", "forward");
      }}
      onHideForToday={(memoryId, todayKey) => {
        const updater = (prev: YaadeinMemory[]) =>
          prev.map((m) =>
            m.id === memoryId ? { ...m, hiddenForDate: todayKey } : m
          );
        if (isPrivateMode) setPrivateMemories(updater);
        else setDemoMemories(updater);
        setToastMsg(activeDisplayLocale === "hi-IN" ? "आज के लिए छुपाया गया" : "Hidden for today");
      }}
      onOptOutResurface={(memoryId) => {
        const updater = (prev: YaadeinMemory[]) =>
          prev.map((m) =>
            m.id === memoryId ? { ...m, resurfaceEnabled: false } : m
          );
        if (isPrivateMode) setPrivateMemories(updater);
        else setDemoMemories(updater);
        setToastMsg(
          activeDisplayLocale === "hi-IN"
            ? "अब यह याद दोबारा नहीं दिखेगी"
            : "Won’t resurface automatically"
        );
      }}
    />
  );

  // Both playback controls must use the same visible source, question and Prism decision.
  const { resolvedSource, activeHandoff } = (() => {
    const rawMemory =
      !isPrivateMode && callsHandoff?.sourceKind === "memory"
        ? (demoMemories.find((m) => m.id === callsHandoff.sourceId) ?? null)
        : null;
    const resolvedMemory =
      rawMemory && canViewMemory(rawMemory, activeActor) ? rawMemory : null;
    const activeHandoff =
      !isPrivateMode && callsHandoff
        ? callsHandoff.sourceKind === "memory"
          ? resolvedMemory && resolvedMemory.approvedText === callsHandoff.sourceRevision
            ? callsHandoff
            : null
          : callsHandoff
        : null;
    const resolvedSource = isPrivateMode
      ? null
      : resolveActiveCallsSource({
          viewerId: activeActor,
          viewerName: activeDisplayName,
          members: activeDemoMembers,
          handoff: activeHandoff,
          memory: resolvedMemory
            ? {
                id: resolvedMemory.id,
                title: resolvedMemory.title,
                approvedText: resolvedMemory.approvedText,
                createdAt: resolvedMemory.savedAt,
                storytellerId: resolvedMemory.storytellerAvatar,
                recipientId: resolvedMemory.recipientId,
              }
            : null,
          latestNote: latestNote
            ? {
                id: latestNote.id,
                authorId: latestNote.authorId,
                authorName: latestNote.authorName,
                recipientId: latestNote.recipientId,
                transcript: latestNote.transcript,
                createdAt: latestNote.createdAt,
              }
            : null,
          locale: activeDisplayLocale,
        });

    return { resolvedSource, activeHandoff };
  })();
  const callsScope = resolvedSource?.scopeKey;
  useEffect(() => {
    setCallsDecision((current) => current?.scopeKey === callsScope ? current : null);
  }, [callsScope]);
  const scopedAnalysis = callsDecision && callsDecision.scopeKey === callsScope
    ? callsDecision.result
    : null;
  const isSuppressed = Boolean(
    scopedAnalysis?.decision.suppressedForSensitivity ||
    scopedAnalysis?.decision.nextStep === "skip"
  );
  const samplePrompt = !isPrivateMode && !activeDemoFamilyId.startsWith("local-") &&
    resolvedSource?.sourceKind==="note" && resolvedSource.contactId==="dadi" &&
    incoming && incoming.id===resolvedSource.sourceId && greetingEdition(activeDemoFamily,incoming,activeDisplayLocale)
    ? familyQuestion : undefined;
  // Keep the choice with its viewer, locale and source revision.
  const [pickedIdea,pickIdea]=useState<{scope:string;question:string}|null>(null);
  const ideaScope=JSON.stringify([activeDemoFamilyId,activeActor,activeDisplayLocale,callsScope]);
  const elderContact = resolvedSource?.contactMember;
  const elderPrompt = currentMember.simpleView && elderContact && resolvedSource?.sourceKind === "note" &&
    incoming?.isSample && incoming.id === resolvedSource.sourceId && !incoming.edited
    ? (activeDisplayLocale === activeDemoFamily.primaryIndicLocale ? elderContact.hindiName : elderContact.name) + ", " + words.smile
    : undefined;
  const baseQuestion=isSuppressed?null:scopedAnalysis?scopedAnalysis.question:
    activeHandoff?activeHandoff.question:samplePrompt??elderPrompt??callStarter.question??null;
  const canSuggest=!isPrivateMode && !isSuppressed && !activeHandoff && !scopedAnalysis &&
    !focusedReminderId && resolvedSource?.contactMember && resolvedSource.contactId!==activeActor;
  const relative=resolvedSource?.contactMember;
  const relativeName=relative && (activeDisplayLocale===activeDemoFamily.primaryIndicLocale?relative.hindiName:relative.name);
  const ideas=canSuggest ? Array.from(new Set([
    baseQuestion,
    samplePrompt?[words.pickle,words.tea,words.play][sampleIndex]:null,
    relativeName+", "+(activeDisplayLocale==="en-IN"?words.smile[0].toLowerCase()+words.smile.slice(1):words.smile),words.together
  ].filter((q):q is string=>!!q))) : [];
  const activeQuestion=pickedIdea?.scope===ideaScope && ideas.includes(pickedIdea.question)
    ?pickedIdea.question:baseQuestion;
  const playableText = isSuppressed || !resolvedSource
    ? ""
    : (activeQuestion ?? resolvedSource.approvedText).trim();

  const callsNarrator = !activeQuestion && resolvedSource?.sourceKind === "note"
    ? (resolvedSource.speakerRole === "self" ? activeActor : resolvedSource.contactId ?? "family-radio")
    : "family-radio";

  // The fixed strip sits behind modal sheets. Keep mic control inside
  // the active focus trap, even when a preview was opened hands-free.
  const modalVoiceControls = saathiCompact?.active && !saathiSheetOpen ? (
    <div style={{display:"flex", gap:8, flexWrap:"wrap"}} data-saathi-controls="">
      {saathiCompact.status === "ended" ? <span role="status">{saathiCompact.goodbyeText}</span> : (
        <>
          <button type="button" className="apna-btn-secondary" onClick={saathiCompact.toggleMute}>
            {saathiCompact.muted ? (activeDisplayLocale === "hi-IN" ? "माइक चालू करें" : "Unmute") :
              (activeDisplayLocale === "hi-IN" ? "माइक बंद करें" : "Mute")}
          </button>
          <button type="button" className="apna-btn-secondary" onClick={saathiCompact.stop}>
            {activeDisplayLocale === "hi-IN" ? "पीहू रोकें" : "Stop Pihu"}
          </button>
        </>
      )}
    </div>
  ) : null;

  const renderCalls = () => {
    const isPlayingCallsAudio =
      isPlaying && playingClip?.text === playableText && Boolean(activeAudioKey?.startsWith("calls:"));
    const isGeneratingCallsAudio = pendingCallsAudioToken !== null;

    return (
      <CallsAssistantView
        voiceControls={modalVoiceControls}
        familyName={
          isPrivateMode && privateFamily.family
            ? privateFamily.family.name
            : displayFamilyName
        }
        familyId={
          isPrivateMode && privateFamily.family
            ? privateFamily.family.id
            : activeDemoFamilyId
        }
        members={isPrivateMode ? SHARMA_MEMBERS : activeDemoMembers}
        allowedMemberIds={isPrivateMode ? undefined : activeDemoMemberIds}
        memberAliases={isPrivateMode ? undefined : activeDemoFamily.memberAliases}
        isPrivateMode={isPrivateMode}
        viewerId={activeActor}
        locale={activeDisplayLocale}
        showMiniPlayer={showMiniPlayer}
        source={resolvedSource}
        handoff={activeHandoff}
        scopedAnalysis={scopedAnalysis}
        onAnalysis={(scopeKey, result) => setCallsDecision({ scopeKey, result })}
        isSuppressed={isSuppressed}
        activeQuestion={activeQuestion}
        ideas={ideas}
        relativeName={relativeName}
        scene={activeDemoFamily.sceneClass}
        onIdea={question=>pickIdea({scope:ideaScope,question})}
        playableText={playableText}
        defaultHeading={callStarter.heading}
        reminders={isPrivateMode ? [] : reminders}
        isPlayingCallsAudio={isPlayingCallsAudio}
        isGeneratingCallsAudio={isGeneratingCallsAudio}
        focusedReminderId={isPrivateMode ? null : focusedReminderId}
        onClearFocusedReminder={() => setFocusedReminderId(null)}
        onClearHandoff={() => setCallsHandoff(null)}
        onOpenCallPreview={openDemoCall}
        onPlaySourceText={(text, _label, key) => {
          if (!playableText || playableText !== text || pendingCallsAudioToken !== null) return;
          const token = ++callsAudioTokenRef.current;
          setPendingCallsAudioToken(token);
          void requestNarration({
            text,
            languageCode: resolveNoteSourceLocale(text, activeDisplayLocale),
            actorId: callsNarrator,
            sourceKey: key,
            assetKey: key,
          }).finally(() => {
            if (callsAudioTokenRef.current === token) {
              setPendingCallsAudioToken(null);
            }
          });
        }}
        onPlayAuthorUpdate={(authorId) => {
          if (isPrivateMode || pendingCallsAudioToken !== null) return false;
          const authorNotes = visibleNotes(notes, activeActor, activeDemoFamilyId)
            .filter((n) => n.authorId === authorId && n.transcript.trim().length > 0)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          const latestFromAuthor = authorNotes[0];
          if (!latestFromAuthor) return false;
          if (isSuppressed && resolvedSource?.sourceKind === "note" &&
              resolvedSource.sourceId === latestFromAuthor.id) return false;
          const text = latestFromAuthor.transcript.trim();
          const key = `calls:author:${authorId}:${latestFromAuthor.id}:${activeDisplayLocale}`;
          const token = ++callsAudioTokenRef.current;
          setPendingCallsAudioToken(token);
          void requestNarration({
            text,
            languageCode: resolveNoteSourceLocale(text, latestFromAuthor.locale),
            actorId: authorId,
            sourceKey: key,
            assetKey: key,
          }).finally(() => {
            if (callsAudioTokenRef.current === token) {
              setPendingCallsAudioToken(null);
            }
          });
          return true;
        }}
        onStopAudio={() => {
          callsAudioTokenRef.current += 1;
          setPendingCallsAudioToken(null);
          clearPlayer();
        }}
        onCancelCallsAudio={() => {
          if (pendingCallsAudioToken !== null || activeAudioKey?.startsWith("calls:")) {
            narrationReqSeqRef.current += 1;
            callsAudioTokenRef.current += 1;
            setPendingCallsAudioToken(null);
            setIsGeneratingAudio(false);
            if (activeAudioKey?.startsWith("calls:")) {
              clearPlayer();
            }
          }
        }}
        onBack={activeActor === "dadi" ? () => navigateTo("dadi-home", "back") : undefined}
        onGoHome={() => navigateTo(activeActor === "dadi" ? "dadi-home" : "ghar", "tab")}
        onOpenSaathi={openDesktopVoice}
        previewReminder={previewReminder}
        onConsumePreviewReminder={() => setPreviewReminder(null)}
        incomingSaathiProposal={pendingSaathiProposal}
        onConsumeSaathiProposal={(id) =>
          setPendingSaathiProposal((prev) => (prev && prev.id === id ? null : prev))
        }
        onOpenSource={() => {
          if (!resolvedSource) return;
          if (resolvedSource.sourceKind === "memory") {
            setSelectedMemoryId(resolvedSource.sourceId);
            navigateTo("yaadein-detail", "forward");
          } else {
            openSelected();
          }
        }}
        onConfirmReminder={(reminder) => {
          setReminders((prev) => {
            const duplicate = prev.some(
              (r) =>
                r.id === reminder.id ||
                (r.state !== "dismissed" &&
                  r.ownerId === reminder.ownerId &&
                  r.contactId === reminder.contactId &&
                  r.sourceId === reminder.sourceId &&
                  r.sourceRevision === reminder.sourceRevision &&
                  r.dueAtIso === reminder.dueAtIso)
            );
            return duplicate ? prev : [reminder, ...prev];
          });
          setToastMsg(
            activeDisplayLocale === "hi-IN"
              ? "रिमाइंडर सहेजा गया (डेमो)"
              : "Reminder saved for this demo tab"
          );
        }}
        onRescheduleReminder={(id, dueAtIso) => {
          setReminders((prev) =>
            prev.map((r) => (r.id === id ? { ...r, dueAtIso, state: "confirmed" } : r))
          );
          setToastMsg(
            activeDisplayLocale === "hi-IN" ? "समय अपडेट किया गया" : "Reminder rescheduled"
          );
        }}
        onCompleteReminder={(id) => {
          setReminders((prev) =>
            prev.map((r) =>
              r.id === id
                ? { ...r, state: "completed", completedAtIso: new Date().toISOString() }
                : r
            )
          );
          setToastMsg(activeDisplayLocale === "hi-IN" ? "बात हो गई दर्ज किया गया" : "Marked as spoken");
        }}
        onUndoCompleteReminder={(id) => {
          setReminders((prev) =>
            prev.map((r) =>
              r.id === id ? { ...r, state: "confirmed", completedAtIso: null } : r
            )
          );
        }}
        onRemoveReminder={(id) => {
          setReminders((prev) => prev.filter((r) => r.id !== id));
          setToastMsg(activeDisplayLocale === "hi-IN" ? "रिमाइंडर हटाया गया" : "Reminder removed");
        }}
        onOpenYaadein={() => navigateTo("yaadein", "tab")}
      />
    );
  };

  // A family card is read-only. Opening it must never impersonate the contact,
  // start playback, submit an action or change the Calls source.
  const contact = !isPrivateMode && saathiContact && activeDemoMemberIds.includes(saathiContact.id) ? activeDemoMembers[saathiContact.id] : null;
  const contactNote = contact ? inbox
    .filter(n => n.authorId === contact.id && n.transcript.trim())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] : undefined;
  const blockedNote = isSuppressed && resolvedSource?.sourceKind === "note" ? resolvedSource.sourceId : null;
  const hindiVoice = activeDisplayLocale === "hi-IN";
  const home: ActiveScreen = currentMember.simpleView ? "dadi-home" : "ghar";
  const companionKey = isPrivateMode ? pihuKey("signed-in",scopeKey) : pihuKey(activeDemoFamilyId, activeActor);
  const companionWindow = usePihuWindow(companionKey, isPrivateMode);
  const pihuNote = incoming && incoming.id !== blockedNote && incoming.authorId !== activeActor &&
    activeDemoMemberIds.includes(incoming.authorId) ? incoming : null;
  const newMail = !!pihuNote && !opened.has(readKey(pihuNote));
  const upcoming = selectViewerReminders(reminders, activeActor, new Date(gharNowTick)).active[0];
  const perch=usePerch(companionKey);
  const [floating,setFloating]=useState<string|null>(null);
  const [widgetRequest,requestWidget]=useState<Choice|"tour"|"ask"|null>(null);
  const [guestTurnMode,setGuestTurnMode]=useState(false);
  useEffect(()=>{
    if(location.origin!=="http://127.0.0.1:43172")return;
    setGuestTurnMode(true);
    const request=new AbortController();
    void fetch("/api/assistant/voice-session",{method:"POST",signal:request.signal})
      .then(async response=>response.ok && (await response.json()).enabled===true)
      .then(enabled=>{if(!request.signal.aborted && enabled)setGuestTurnMode(false)})
      .catch(()=>{});
    return ()=>request.abort();
  },[]);
  function openDesktopVoice(){
    clearPlayer();
    if(isPrivateMode){setPrivateVoice(companionKey);return}
    if(guestTurnMode){navigateTo(home,"tab");requestWidget("ask");return}
    setSaathiSheetOpen(true);
  }
  const companionBlocked=!!(showSplash || isPrivateMode || !demoFamiliesEnabled || saathiSheetOpen ||
    saathiCompact?.active || draft || screen==="record" || screen==="yaadein-create" ||
    familySheetOpen || languageSheetOpen || resetSheetOpen || callSheetTarget || pendingSwitchFamilyId);
  const readyForAction=useCallback(()=>!companionBlocked && !document.querySelector('[role="dialog"],dialog[open]'),[companionBlocked]);
  const draftBusy=(text:string)=>{
        if (!pihuNote || pihuNote.authorId === activeActor || !activeDemoMemberIds.includes(pihuNote.authorId)) return;
        clearPlayer();
        setReplyParentNoteId(pihuNote.id);
        setDraft({ blob:null, audioUrl:null, mimeType:"text/plain", durationSec:0, transcript:text,
          originalTranscript:text, languageCode:activeDisplayLocale, source:"typed", isLiveTranscript:false });
        sending.current=false;
        navigateTo("review","forward");
  };
  const runWidget=(action:Choice)=>{
    if(!readyForAction())return;
    if(action==="listen" && pihuNote)return openNote(pihuNote, true);
    if(action==="busy" && pihuNote)return draftBusy(pihuLines(activeDisplayLocale,currentMember.simpleView,"").draft);
    if(action==="call" && pihuNote && senderLabel)return openDemoCall(senderLabel,pihuNote.authorId);
    if(action==="plan" && upcoming){setFocusedReminderId(upcoming.id);navigateTo("calls","forward");return}
    requestWidget("guide");
    navigateTo(home,"tab");
  };
  useEffect(()=>{
    setFloating(null);
    requestWidget(null);
  },[companionKey,isPrivateMode]);
  useEffect(()=>{
    if(!widgetRequest || showSplash || screen!==home)return;
    requestWidget(null);
    if(widgetRequest!=="tour" && widgetRequest!=="ask" && readyForAction())document.querySelector<HTMLButtonElement>('[data-testid="pihu"]')?.click();
  },[widgetRequest,showSplash,screen,home,readyForAction]);
  const [privateVoice,setPrivateVoice]=useState<string|null>(null);
  const closePrivateVoice=useCallback(()=>setPrivateVoice(null),[]);
  useEffect(()=>{
    setPrivateVoice(null);
  },[companionKey]);
  useEffect(()=>{
    const stop=()=>{setSaathiStopSignal(x=>x+1);setSaathiSheetOpen(false);setPrivateVoice(null);pauseSharedAudio()};
    window.addEventListener("pihu-suspend",stop);
    return ()=>window.removeEventListener("pihu-suspend",stop);
  },[pauseSharedAudio]);
  const uid=privateFamily.session?.userId, fid=privateFamily.family?.id;
  const personal=uid && fid && activePrivateMember && !privateFamily.syncError ?
    privateFamily.notes.find(n=>n.recipient_id===uid && n.sender_id!==uid && !n.read_at &&
      isAuthorisedPrivateNote(n,uid,fid,privateFamily.members)) : undefined;
  const privateBlocked=!!(showSplash || !activePrivateMember || privateVoice || draft || screen==="record" ||
    screen==="yaadein-create" || isPlaying || isGeneratingAudio || callSheetTarget);
  useWindowsPihu({
    identity:JSON.stringify([companionKey,isPrivateMode?personal?.id:pihuNote?.id,isPrivateMode?null:upcoming?.id]),
    signedOut:privateFamily.enabled && !isPrivateMode,privateMode:isPrivateMode,viewer:activeDisplayName,senior:!!activeAvatarMember.simpleView,
    scene:isPrivateMode?"sharma":activeDemoFamily.sceneClass,locale:activeDisplayLocale,
    available:isPrivateMode?!!personal:!!pihuNote,fresh:isPrivateMode?!!personal:newMail,
    due:!isPrivateMode && !!upcoming && Date.parse(upcoming.dueAtIso)<=gharNowTick,
    blocked:isPrivateMode?privateBlocked:companionBlocked || isPlaying || isGeneratingAudio || privateFamily.enabled,
    status:saathiCompact?.active?saathiCompact.status:isPrivateMode?(privateFamily.syncError?"offline":privateFamily.realtimeStatus):"idle",perch,
    ready:isPrivateMode?()=>!privateBlocked && !document.querySelector('[role="dialog"],dialog[open]'):readyForAction,
    voice:openDesktopVoice,
    run:action=>{
      if(!isPrivateMode)return runWidget(action);
      // Bring up the authorised inbox. Opening, reading or replying still needs an explicit tap.
      navigateTo("ghar","tab");
    }
  });
  // The offline Android shell accepts only a scene, locale and non-sensitive state.
  useEffect(()=>{
    const bridge=(window as Window & {ApnaWidget?:{show:(scene:string,locale:string,state:string)=>void}}).ApnaWidget;
    if(!bridge || showSplash)return;
    const state=isPrivateMode || !demoFamiliesEnabled || perch.quiet ? "rest" : newMail ? "new" : "guide";
    bridge.show(activeDemoFamily.sceneClass,activeDisplayLocale,state);
    const open=()=>{if(!isPrivateMode && demoFamiliesEnabled && !document.querySelector('[role="dialog"],dialog[open]')){navigateTo(home,"tab");requestWidget("guide")}};
    if(!companionBlocked){
      window.addEventListener("apna-widget",open);
      if(location.hash==="#pihu"){history.replaceState(null,"",location.pathname);open()}
    }
    return ()=>window.removeEventListener("apna-widget",open);
  },[activeDemoFamily.sceneClass,activeDisplayLocale,showSplash,companionBlocked,isPrivateMode,demoFamiliesEnabled,perch.quiet,newMail,home,navigateTo]);
  const guide = !isPrivateMode && !showSplash && !saathiCompact?.active && (
    <PihuGuide playback={isPlaying?"playing":isGeneratingAudio?"loading":undefined} startAsk={widgetRequest==="ask"} startTour={widgetRequest==="tour"} perch={perch} due={!!upcoming && Date.parse(upcoming.dueAtIso)<=gharNowTick} detached={!!companionWindow.host || floating===companionKey} blocked={companionBlocked || isPlaying || isGeneratingAudio} float={()=>{companionWindow.host?.close();setFloating(companionKey)}} key={JSON.stringify([companionKey,activeDisplayLocale,pihuNote?.id])} scope={companionKey} scene={activeDemoFamily.sceneClass}
      locale={activeDisplayLocale} senior={currentMember.simpleView}
      viewer={activeDisplayLocale === activeDemoFamily.primaryIndicLocale ? currentMember.hindiName : currentMember.name}
      memberNames={activeDemoMemberIds.flatMap(id=>[activeDemoMembers[id].name,activeDemoMembers[id].hindiName])}
      sender={pihuNote ? senderLabel ?? "" : ""} fresh={newMail}
      reminder={upcoming?.contactName}
      onPlan={() => { if(upcoming) setFocusedReminderId(upcoming.id); navigateTo("calls","forward"); }}
      onListen={() => { if(pihuNote) openNote(pihuNote, true); }}
      onCall={() => { if(pihuNote && senderLabel) openDemoCall(senderLabel, pihuNote.authorId); }}
      onVoice={openDesktopVoice} guestTurnMode={guestTurnMode}
      onDraft={draftBusy}
      onFamily={() => navigateTo("family","tab")}
      onReply={() => {
        if (!pihuNote) return;
        clearPlayer();
        setReplyParentNoteId(pihuNote.id);
        navigateTo("record","forward");
      }}
      onStory={() => navigateTo("yaadein","tab")}
      useBulbul={sarvamConfigured===true} onSpeak={clearPlayer}
      canPin={companionWindow.canPin} canTravel={companionWindow.canTravel}
      pin={(travel) => {setFloating(null);void companionWindow.pin(travel).catch(()=>{setFloating(companionKey);setToastMsg("Pihu · "+uiCatalog.home.latestFromHome)})}}
    />
  );
  const browseTabs: ActiveScreen[] = [home, "yaadein", "calls", "family"];
  const browseIndex = browseTabs.indexOf(screen === "yaadein-detail" ? "yaadein" : screen === "radio" ? home : screen);
  const changeBrowseTab = (delta: number) => {
    const destination = browseTabs[browseIndex + delta];
    if (!destination || browseIndex < 0) {
      setToastMsg(hindiVoice ? "यहाँ और पन्ने नहीं हैं।" : "No more tabs in that direction.");
      return;
    }
    navigateTo(destination, "tab");
    setVoiceScroll({ direction: undefined });
  };

  const executeSaathi = (proposal: VoiceActionProposal) => {
    if (isPrivateMode || browseIndex < 0) return;
    const { kind } = proposal;
    const unavailable = () => setToastMsg(hindiVoice ? "यह विकल्प इस पन्ने पर उपलब्ध नहीं है।" : "That control is unavailable here.");
    // Only explicit review controls may operate inside a modal. The model
    // cannot construct a selector or supply a confirmation or contact value.
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
    if (dialog && !dialog.querySelector("[data-saathi-guide]")) {
      if (kind === "GO_BACK" || kind === "CLOSE_PREVIEW" || kind === "GO_HOME") {
        if (!callSheetTarget && !dialog.querySelector("[data-saathi-reminder]")) return;
        dialog.querySelector<HTMLButtonElement>(".apna-sheet-header button")?.click();
        if (kind === "GO_HOME") navigateTo(home, "tab");
        return;
      }
      if (!dialog.querySelector("[data-saathi-reminder]")) return;
      const contact = dialog.querySelector<HTMLSelectElement>('[data-saathi-control="contact"]');
      if (kind === "CHOOSE_PERSON" && contact && proposal.contactId && proposal.contactId !== activeActor &&
          Array.from(contact.options).some(opt => opt.value === proposal.contactId)) {
        contact.value = proposal.contactId;
        contact.dispatchEvent(new Event("change", { bubbles:true }));
      } else if (kind === "REMINDER_TOMORROW") {
        dialog.querySelector<HTMLButtonElement>('[data-saathi-control="tomorrow"]:enabled')?.click();
      } else if (kind === "CONFIRM_REMINDER" && contact?.value) {
        dialog.querySelector<HTMLButtonElement>('[data-saathi-control="confirm"]:enabled')?.click();
      } else if (kind === "SCROLL") {
        const delta = Math.max(100, dialog.clientHeight * 0.6);
        dialog.scrollTop = proposal.scroll === "top" ? 0 : proposal.scroll === "bottom"
          ? dialog.scrollHeight : dialog.scrollTop + (proposal.scroll === "up" ? -delta : delta);
      }
      return;
    }
    if (kind === "TEXT_LARGER" || kind === "TEXT_NORMAL") {
      if (!currentMember.simpleView) return unavailable();
      toggleDadiTextSize(kind === "TEXT_LARGER");
      if (screen !== home) navigateTo(home, "tab");
      return;
    }
    if (kind === "CALL_PREVIEW") {
      const id = proposal.contactId;
      if (!id || id === activeActor || !activeDemoMemberIds.includes(id) || !activeDemoMembers[id]) return unavailable();
      openDemoCall(hindiVoice ? activeDemoMembers[id].hindiName : activeDemoMembers[id].name, id);
      return;
    }
    if (kind === "CLOSE_PREVIEW" || kind === "CONFIRM_REMINDER" || kind === "REMINDER_TOMORROW") return unavailable();
    if (kind === "CHOOSE_PERSON") {
      if (!proposal.contactId || proposal.contactId === activeActor) return unavailable();
      setSaathiContact({id:proposal.contactId, showMessage:false});
      navigateTo("family", "tab");
      return;
    }
    if (kind === "PAUSE_AUDIO") {
      if (isGeneratingAudio || pendingLanguage) clearPlayer();
      else if (isPlaying) pauseSharedAudio();
      else return unavailable();
      return;
    }
    if (kind === "RESUME_AUDIO" || kind === "REPLAY_AUDIO") {
      if (activeAudioKey?.startsWith("calls:") && isSuppressed) return unavailable();
      if (!activeAudioUrl || pendingLanguage || isGeneratingAudio) return unavailable();
      if (kind === "REPLAY_AUDIO") handleReplay();
      else if (!isPlaying) toggleSharedPlay();
      return;
    }
    if (kind === "TAKE_TO_CALLS") {
      const button = document.querySelector<HTMLButtonElement>('main [data-saathi-control="memory-calls"]:enabled');
      if (screen !== "yaadein-detail" || !button) return unavailable();
      button.click();
      return;
    }
    if (kind === "PLAY_CURRENT") {
      if (screen === "yaadein-detail" || screen === "calls") {
        const button = document.querySelector<HTMLButtonElement>(screen === "calls"
          ? 'main [data-saathi-control="calls-play"]:enabled'
          : 'main [data-saathi-control="memory-play"]:enabled');
        if (!button) return unavailable();
        if (button.getAttribute("aria-pressed") !== "true") button.click();
        return;
      }
      if (screen === "radio" && latestNote && latestNote.id !== blockedNote &&
          edition.sourceIds.includes(latestNote.id) && !activeAudioKey?.startsWith("calls:") &&
          !activeAudioKey?.startsWith("yaadein:") && !pendingLanguage && !isGeneratingAudio) {
        if (!isPlaying) toggleSharedPlay();
        return;
      }
      const author = screen === "family" ? contactNote : screen === home ? incoming : undefined;
      if (!author || author.id === blockedNote) return unavailable();
      saathiProposalSeqRef.current += 1;
      setPendingSaathiProposal({id:saathiProposalSeqRef.current, proposal:{...proposal, kind:"PLAY_UPDATE",contactId:author.authorId}});
      navigateTo("calls","forward");
      return;
    }
    // Hand off the microphone before entering an editor. Merely opening
    // the editor never records, picks a file, uploads, saves or sends.
    if (kind === "REPLY_DRAFT" || kind === "RECORD_DRAFT") {
      const parent = screen === "radio" ? latestNote : screen === "family" ? contactNote : screen === home ? incoming : null;
      if (kind === "REPLY_DRAFT" && (!parent || parent.authorId === activeActor || parent.id === blockedNote)) return unavailable();
      setReplyParentNoteId(kind === "REPLY_DRAFT" ? parent?.id ?? null : null);
      navigateTo("record","forward");
      return;
    }
    if (kind === "NEW_PHOTO" || kind === "NEW_DOCUMENT" || kind === "NEW_STORY") {
      setYaadeinPreset(undefined);
      setYaadeinCreateKind(kind === "NEW_PHOTO" ? "photo" : kind === "NEW_DOCUMENT" ? "document" : "voice");
      navigateTo("yaadein-create","forward");
      return;
    }
    if (kind === "NEXT_TAB" || kind === "PREV_TAB") {
      changeBrowseTab(kind === "NEXT_TAB" ? 1 : -1);
      return;
    }
    if (kind === "SCROLL") {
      setVoiceScroll({ direction: proposal.scroll });
      return;
    }
    if (kind === "OPEN_MEMORIES") {
      navigateTo("yaadein", "tab");
    } else if (kind === "OPEN_MEMORY") {
      // Only address buttons in the current filtered list, then recheck visibility.
      const index = proposal.memoryIndex ?? -1;
      const id = document.querySelectorAll<HTMLElement>("main [data-saathi-memory]")[index]?.dataset.saathiMemory;
      const memory = activeMemories.find(m => m.id === id);
      if (screen !== "yaadein" || !memory || !canViewMemory(memory, activeActor)) {
        setToastMsg(hindiVoice ? "पहले यादें खोलकर सूची में से चुनें।" : "Choose a visible item in Yaadein first.");
        return;
      }
      setSelectedMemoryId(memory.id);
      setYaadeinDetailFromGhar(false);
      navigateTo("yaadein-detail", "forward");
    } else if (kind === "OPEN_FAMILY" || kind === "OPEN_CONTACT" || kind === "OPEN_MESSAGE") {
      if (kind === "OPEN_FAMILY") setSaathiContact(null);
      else {
        const id = proposal.contactId;
        if (!id || id === activeActor || !activeDemoMemberIds.includes(id) || !activeDemoMembers[id]) return;
        setSaathiContact({ id, showMessage: kind === "OPEN_MESSAGE" });
      }
      navigateTo("family", "tab");
    } else if (kind === "OPEN_RADIO") {
      if (!latestNote || latestNote.id === blockedNote) {
        setToastMsg(hindiVoice ? "अभी रेडियो उपलब्ध नहीं है।" : "No radio update available right now.");
        return;
      }
      // Reuse the Ghar player and its selected listening language.
      if (activeAudioKey?.startsWith("calls:") || activeAudioKey?.startsWith("yaadein:")) {
        clearPlayer();
      }
      openSelected();
    } else if (kind === "GO_HOME") {
      navigateTo(home, "tab");
    } else if (kind === "GO_BACK") {
      const previous = saathiHistoryRef.current.pop();
      if (!previous && screen === home) {
        setToastMsg(hindiVoice ? "आप घर पर हैं।" : "You’re already home.");
      }
      navigateTo(previous ?? home, "back");
    } else if (kind === "OPEN_CONVERSATION" || kind === "PLAY_UPDATE" || kind === "DRAFT_REMINDER") {
      saathiProposalSeqRef.current += 1;
      setPendingSaathiProposal({ id: saathiProposalSeqRef.current, proposal });
      navigateTo("calls", "forward");
      return; // Calls owns focus and scrolling to the requested question.
    } else return;
    setVoiceScroll({ direction: proposal.scroll });
  };

  const finishIntro=(entry:Entry,i:number,language?:SupportedLocale)=>{
    setIntro(false);
    setShowSplash(false);
    try{localStorage.setItem(welcomeKey,"1");localStorage.setItem(tourSeen,"1")}catch{}
    if(entry==="skip" && (DEMO_FAMILY_IDS[i]===activeDemoFamilyId || i<0)){if(language)selectAppLanguage(language);return}
    if(entry==="setup"){setSetupLanguage(language??activeDisplayLocale);setSetupFirst(true);setFamilySheetOpen(true);return}
    const family=DEMO_FAMILY_IDS[i];
    const actor=entry==="senior"?"dadi":"rohan";
    if(language){
      saveLanguagePrefs(family,actor,{version:1,displayLocale:language,listeningLocale:language,captureLocale:language});
      if(family===activeDemoFamilyId && actor===activeActor)selectAppLanguage(language);
    }
    if(family===activeDemoFamilyId)changeActor(actor);
    else switchDemoFamily(family,false,undefined,false,actor);
    if(entry==="tour")requestWidget("tour");
  };
  const renderFamily = () => (
    <div
      className={`apna-content apna-trans-tab ${showMiniPlayer ? "has-mini" : ""}`}
    >
      {isPrivateMode && privateFamily.family && privateFamily.session ? (
        <>
          <header className="apna-header">
            <BrandLogo variant="dark" height={28} />
            <span className="apna-sandbox-note">Private family</span>
          </header>
          <DisplayOptions locale={activeDisplayLocale} />
          <h1 className="apna-heading">{privateFamily.family.name}</h1>
          <p className="apna-muted">
            Signed in as {activeDisplayName}. Only members of this household can see shared updates.
          </p>
          <div className="apna-row-list">
            {privateFamily.members.map((m) => {
              const avatarBase = SHARMA_MEMBERS[m.avatar_key] ?? SHARMA_MEMBERS.rohan;
              const isSelf = m.user_id === privateFamily.session?.userId;
              return (
                <div key={m.user_id} className="apna-person-row" style={{ cursor: "default" }}>
                  <FamilyAvatar
                    member={{ ...avatarBase, name: m.display_name, hindiName: m.display_name }}
                    size={48}
                  />
                  <div className="apna-person-body">
                    <p className="apna-person-name">
                      {m.display_name} {isSelf ? "· You" : ""}
                    </p>
                    <p className="apna-person-text">{m.relationship}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <header className="apna-header">
            <BrandLogo variant="dark" height={28} />
            <span className="apna-sandbox-note">{activeDisplayLocale==="en-IN"?"Fictional demo":uiCatalog.home.demoSuffix}</span>
          </header>
          <div className="family-postcard">
            <Street/>
            <div><h1 className="apna-heading">{displayFamilyName}</h1>
            <span>{placeLabel(activeDemoFamily.cities,activeDisplayLocale)}</span></div>
          </div>
          <DisplayOptions locale={activeDisplayLocale} intro={()=>{clearPlayer();setIntro(true)}}/>
          <button
            type="button"
            className="apna-btn-secondary"
            data-testid="family-switch-household"
            onClick={() => setFamilySheetOpen(true)}
            style={{ marginBottom: "8px" }}
          >
            {familyText[activeDisplayLocale].choose}
          </button>
          {contact && (
            <section className="apna-callout" data-saathi-contact={contact.id} aria-live="polite">
              <div className="apna-person-row">
                <FamilyAvatar member={contact} size={48} />
                <div className="apna-person-body">
                  <h2 className="apna-person-name">{hindiVoice ? contact.hindiName : contact.name}</h2>
                  <p className="apna-person-text">{placeLabel(contact.role,activeDisplayLocale)}</p>
                </div>
                <button className="apna-icon-btn" type="button" onClick={() => setSaathiContact(null)}
                  aria-label={hindiVoice ? "कार्ड बंद करें" : "Close card"}><X size={20} /></button>
              </div>
              {!contactNote || contactNote.id === blockedNote ? (
                <p>{hindiVoice ? "अभी कोई संदेश नहीं दिखा सकते।" : "No message available right now."}</p>
              ) : saathiContact?.showMessage ? (
                <p lang={contactNote.locale} style={{ overflowWrap: "anywhere" }}>{contactNote.transcript}</p>
              ) : (
                <button type="button" className="apna-btn-secondary"
                  onClick={() => setSaathiContact({ id: contact.id, showMessage: true })}>
                  {hindiVoice ? contact.hindiName + " का मैसेज दिखाओ" : "Show " + contact.name + "’s latest message"}
                </button>
              )}
            </section>
          )}
          <p className="apna-muted">
            {activeDisplayLocale==="en-IN"?"Choose someone to see APNA through their eyes.":uiCatalog.home.switchPerson}
          </p>
          <div className="apna-row-list family-album">
            {activeDemoMemberIds.map((id) => {
              const m = activeDemoMembers[id];
              const isCurrent = id === activeActor;
              return (
                <button
                  key={id}
                  type="button"
                  className="apna-person-row" aria-pressed={isCurrent}
                  onClick={() => {
                    changeActor(id);
                  }}
                >
                  <FamilyAvatar member={m} size={48} />
                  <div className="apna-person-body">
                    <p className="apna-person-name">
                      {activeDisplayLocale===activeDemoFamily.primaryIndicLocale?m.hindiName:m.name} {isCurrent ? "· "+familyText[activeDisplayLocale].active : ""}
                    </p>
                    <p className="apna-person-text">{placeLabel(m.role,activeDisplayLocale)}</p>
                  </div>
                  <ChevronRight size={18} className="apna-chevron" />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="apna-btn-secondary"
            onClick={() => setResetSheetOpen(true)}
          >
            <RotateCcw size={16} />
            {familyText[activeDisplayLocale].reset}
          </button>
        </>
      )}

      <FamilySyncPanel
        session={privateFamily.session}
        family={privateFamily.family}
        members={privateFamily.members}
        onSessionChange={privateFamily.setSession}
        onRefresh={privateFamily.refreshInbox}
        onSignOut={privateFamily.signOut}
        onContinueDemo={() => navigateTo("ghar", "back")}
      />
    </div>
  );

  // When server disables demo families and private mode is inactive, show a calm unavailable state.
  if (!demoFamiliesEnabled && !isPrivateMode) {
    return (
      <div className="apna-viewport">
        <div className="apna-desktop-layout">
          <main className="apna-shell" data-screen="unavailable">
            <div className="apna-content" style={{ gap: "16px", paddingTop: "32px" }}>
              <BrandLogo variant="dark" height={30} />
              <h1 className="apna-heading">{privateFamily.enabled ? "Connect your family" : "Demo families are turned off"}</h1>
              <p className="apna-muted">
                {privateFamily.enabled ? "Sign in with your own email to see family updates on this device." : "Private family sign-in is unavailable."}
              </p>
              <FamilySyncPanel
                session={privateFamily.session}
                family={privateFamily.family}
                members={privateFamily.members}
                onSessionChange={privateFamily.setSession}
                onRefresh={privateFamily.refreshInbox}
                onSignOut={privateFamily.signOut}
              />
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <Look.Provider value={isPrivateMode?"hi-IN":homeLook(activeDemoFamily)}>
    <div className="apna-viewport" data-family-look={isPrivateMode?undefined:homeLook(activeDemoFamily)}
      style={isPrivateMode?undefined:activeDemoFamily.themeVars as React.CSSProperties}>
      <Offline/>
      {isPrivateMode && privateVoice===companionKey && <PrivatePihu key={companionKey} hi={hindiVoice}
        senior={!!activePrivateMember?.simple_view} close={closePrivateVoice}
        go={where=>{closePrivateVoice();navigateTo(where==="family"?"family":"ghar","tab")}}/>}
      {/* Screen-reader live announcements */}
      <div className="apna-sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* Single shared audio element for persistent playback */}
      {activeAudioUrl && (
        <audio
          ref={sharedAudioRef}
          src={activeAudioUrl}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const audio = e.currentTarget;
            audio.preservesPitch = true;
            audio.playbackRate = activeAudioSource === "narration"
              ? (narrationRates.current.get(audio.currentSrc) ?? 1) : 1;
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
          onDurationChange={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onEnded={() => {
            const q = narrationQueueRef.current;
            if (activeAudioSource === "narration" && q && q.index + 1 < q.chunks.length) {
              const nextIndex = q.index + 1;
              void requestNarration({
                text: q.chunks[nextIndex],
                languageCode: q.languageCode,
                actorId: q.actorId,
                deliveryTone: q.deliveryTone,
                isMixedSource: q.isMixedSource,
                sourceKey: q.sourceKey,
                assetKey: q.assetKey,
                chunkIndex: nextIndex,
                chunksOverride: q.chunks,
              });
              return;
            }
            // Keep the completed queue for full replay until Stop or source replacement.
            setIsPlaying(false);
            setIsCompleted(true);
            setAnnouncement("Playback finished.");
          }}
        />
      )}

      {intro && !isPrivateMode ? <Welcome initialFamily={activeDemoFamilyId} initialLanguage={activeDisplayLocale} finish={finishIntro} allowSetup={allowSetup}/> : showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}

      <div className="apna-desktop-layout">
        {showBottomNav && <div className="wide-nav">
          <BrandLogo height={33}/>
          <BottomNav locale={activeDisplayLocale} active={activeNavTab} onNavigate={handleNav}
            onRecord={()=>{setReplyParentNoteId(null);setReplyTargetPrivate(null);navigateTo("record","forward")}}/>
          {!isPrivateMode && screen!=="family" && <div className="neighbourhood"><Street/><strong>{displayFamilyName}</strong><span>{placeLabel(activeDemoFamily.cities,activeDisplayLocale)}</span></div>}
        </div>}
        <main
          style={!isPrivateMode && activeDemoFamilyId.startsWith("local-") ? activeDemoFamily.themeVars as React.CSSProperties : undefined}
          data-screen={screen}
          onTouchStart={(event) => {
            swipeStart.current = null;
            if (isPrivateMode || (activeActor !== "dadi" && !saathiCompact?.active) ||
              !browseTabs.includes(screen) || event.touches.length !== 1 ||
              (event.target as Element).closest("button, a, input, textarea, select, [role=slider], [role=dialog], [contenteditable], .apna-saathi-strip")) return;
            const { clientX: x, clientY: y } = event.touches[0];
            if (x > 24 && x < window.innerWidth - 24) swipeStart.current = { x, y, screen };
          }}
          onTouchCancel={() => { swipeStart.current = null; }}
          onTouchEnd={(event) => {
            const start = swipeStart.current;
            swipeStart.current = null;
            if (!start || start.screen !== screen || event.touches.length || !event.changedTouches.length ||
                document.querySelector('[role="dialog"]')) return;
            const dx = event.changedTouches[0].clientX - start.x;
            const dy = event.changedTouches[0].clientY - start.y;
            if (Math.abs(dx) >= 64 && Math.abs(dx) > 2 * Math.abs(dy)) changeBrowseTab(dx < 0 ? 1 : -1);
          }}
          className={
            [
              "apna-shell",
              !isPrivateMode ? activeDemoFamily.sceneClass : "",
              (isPrivateMode ? activeAvatarMember.simpleView : activeActor === "dadi") && dadiLargeText
                ? "apna-dadi-large"
                : "",
            ]
              .filter(Boolean)
              .join(" ")
          }
          data-demo-family={isPrivateMode ? undefined : activeDemoFamilyId}
        >
          {!isPrivateMode && demoFamiliesEnabled && (companionWindow.host || floating===companionKey) &&
            <PihuCompanion key={companionKey+activeDisplayLocale} host={companionWindow.host??undefined}
              scene={activeDemoFamily.sceneClass} locale={activeDisplayLocale} senior={currentMember.simpleView}
              fresh={newMail} sender={pihuNote ? senderLabel??"" : ""} due={!!upcoming && Date.parse(upcoming.dueAtIso)<=gharNowTick}
              blocked={companionBlocked || isPlaying || isGeneratingAudio} perch={perch} act={runWidget}
              close={()=>{setFloating(null);companionWindow.host?.close()}}/>}
          {!companionBlocked && !isPlaying && !isGeneratingAudio && perch.ready && !perch.quiet &&
            !companionWindow.host && floating!==companionKey && browseIndex>=0 &&
            <PihuIdleHelp key={companionKey+screen+activeDisplayLocale} scene={activeDemoFamily.sceneClass} locale={activeDisplayLocale}
              label={guidance[activeDisplayLocale][1]}
              help={()=>{
                if(!readyForAction())return;
                requestWidget("tour");navigateTo(home,"tab");
              }}/>}
          {screen === "ghar" && renderGhar()}
          {screen === "dadi-home" && renderDadiHome()}
          {screen === "record" && (
            <RecordView
              replyTo={replyToMember}
              familyName={isPrivateMode && privateFamily.family ? privateFamily.family.name : displayFamilyName}
              samplePrompt={
                isPrivateMode
                  ? undefined
                  : replyToMember
                    ? `${replyToMember.name}, ${activeDemoFamilyId === "chatterjee-sandbox" ? "we can have tea after Thursday’s exam." : activeDemoFamilyId === "iyer-sandbox" ? "let’s practise the first line together." : "when can we talk about this?"}`
                    : currentMember.simpleView
                      ? `${activeDemoMembers[activeDemoFamily.defaultViewer]?.name ?? "beta"}, ${activeDemoFamilyId === "chatterjee-sandbox" ? "call me after your Thursday exam for tea." : activeDemoFamilyId === "iyer-sandbox" ? "tell me your first line on our next call." : "let’s talk on our next call."}`
                      : activeDemoFamily.createSeedNotes()[0]?.transcript
              }
              member={
                isPrivateMode
                  ? activeAvatarMember
                  : {
                      ...activeAvatarMember,
                      locale: demoCaptureLocale === "auto" ? activeDisplayLocale : (demoCaptureLocale ?? activeDisplayLocale),
                    }
              }
              onBack={() =>
                navigateTo(!isPrivateMode && currentMember.simpleView ? "dadi-home" : "ghar", "back")
              }
              onComplete={(captured) => {
                setDraft(captured);
                sending.current = false;
                navigateTo("review", "forward");
              }}
            />
          )}
          {screen === "review" && draft && (
            <ReviewView
              key={draft.audioUrl ?? draft.source}
              member={activeAvatarMember}
              draft={draft}
              members={isPrivateMode ? SHARMA_MEMBERS : activeDemoMembers}
              allowedMemberIds={isPrivateMode ? undefined : activeDemoMemberIds}
              replyTo={isPrivateMode ? undefined : callRecipient ?? replyParent?.authorId}
              replyRecipientUserId={isPrivateMode ? replyTargetPrivate?.recipientUserId : undefined}
              retrying={retrying}
              isSending={isPrivateSending}
              privateRecipients={
                isPrivateMode && privateFamily.session
                  ? privateFamily.members
                      .filter((m) => m.user_id !== privateFamily.session?.userId)
                      .map((m) => ({
                        userId: m.user_id,
                        displayName: m.display_name,
                        relationship: m.relationship,
                      }))
                  : undefined
              }
              onSharePrivate={isPrivateMode ? (t, uid) => void handleSharePrivate(t, uid) : undefined}
              onBack={() => setConfirmDiscard(true)}
              onRecordAgain={() => setConfirmDiscard(true)}
              onRetryTranscribe={() => void handleRetryTranscribe()}
              onShare={handleShareNote}
            />
          )}
          {screen === "radio" && (
            <RadioView
              speakerMember={editionSpeakerMember}
              speakerNameOverride={isPrivateMode ? editionSpeakerMember.name : edition.languageCode === activeDemoFamily.primaryIndicLocale ? editionSpeakerMember.hindiName : undefined}
              edition={edition}
              activeSource={activeAudioSource}
              hasOriginalAudio={hasMatchingOriginalAudio}
              hasActiveAudio={Boolean(activeAudioUrl)}
              isPlaying={isPlaying}
              isCompleted={isCompleted}
              currentTime={currentTime}
              duration={playbackDuration}
              narrationError={narrationError}
              originalAudioError={isPrivateMode ? privateAudioError : null}
              onRetryOriginalAudio={
                isPrivateMode && activePrivateNote?.audio_object_path
                  ? () => loadPrivateSignedAudio(activePrivateNote.id)
                  : undefined
              }
              isGeneratingAudio={isGeneratingAudio}
              onBack={() =>
                navigateTo(!isPrivateMode && activeActor === "dadi" ? "dadi-home" : "ghar", "back")
              }
              pendingLanguage={pendingLanguage}
              retryLanguage={retryLanguage}
              sample={!isPrivateMode && Boolean(latestNote?.isSample)}
              canReply={canReplyToCurrent}
              onSwitchLanguage={(lang) => latestNote && void showEdition(latestNote, lang)}
              onOpenLanguageSheet={
                isPrivateMode
                  ? undefined
                  : () => {
                      setLanguageSheetMode("radio");
                      setLanguageSheetOpen(true);
                    }
              }
              onToggleSource={() => {
                narrationReqSeqRef.current += 1;
                setIsGeneratingAudio(false);
                setNarrationError(null);
                setIsCompleted(false);
                setCurrentTime(0);
                setDuration(0);
                pauseSharedAudio();
                autoplayRef.current = activeAudioSource !== "original" ? latestOriginalUrl ?? null : null;
                narrationQueueRef.current = null;
                failedNarrationChunkRef.current = null;
                setMiniDismissed(false);
                setActiveAudioSource((prev) =>
                  prev === "original" ? "narration" : "original"
                );
              }}
              onTogglePlay={toggleSharedPlay}
              onSeek={handleSeek}
              onReplay={handleReplay}
              onReply={() => {
                if (isPrivateMode) {
                  if (!activePrivateNote || !canReplyToCurrent) return;
                  const sender = privateFamily.members.find(
                    (m) => m.user_id === activePrivateNote.sender_id
                  );
                  if (!sender) return;
                  setReplyTargetPrivate({
                    parentNoteId: activePrivateNote.id,
                    recipientUserId: sender.user_id,
                    recipientName: sender.display_name,
                    recipientAvatar: sender.avatar_key,
                  });
                  setReplyParentNoteId(activePrivateNote.id);
                  navigateTo("record", "forward");
                  return;
                }
                if (!latestNote || latestNote.authorId === activeActor) return;
                setReplyParentNoteId(latestNote.id);
                navigateTo("record", "forward");
              }}
            />
          )}
          {screen === "yaadein" && renderYaadein()}
          {screen === "yaadein-create" && (
            <YaadeinComposer
              kind={yaadeinCreateKind}
              familyId={
                isPrivateMode && privateFamily.family
                  ? privateFamily.family.id
                  : activeDemoFamilyId
              }
              storytellerId={
                isPrivateMode ? (privateFamily.session?.userId ?? "") : activeActor
              }
              storytellerName={activeDisplayName}
              storytellerAvatar={activeAvatarMember.id}
              locale={activeDisplayLocale}
              isPrivateMode={isPrivateMode}
              preset={yaadeinPreset}
              onBack={() => {
                setYaadeinPreset(undefined);
                navigateTo("yaadein", "back");
              }}
              onSave={(newMemory) => {
                if (isPrivateMode) {
                  setToastMsg(
                    activeDisplayLocale === "hi-IN"
                      ? "निजी Yaadein संग्रह अभी चालू नहीं है।"
                      : "Private Yaadein storage isn’t enabled on this server yet."
                  );
                  return;
                }
                setDemoMemories((prev) =>
                  prev.some((m) => m.clientOpId && m.clientOpId === newMemory.clientOpId)
                    ? prev
                    : [newMemory, ...prev]
                );
                setYaadeinPreset(undefined);
                setSelectedMemoryId(newMemory.id);
                setToastMsg(
                  activeDisplayLocale==="en-IN"?"Saved to Yaadein":"✓ "+uiCatalog.nav.yaadein
                );
                navigateTo("yaadein-detail", "forward");
              }}
            />
          )}
          {screen === "yaadein-detail" && selectedMemory && (
            <YaadeinDetailView
              key={`${selectedMemory.id}:${yaadeinDetailFromGhar ? "recipe" : "photo"}`}
              memory={selectedMemory}
              sampleTitle={isPrivateMode?undefined:familyStoryTitle}
              viewerId={isPrivateMode ? (privateFamily.session?.userId ?? "") : activeActor}
              locale={activeDisplayLocale}
              initialShowSecondaryPage={yaadeinDetailFromGhar}
              backLabel={activeDisplayLocale!=="en-IN"?uiCatalog.common.back:yaadeinDetailFromGhar ? "Back to Ghar" : undefined}
              isPlaying={isPlaying}
              isCompleted={isCompleted}
              isGeneratingAudio={isGeneratingAudio}
              narrationError={narrationError}
              activeAudioKey={activeAudioKey}
              activeSource={activeAudioSource}
              onBack={() => {
                clearPlayer();
                const backTarget: ActiveScreen = yaadeinDetailFromGhar ? "ghar" : "yaadein";
                setYaadeinDetailFromGhar(false);
                navigateTo(backTarget, "back");
              }}
              onPlayNarration={(text, lang, assetKey) => {
                void requestNarration({
                  text,
                  languageCode: lang,
                  actorId: selectedMemory.storytellerAvatar,
                  deliveryTone: "everyday",
                  sourceKey: assetKey,
                  assetKey,
                });
              }}
              onPlayOriginal={(origUrl, assetKey) => {
                narrationReqSeqRef.current += 1;
                narrationQueueRef.current = null;
                failedNarrationChunkRef.current = null;
                setIsGeneratingAudio(false);
                setNarrationError(null);
                setIsCompleted(false);
                setCurrentTime(0);
                setDuration(0);
                pauseSharedAudio();
                autoplayRef.current = origUrl;
                setMiniDismissed(false);
                setClip({key: assetKey, text: selectedMemory.approvedText, language: selectedMemory.locale,
                  actor: selectedMemory.storytellerAvatar, original: true, seconds: selectedMemory.originalAudioDurationSec});
                setActiveAudioKey(assetKey);
                setOverrideAudioUrl(origUrl);
                setActiveAudioSource("original");
              }}
              onStopAudio={() => {
                clearPlayer();
              }}
              onTogglePause={toggleSharedPlay}
              onOpenCallPreview={(personName, question, chosenId) => {
                if (!canViewMemory(selectedMemory, activeActor)) return;
                const target = chosenId ?? (selectedMemory.storytellerId !== activeActor
                  ? selectedMemory.storytellerAvatar : selectedMemory.recipientId);
                if (target) openDemoCall(personName, target as ActorId, question);
              }}
              contactOptions={
                !isPrivateMode
                  ? activeDemoMemberIds
                      .filter((id) => id !== activeActor && Boolean(activeDemoMembers[id]))
                      .map((id) => {
                        const m = activeDemoMembers[id];
                        return { id: m.id, name: m.name, hindiName: m.hindiName };
                      })
                  : undefined
              }
              onTakeToCalls={
                !isPrivateMode
                  ? (_personName, question, chosenId, line) => {
                      if (line && !selectedMemory.approvedText.includes(line)) return;
                      if (!canViewMemory(selectedMemory, activeActor)) return;
                      if (chosenId !== undefined && (chosenId === activeActor || !activeDemoMemberIds.includes(chosenId as ActorId) || !activeDemoMembers[chosenId as ActorId])) {
                        return;
                      }
                      const targetActor: ActorId | null =
                        chosenId
                          ? (chosenId as ActorId)
                          : selectedMemory.storytellerAvatar !== activeActor && activeDemoMemberIds.includes(selectedMemory.storytellerAvatar)
                            ? selectedMemory.storytellerAvatar
                            : selectedMemory.recipientId &&
                                selectedMemory.recipientId !== activeActor &&
                                activeDemoMemberIds.includes(selectedMemory.recipientId as ActorId)
                              ? (selectedMemory.recipientId as ActorId)
                              : null;
                      if (!targetActor) return;
                      clearPlayer();
                      setCallsHandoff({
                        sourceKind: "memory",
                        sourceId: selectedMemory.id,
                        sourceRevision: selectedMemory.approvedText,
                        sourceTitle: `From ${selectedMemory.title}`,
                        contactId: targetActor,
                        question,
                        evidenceQuote: (() => {
                          const raw = line ?? selectedMemory.approvedText.trim();
                          if (raw.length <= 120) return raw;
                          const cut = raw.slice(0, 120);
                          const sp = cut.lastIndexOf(" ");
                          return `${(sp > 40 ? cut.slice(0, sp) : cut).trim()}…`;
                        })(),
                        origin: selectedMemory.isSample ? "sample" : "user-kept",
                      });
                      navigateTo("calls", "forward");
                    }
                  : undefined
              }
              onRemoveMemory={(memoryId) => {
                clearPlayer();
                setCallsHandoff((prev) =>
                  prev?.sourceKind === "memory" && prev.sourceId === memoryId
                    ? null
                    : prev
                );
                setReminders((prev) =>
                  prev.filter(
                    (r) => !(r.sourceKind === "memory" && r.sourceId === memoryId)
                  )
                );
                const remover = (prev: YaadeinMemory[]) =>
                  prev.filter((m) => m.id !== memoryId);
                if (isPrivateMode) setPrivateMemories(remover);
                else setDemoMemories(remover);
                if (selectedMemory.imageUrl?.startsWith("blob:")) {
                  URL.revokeObjectURL(selectedMemory.imageUrl);
                }
                if (
                  selectedMemory.originalAudioUrl?.startsWith("blob:") &&
                  !Array.from(clips.current.values()).includes(selectedMemory.originalAudioUrl)
                ) {
                  URL.revokeObjectURL(selectedMemory.originalAudioUrl);
                }
                setSelectedMemoryId(null);
                setToastMsg(
                  activeDisplayLocale === "hi-IN"
                    ? "याद हटाई गई"
                    : "Memory removed from Yaadein"
                );
                navigateTo("yaadein", "back");
              }}
            />
          )}
          {screen === "calls" && renderCalls()}
          {saathiCompact?.active && !saathiSheetOpen && (
            <SaathiPersistentStrip scene={activeDemoFamily.sceneClass}
              isSharmaDadi={!isPrivateMode && activeDemoFamilyId === SANDBOX_FAMILY_ID && activeActor === "dadi"}
              locale={resolveSaathiLocale(activeDisplayLocale, !isPrivateMode && activeDemoFamilyId === SANDBOX_FAMILY_ID && activeActor === "dadi")}
              status={saathiCompact.status}
              muted={saathiCompact.muted}
              audioLevel={saathiCompact.audioLevel}
              goodbyeText={saathiCompact.goodbyeText}
              idleSecondsLeft={saathiCompact.idleSecondsLeft}
              onExpand={() => setSaathiSheetOpen(true)}
              onToggleMute={saathiCompact.toggleMute}
              onStop={saathiCompact.stop}
            />
          )}
          <VoiceGuideSheet scene={activeDemoFamily.sceneClass}
            key={isPrivateMode ? "private" : activeDemoFamilyId + ":" + activeActor}
            onAskPihu={isPrivateMode ? undefined : () => {
              setSaathiStopSignal(n => n + 1);
              setSaathiSheetOpen(false);
              clearPlayer();
              navigateTo(home,"tab");
              requestWidget("ask");
            }}
            screen={screen}
            onVoiceHint={setToastMsg}
            open={saathiSheetOpen}
            locale={resolveSaathiLocale(activeDisplayLocale, activeDemoFamilyId === SANDBOX_FAMILY_ID && activeActor === "dadi")}
            viewerId={activeActor}
            members={isPrivateMode ? SHARMA_MEMBERS : activeDemoMembers}
            allowedMemberIds={isPrivateMode ? undefined : activeDemoMemberIds}
            memberAliases={isPrivateMode ? undefined : activeDemoFamily.memberAliases}
            isSharmaDadi={!isPrivateMode && activeDemoFamilyId === SANDBOX_FAMILY_ID && activeActor === "dadi"}
            isPrivateMode={isPrivateMode}
            canPlayCurrentPrompt={Boolean(playableText)}
            isGeneratingCallsAudio={pendingCallsAudioToken !== null}
            stopSignal={saathiStopSignal}
            onClose={() => setSaathiSheetOpen(false)}
            onMinimizeForNavigation={() => setSaathiSheetOpen(false)}
            onCompactStateChange={setSaathiCompact}
            onBeforeStartVoice={() => {
              if (pendingCallsAudioToken !== null || activeAudioKey?.startsWith("calls:")) {
                narrationReqSeqRef.current += 1;
                callsAudioTokenRef.current += 1;
                setPendingCallsAudioToken(null);
                setIsGeneratingAudio(false);
                if (activeAudioKey?.startsWith("calls:")) clearPlayer();
              }
            }}
            onPlayCurrentPrompt={() => {
              if (!playableText || !resolvedSource || pendingCallsAudioToken !== null) {
                return;
              }
              const key = `calls:${resolvedSource.scopeKey}:${activeDisplayLocale}:${playableText.slice(0, 24)}`;
              const token = ++callsAudioTokenRef.current;
              setPendingCallsAudioToken(token);
              void requestNarration({
                text: playableText,
                languageCode: resolveNoteSourceLocale(playableText, activeDisplayLocale),
                actorId: callsNarrator,
                sourceKey: key,
                assetKey: key,
              }).finally(() => {
                if (callsAudioTokenRef.current === token) {
                  setPendingCallsAudioToken(null);
                }
              });
            }}
            onOpenYaadein={() => navigateTo("yaadein", "tab")}
            onExecuteProposal={executeSaathi}
          />
          {screen === "family" && renderFamily()}

          <BottomSheet open={confirmDiscard && screen==="review" && !!draft && !isPrivateSending}
            title={activeDisplayLocale==="hi-IN"?"संदेश हटा दें?":"Discard this note?"}
            onClose={()=>setConfirmDiscard(false)}>
            <button className="apna-btn-primary" onClick={()=>setConfirmDiscard(false)}>
              {activeDisplayLocale==="hi-IN"?"लिखना जारी रखें":"Keep editing"}
            </button>
            <button className="apna-btn-danger-link" onClick={discardDraft}>
              {activeDisplayLocale==="hi-IN"?"संदेश हटाएँ":"Discard note"}
            </button>
          </BottomSheet>
          {showMiniPlayer && playingClip && <BottomSheet open={clipExpanded} title={clipLabel}
            onClose={()=>setClipExpanded(false)}>
            <p lang={playingClip.language} style={{maxHeight:"40dvh",overflow:"auto",overflowWrap:"anywhere"}}>{playingClip.text}</p>
            {playbackControls}
          </BottomSheet>}
          {showMiniPlayer && (
            <MiniPlayer locale={activeDisplayLocale}
              speakerMember={playingClip ? clipMember : editionSpeakerMember}
              title={playingClip?.text || edition.headline || "Ghar ki khabar"}
              subtitle={playingClip ? clipLabel : activeDisplayLocale !== "en-IN" ? (activeAudioSource === "original" ? uiCatalog.common.originalRecording : uiCatalog.common.aiNarration) + " · " + getLanguageMeta(edition.languageCode).nativeName :
                activeAudioSource === "original"
                  ? edition.languageCode === "hi-IN"
                    ? `${isPrivateMode ? editionSpeakerMember.name : editionSpeakerMember.hindiName} की असली रिकॉर्डिंग`
                    : `${isPrivateMode ? editionSpeakerMember.name : edition.speaker}’s original recording`
                  : edition.languageCode === "hi-IN"
                    ? "फ़ैमिली रेडियो · AI आवाज़"
                    : "Family Radio · AI narration"
              }
              isPlaying={isPlaying}
              currentTime={currentTime}
              duration={playbackDuration}
              onTogglePlay={toggleSharedPlay}
              onExpand={() => playingClip ? setClipExpanded(true) : navigateTo("radio", "forward")}
              onDismiss={() => {
                if (playingClip) clearPlayer(); else pauseSharedAudio();
                setMiniDismissed(true);
              }}
            />
          )}

          {showBottomNav && (
            <BottomNav locale={activeDisplayLocale}
              active={activeNavTab}
              onNavigate={handleNav}
              onRecord={() => {
                setReplyParentNoteId(null);
                setReplyTargetPrivate(null);
                navigateTo("record", "forward");
              }}
            />
          )}
        </main>

        {/* Quiet desktop companion rail (visible >= 960px) */}
        <aside
          inert={screen === "record" || screen === "review"}
          className="apna-desktop-rail"
          aria-label={
            isPrivateMode && privateFamily.family
              ? `${privateFamily.family.name} overview`
              : displayFamilyName+" overview"
          }
        >
          {!isPrivateMode && screen==="ghar" && upcoming && <button className="apna-btn-secondary" onClick={()=>{setFocusedReminderId(upcoming.id);navigateTo("calls","tab")}}><Bell size={17}/>{uiCatalog.home.planCall} · {new Date(upcoming.dueAtIso).toLocaleString(activeDisplayLocale,{dateStyle:"medium",timeStyle:"short"})}</button>}
          {!isPrivateMode && ["family","calls","yaadein"].includes(screen) && (
            <section className="apna-rail-card story-rail">
              <div className="story-heading">
                {screen==="family"?<Pihu scene={activeDemoFamily.sceneClass} size={64} mood={isPlaying?"listening":"happy"} prop="radio"/>:<FamilyAvatar member={currentMember} size={48}/>}
                <strong>{activeDisplayName}</strong>
              </div>
              <button type="button" className="apna-btn-secondary" onClick={()=>{setLanguageSheetMode("ui");setLanguageSheetOpen(true)}}>
                <Globe size={17}/>{uiCatalog.language.myLanguage} · {activeLangMeta.nativeName}
              </button>
              {screen!=="yaadein" && <button type="button" className="apna-btn-secondary" onClick={()=>navigateTo("yaadein","tab")}>
                {words.album}<ChevronRight size={16}/>
              </button>}
              {screen!=="calls" && <button type="button" className="apna-btn-secondary" onClick={()=>navigateTo("calls","tab")}>
                {labels[activeDisplayLocale][0]}<ChevronRight size={16}/>
              </button>}
            </section>
          )}
          {railNote && (
            <div className="apna-rail-card">
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <FamilyAvatar
                    member={
                      isPrivateMode
                        ? editionSpeakerMember
                        : (activeDemoMembers[railNote.authorId] ?? currentMember)
                    }
                    size={36}
                  />
                  <div>
                    <p className="apna-person-name" style={{ fontSize: "14px" }}>
                      {activeDisplayLocale==="en-IN"?"Note from ":uiCatalog.home.latestFromHome+" · "}{railNote.authorName}
                    </p>
                    <p className="apna-muted" style={{ fontSize: "12px" }}>
                      {!showSplash && (activeDisplayLocale==="en-IN"?formatRelativeNoteTime(railNote.createdAt):new Date(railNote.createdAt).toLocaleDateString(activeDisplayLocale,{day:"numeric",month:"short"}))} ·{" "}
                      {getLanguageMeta(railNote.locale).nativeName}
                    </p>
                  </div>
                </div>
              </div>
              <p lang={railNote.locale} className="apna-rail-transcript">“{railNote.transcript}”</p>
              <button
                type="button"
                className="apna-btn-secondary"
                style={{ minHeight: "44px", fontSize: "14px" }}
                onClick={openSelected}
              >
                <Play size={15} fill="currentColor" />
                {uiCatalog.home.openRadio}
              </button>
            </div>
          )}

          {screen === "family" ? null : isPrivateMode && privateFamily.family && privateFamily.session ? (
            <div className="apna-rail-card">
              <h2 className="apna-rail-title">{privateFamily.family.name}</h2>
              <div className="apna-row-list">
                {privateFamily.members.map((m) => {
                  const avatarBase = SHARMA_MEMBERS[m.avatar_key] ?? SHARMA_MEMBERS.rohan;
                  const isSelf = m.user_id === privateFamily.session?.userId;
                  return (
                    <div
                      key={m.user_id}
                      className="apna-person-row"
                      style={{ minHeight: "56px", padding: "8px 6px", cursor: "default" }}
                    >
                      <FamilyAvatar
                        member={{ ...avatarBase, name: m.display_name, hindiName: m.display_name }}
                        size={38}
                      />
                      <div className="apna-person-body">
                        <p className="apna-person-name" style={{ fontSize: "14.5px" }}>
                          {m.display_name} {isSelf ? "· You" : ""}
                        </p>
                        <p className="apna-person-text" style={{ fontSize: "12.5px" }}>
                          {m.relationship}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="apna-rail-card">
              <h2 className="apna-rail-title">{displayFamilyName}</h2>
              <div className="apna-row-list">
                {activeDemoMemberIds.map((id) => {
                  const m = activeDemoMembers[id];
                  const isCurrent = id === activeActor;
                  return (
                    <button
                      key={id}
                      type="button"
                      className="apna-person-row"
                      style={{ minHeight: "56px", padding: "8px 6px" }}
                      onClick={() => {
                        changeActor(id);
                      }}
                    >
                      <FamilyAvatar member={m} size={38} />
                      <div className="apna-person-body">
                        <p
                          className="apna-person-name"
                          style={{ fontSize: "14.5px" }}
                        >
                          {activeDisplayLocale===activeDemoFamily.primaryIndicLocale?m.hindiName:m.name} {isCurrent ? "· "+familyText[activeDisplayLocale].active : ""}
                        </p>
                        <p className="apna-person-text" style={{ fontSize: "12.5px" }}>
                          {placeLabel(m.role,activeDisplayLocale)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Reusable Bottom Sheet: Call Preview (safe — never dials a real number) */}
      <BottomSheet
        open={Boolean(callSheetTarget)}
        title={`${reading[activeDisplayLocale].preview} · ${callSheetTarget?.name ?? ""}` }
        onClose={() => setCallSheetTarget(null)}
      >
        {modalVoiceControls}
        <p className="apna-muted" style={{ fontSize: "15px" }}>
          {previewNotice[activeDisplayLocale]}
        </p>
        {callSheetTarget && !draft && !isPrivateMode && (
          <section className="call-next">
            <div>
              <FamilyAvatar member={activeDemoMembers[callSheetTarget.id]} size={60} />
              <strong>{callSheetTarget.question || laterPrompt}</strong>
            </div>
            {callSheetTarget.question && <span>{laterPrompt}</span>}
            <button type="button" className="apna-btn-primary" data-testid="call-note" onClick={() => continueCall("note")}>
              {leaveNote} · {callSheetTarget.name}
            </button>
            <button type="button" className="apna-btn-secondary" data-testid="call-later" onClick={() => continueCall("reminder")}>
              {remindLater}
            </button>
          </section>
        )}

        <button
          type="button"
          className="apna-btn-secondary"
          onClick={() => {
            setCallSheetTarget(null);
            setToastMsg(uiCatalog.common.done);
          }}
        >
          {activeDisplayLocale === "en-IN" ? "Got it" : uiCatalog.common.done}
        </button>
      </BottomSheet>

      {/* Reusable Bottom Sheet: Confirm Sample Reset */}
      <BottomSheet
        open={resetSheetOpen}
        title="Reset sample family?"
        onClose={() => setResetSheetOpen(false)}
      >
        <p className="apna-muted" style={{ fontSize: "15px" }}>
          Clear this demo’s changes and return to the Sharma family. Other demos in this tab keep their updates.
        </p>
        <button
          type="button"
          className="apna-btn-primary"
          style={{ background: "var(--record)" }}
          onClick={confirmResetSampleData}
        >
          Reset sample data
        </button>
        <button
          type="button"
          className="apna-btn-secondary"
          onClick={() => setResetSheetOpen(false)}
        >
          Cancel
        </button>
      </BottomSheet>

      <LanguageSheet
        open={languageSheetOpen}
        uiLocale={activeDisplayLocale}
        currentLocale={
          languageSheetMode === "radio"
            ? radioItemLocale
            : activeDisplayLocale
        }
        onClose={() => setLanguageSheetOpen(false)}
        onSelect={(next) => {
          if (languageSheetMode === "radio") {
            // Item-only override: NEVER fall through to selectAppLanguage when latestNote is absent!
            const activeSourceNote =
              notes.find((n) => n.id === edition.sourceIds[0]) ?? latestNote;
            if (activeSourceNote) {
              void showEdition(activeSourceNote, next);
            }
            return;
          }
          selectAppLanguage(next);
        }}
        defaultAction={
          languageSheetMode === "radio" && !isPrivateMode && !pendingLanguage && !retryLanguage
            ? {
                label: uiCatalog.language.useAsDefault,
                onTrigger: () => {
                  const chosen = radioItemLocale;
                  setDemoListeningLocale(chosen);
                  saveLanguagePrefs(activeDemoFamilyId, activeActor, {
                    version: 1,
                    displayLocale: activeDisplayLocale,
                    listeningLocale: chosen,
                    captureLocale: demoCaptureLocale ?? activeDisplayLocale,
                  });
                  setToastMsg(
                    interpolate(uiCatalog.language.savedToast, {
                      lang: getLanguageMeta(chosen).nativeName,
                    })
                  );
                },
              }
            : undefined
        }
      />

      <DemoFamilySheet
        key={String(familySheetOpen)}
        homes={homes} allowSetup={allowSetup} startCreating={setupFirst} initialLanguage={setupFirst?setupLanguage:activeDisplayLocale}
        onCreate={home=>{setSetupFirst(false);setHomes(prev=>[...prev,home]);switchDemoFamily(home.id,false,home)}}
        open={familySheetOpen && !isPrivateMode && demoFamiliesEnabled}
        activeFamilyId={activeDemoFamilyId}
        onSelect={(nextId) => {setSetupFirst(false);switchDemoFamily(nextId, false)}}
        onClose={() => {setSetupFirst(false);setFamilySheetOpen(false)}}
      />

      <BottomSheet
        open={Boolean(pendingSwitchFamilyId)}
        title="Discard unsent draft?"
        onClose={() => setPendingSwitchFamilyId(null)}
      >
        <p className="apna-muted" style={{ fontSize: "15px" }}>
          Switching families will discard your current unsent draft. You can stay to finish it first.
        </p>
        <button
          type="button"
          className="apna-btn-primary"
          onClick={() => setPendingSwitchFamilyId(null)}
        >
          Stay
        </button>
        <button
          type="button"
          className="apna-btn-secondary"
          style={{ color: "var(--record)" }}
          onClick={() => {
            if (pendingSwitchFamilyId) switchDemoFamily(pendingSwitchFamilyId, true);
          }}
        >
          Discard and switch
        </button>
      </BottomSheet>

      {toastMsg && screen!=="ghar" && <ToastNotice message={toastMsg} />}
    </div></Look.Provider>
  );
}
