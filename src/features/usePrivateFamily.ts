"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import type { SupportedLocale } from "@/lib/contracts";
import { isPrivateFamilyEnabled } from "@/lib/family-contracts";
import { createClientRequestId } from "@/lib/family-store";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

export interface PrivateSession {
  accessToken: string;
  refreshToken: string | null;
  userId: string;
  email: string | null;
}

export interface PrivateFamilyRow {
  id: string;
  name: string;
  created_by: string;
}

export interface PrivateMemberRow {
  id: string;
  family_id: string;
  user_id: string;
  role: "owner" | "member";
  display_name: string;
  relationship: string;
  preferred_locale: SupportedLocale;
  simple_view: boolean;
  avatar_key: "rohan" | "dadi" | "anjali" | "papa";
}

export interface PrivateNoteRow {
  id: string;
  family_id: string;
  sender_id: string;
  recipient_id: string;
  transcript: string;
  original_transcript: string | null;
  edited: boolean;
  refined: boolean;
  source_locale: SupportedLocale;
  source_type: "live-mic" | "typed";
  duration_sec: number;
  audio_object_path: string | null;
  audio_mime_type: string | null;
  parent_note_id: string | null;
  client_request_id: string;
  read_at: string | null;
  created_at: string;
}

const SESSION_KEY = "apna-private-session-v1";

/**
 * Shared client hook for authenticated Private Family state, inbox fetching,
 * Supabase Realtime WebSocket delivery, idempotent voice-note uploads, signed
 * audio playback URLs, withdrawal, and clean logout.
 */
export function usePrivateFamily(options?: {
  onIncomingNote?: (note: PrivateNoteRow) => void;
  onSignOutCleanup?: () => void;
}) {
  const enabled = isPrivateFamilyEnabled();
  const [session, setSession] = useState<PrivateSession | null>(null);
  const [family, setFamily] = useState<PrivateFamilyRow | null>(null);
  const [members, setMembers] = useState<PrivateMemberRow[]>([]);
  const [notes, setNotes] = useState<PrivateNoteRow[]>([]);
  const [inboxSyncVersion, setInboxSyncVersion] = useState(0);
  const [inboxHasMore, setInboxHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<"idle" | "connected" | "reconnecting">("idle");

  const channelRef = useRef<RealtimeChannel | null>(null);
  const refreshInFlightRef = useRef<Promise<PrivateSession | null> | null>(null);
  const refreshAbortRef = useRef<AbortController | null>(null);
  const refreshEpochRef = useRef<number | null>(null);
  const sessionEpochRef = useRef(0);
  const hasRestoredRef = useRef(false);
  const onIncomingRef = useRef(options?.onIncomingNote);
  const onSignOutRef = useRef(options?.onSignOutCleanup);
  onIncomingRef.current = options?.onIncomingNote;
  onSignOutRef.current = options?.onSignOutCleanup;

  const cancelPendingRefresh = useCallback(() => {
    refreshAbortRef.current?.abort();
    refreshAbortRef.current = null;
    refreshInFlightRef.current = null;
    refreshEpochRef.current = null;
  }, []);

  const teardownRealtime = useCallback(() => {
    const client = getSupabaseBrowserClient();
    if (client && channelRef.current) {
      void client.removeChannel(channelRef.current);
      channelRef.current = null;
    }
    setRealtimeStatus("idle");
  }, []);

  const persistSession = useCallback((next: PrivateSession | null) => {
    setSession((prev) => {
      if ((prev?.userId ?? null) !== (next?.userId ?? null)) {
        sessionEpochRef.current += 1;
        cancelPendingRefresh();
        teardownRealtime();
        setFamily(null);
        setMembers([]);
        setNotes([]);
        setInboxSyncVersion(0);
        setInboxHasMore(false);
        setSyncError(null);
        if (prev && !next) {
          onSignOutRef.current?.();
        } else if (prev && next && prev.userId !== next.userId) {
          onSignOutRef.current?.();
        }
      }
      return next;
    });
    try {
      if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next));
      else localStorage.removeItem(SESSION_KEY);
    } catch {}
  }, [cancelPendingRefresh, teardownRealtime]);

  // Coordinated refresh: concurrent 401s share a single refresh-token rotation call
  // within the SAME session epoch. Sign-out or account switch invalidates synchronously.
  const refreshSession = useCallback(
    async (current: PrivateSession): Promise<PrivateSession | null> => {
      if (!current.refreshToken) return null;
      const epoch = sessionEpochRef.current;
      const expectedUserId = current.userId;

      if (refreshInFlightRef.current && refreshEpochRef.current === epoch) {
        return refreshInFlightRef.current;
      }

      const controller = new AbortController();
      refreshAbortRef.current = controller;
      refreshEpochRef.current = epoch;

      const task = (async () => {
        try {
          const res = await fetch("/api/family/auth/refresh", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refreshToken: current.refreshToken }),
            signal: controller.signal,
          });
          if (controller.signal.aborted || epoch !== sessionEpochRef.current) return null;
          if (!res.ok) return null;
          const data = (await res.json()) as {
            accessToken?: string;
            refreshToken?: string | null;
            user?: { id: string; email: string | null };
          };
          if (controller.signal.aborted || epoch !== sessionEpochRef.current) return null;
          if (!data.accessToken || !data.user?.id || data.user.id !== expectedUserId) return null;
          const rotated: PrivateSession = {
            accessToken: data.accessToken,
            refreshToken: data.refreshToken ?? current.refreshToken,
            userId: data.user.id,
            email: data.user.email,
          };
          if (epoch !== sessionEpochRef.current) return null;
          persistSession(rotated);
          return rotated;
        } catch {
          return null;
        } finally {
          if (refreshAbortRef.current === controller) {
            refreshInFlightRef.current = null;
            refreshAbortRef.current = null;
            refreshEpochRef.current = null;
          }
        }
      })();

      refreshInFlightRef.current = task;
      return task;
    },
    [persistSession]
  );

  const authFetch = useCallback(
    async (url: string, init: RequestInit = {}, overrideSession?: PrivateSession): Promise<Response> => {
      const active = overrideSession ?? session;
      if (!active) throw new Error("Not authenticated");
      const epoch = sessionEpochRef.current;

      const makeHeaders = (jwt: string) => {
        const h = new Headers(init.headers);
        h.set("Authorization", `Bearer ${jwt}`);
        return h;
      };

      let res = await fetch(url, { ...init, headers: makeHeaders(active.accessToken), cache: "no-store" });
      if (epoch !== sessionEpochRef.current) return res;
      if (res.status === 401 && active.refreshToken) {
        const rotated = await refreshSession(active);
        if (epoch !== sessionEpochRef.current || !rotated) return res;
        res = await fetch(url, { ...init, headers: makeHeaders(rotated.accessToken), cache: "no-store" });
      }
      return res;
    },
    [session, refreshSession]
  );

  const signOut = useCallback(async () => {
    // Bump epoch, cancel any pending refresh, and clear ALL local private UI/session state
    // synchronously BEFORE waiting for any remote logout network call.
    sessionEpochRef.current += 1;
    cancelPendingRefresh();
    const activeToken = session?.accessToken;
    teardownRealtime();
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {}
    setSession(null);
    setFamily(null);
    setMembers([]);
    setNotes([]);
    setInboxSyncVersion(0);
    setInboxHasMore(false);
    setLoading(false);
    setSyncError(null);
    onSignOutRef.current?.();

    let remoteRevoked = false;
    if (activeToken) {
      try {
        const res = await fetch("/api/family/auth/logout", {
          method: "POST",
          headers: { Authorization: `Bearer ${activeToken}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { remoteRevoked?: boolean };
          remoteRevoked = Boolean(data.remoteRevoked);
        }
      } catch {
        remoteRevoked = false;
      }
    }
    const client = getSupabaseBrowserClient();
    if (client) {
      await client.auth.signOut().catch(() => {});
    }
    return { signedOut: true as const, remoteRevoked };
  }, [session?.accessToken, cancelPendingRefresh, teardownRealtime]);

  const inboxRequest=useRef(0);
  const refreshInbox = useCallback(
    async (overrideSession?: PrivateSession) => {
      const active = overrideSession ?? session;
      if (!enabled || !active) return;
      const epoch = sessionEpochRef.current;
      const pending=++inboxRequest.current;
      setLoading(true);
      try {
        const [famRes, notesRes] = await Promise.all([
          authFetch("/api/family", {}, active),
          authFetch("/api/family/notes", {}, active),
        ]);
        if (epoch !== sessionEpochRef.current || pending!==inboxRequest.current) return;
        if (famRes.status === 401 || notesRes.status === 401) {
          await signOut();
          return;
        }
        setSyncError(famRes.ok && notesRes.ok ? null : "Unable to sync family updates.");
        if (famRes.ok) {
          const famData = (await famRes.json()) as { family: PrivateFamilyRow | null; members: PrivateMemberRow[] };
          if (epoch !== sessionEpochRef.current || pending!==inboxRequest.current) return;
          const nextMembers = famData.members ?? [];
          const stillMember =
            Boolean(famData.family) && nextMembers.some((m) => m.user_id === active.userId);
          if (!stillMember) {
            setFamily(null);
            setMembers([]);
            setNotes([]);
            setInboxSyncVersion(0);
            setInboxHasMore(false);
            onSignOutRef.current?.();
            return;
          } else {
            setFamily(famData.family);
            setMembers(nextMembers);
          }
        }
        if (notesRes.ok) {
          const noteData = (await notesRes.json()) as { notes: PrivateNoteRow[] };
          if (epoch !== sessionEpochRef.current || pending!==inboxRequest.current) return;
          const nextNotes = noteData.notes ?? [];
          setNotes(nextNotes);
          setInboxHasMore(nextNotes.length >= 50);
          setInboxSyncVersion((v) => v + 1);
        }
      } catch {
        if (epoch === sessionEpochRef.current && pending===inboxRequest.current) {
          setSyncError("Could not refresh your family updates right now.");
        }
      } finally {
        if (epoch === sessionEpochRef.current && pending===inboxRequest.current) {
          setLoading(false);
        }
      }
    },
    [enabled, session, authFetch, signOut]
  );

  // Restore session from localStorage once on mount
  useEffect(() => {
    if (!enabled || hasRestoredRef.current) return;
    hasRestoredRef.current = true;
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as PrivateSession;
      if (parsed.accessToken && parsed.userId) {
        setSession(parsed);
        void refreshInbox(parsed);
      }
    } catch {}
  }, [enabled, refreshInbox]);

  // Authenticated Supabase Realtime subscription for incoming notes, reads & withdrawals
  useEffect(() => {
    if (!enabled || !session?.accessToken || !family?.id) {
      teardownRealtime();
      return;
    }
    const client = getSupabaseBrowserClient();
    if (!client) return;

    const subscribeEpoch = sessionEpochRef.current;
    const subscribedUserId = session.userId;
    client.realtime.setAuth(session.accessToken);
    const channel = client
      .channel(`apna-family-${family.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "voice_notes",
          filter: `family_id=eq.${family.id}`,
        },
        (payload) => {
          if (subscribeEpoch !== sessionEpochRef.current) return;
          const newRow = payload.new as PrivateNoteRow | undefined;
          if (payload.eventType === "INSERT" && newRow?.id) {
            if(newRow.family_id!==family.id || (newRow.sender_id!==subscribedUserId && newRow.recipient_id!==subscribedUserId))return;
            setNotes((prev) => (prev.some((n) => n.id === newRow.id) ? prev : [newRow, ...prev]));
            if (newRow.sender_id !== subscribedUserId) {
              onIncomingRef.current?.(newRow);
            }
          } else {
            // Reconcile reads, withdrawals, or edits via authorised fetch
            void refreshInbox(session);
          }
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") setRealtimeStatus("connected");
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setRealtimeStatus("reconnecting");
        }
      });

    channelRef.current = channel;
    return () => {
      teardownRealtime();
    };
  }, [enabled, session, family?.id, refreshInbox, teardownRealtime]);

  // Refresh on window focus / reconnect
  useEffect(() => {
    if (!enabled || !session) return;
    const onFocus = () => void refreshInbox(session);
    const timer=["http://127.0.0.1:43171","http://127.0.0.1:43173"].includes(location.origin)
      ? window.setInterval(onFocus,realtimeStatus==="connected"?180000:45000) : undefined;
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onFocus);
    };
  }, [enabled, session, refreshInbox,realtimeStatus]);

  const sendPrivateNote = useCallback(
    async (params: {
      recipientId: string;
      transcript: string;
      originalTranscript?: string;
      edited: boolean;
      refined: boolean;
      sourceLocale: SupportedLocale;
      sourceType: "live-mic" | "typed";
      durationSec: number;
      parentNoteId?: string;
      blob?: Blob;
      clientRequestId?: string;
    }) => {
      if (!session || !family) return { ok: false as const, error: "Not connected to a private family." };
      const reqId = params.clientRequestId ?? createClientRequestId();
      const form = new FormData();
      form.append(
        "meta",
        JSON.stringify({
          familyId: family.id,
          recipientId: params.recipientId,
          transcript: params.transcript,
          originalTranscript: params.originalTranscript,
          edited: params.edited,
          refined: params.refined,
          sourceLocale: params.sourceLocale,
          sourceType: params.sourceType,
          durationSec: params.durationSec,
          parentNoteId: params.parentNoteId,
          clientRequestId: reqId,
        })
      );
      if (params.blob && params.blob.size > 0) {
        form.append("file", params.blob, "note.webm");
      }

      const epoch = sessionEpochRef.current;
      const res = await authFetch("/api/family/notes", { method: "POST", body: form });
      if (epoch !== sessionEpochRef.current) {
        return { ok: false as const, error: "Session changed. Please try again.", clientRequestId: reqId };
      }
      const data = (await res.json()) as { note?: PrivateNoteRow; error?: string };
      if (epoch !== sessionEpochRef.current) {
        return { ok: false as const, error: "Session changed. Please try again.", clientRequestId: reqId };
      }
      if (!res.ok || !data.note) {
        return { ok: false as const, error: data.error ?? "Couldn’t send. Try again.", clientRequestId: reqId };
      }
      setNotes((prev) => (prev.some((n) => n.id === data.note!.id) ? prev : [data.note!, ...prev]));
      return { ok: true as const, note: data.note, clientRequestId: reqId };
    },
    [session, family, authFetch]
  );

  const fetchSignedAudioUrl = useCallback(
    async (noteId: string): Promise<string | null> => {
      if (!session) return null;
      const epoch = sessionEpochRef.current;
      const res = await authFetch(`/api/family/notes/${encodeURIComponent(noteId)}/audio`);
      if (epoch !== sessionEpochRef.current || !res.ok) return null;
      const data = (await res.json()) as { signedUrl?: string };
      if (epoch !== sessionEpochRef.current) return null;
      return data.signedUrl ?? null;
    },
    [session, authFetch]
  );

  const markNoteRead = useCallback(
    async (noteId: string) => {
      if (!session) return;
      const epoch = sessionEpochRef.current;
      const res = await authFetch(`/api/family/notes/${encodeURIComponent(noteId)}/read`, {
        method: "POST",
      });
      if (res.ok && epoch === sessionEpochRef.current) {
        setNotes((prev) =>
          prev.map((n) =>
            n.id === noteId ? { ...n, read_at: n.read_at ?? new Date().toISOString() } : n
          )
        );
      }
    },
    [session, authFetch]
  );

  const withdrawNote = useCallback(
    async (noteId: string) => {
      if (!session) return { ok: false as const, withdrawn: false, storageCleaned: false };
      const epoch = sessionEpochRef.current;
      const res = await authFetch("/api/family/notes", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ noteId }),
      });
      if (epoch !== sessionEpochRef.current) {
        return { ok: false as const, withdrawn: false, storageCleaned: false, error: "Session changed." };
      }
      const data = (await res.json()) as {
        withdrawn?: boolean;
        storageCleaned?: boolean;
        error?: string;
      };
      if (epoch !== sessionEpochRef.current) {
        return { ok: false as const, withdrawn: false, storageCleaned: false, error: "Session changed." };
      }
      if (res.ok && data.withdrawn) {
        setNotes((prev) => prev.filter((n) => n.id !== noteId));
        return {
          ok: data.storageCleaned !== false,
          withdrawn: true,
          storageCleaned: data.storageCleaned !== false,
          error: data.storageCleaned === false ? data.error : undefined,
        };
      }
      return {
        ok: false as const,
        withdrawn: Boolean(data.withdrawn),
        storageCleaned: Boolean(data.storageCleaned),
        error: data.error ?? "Couldn’t withdraw update. Try again.",
      };
    },
    [session, authFetch]
  );

  const currentMember = session
    ? members.find((m) => m.user_id === session.userId) ?? null
    : null;

  return {
    enabled,
    session,
    family,
    members,
    currentMember,
    notes,
    inboxSyncVersion,
    inboxHasMore,
    loading,
    syncError,
    realtimeStatus,
    setSession: persistSession,
    refreshInbox,
    sendPrivateNote,
    fetchSignedAudioUrl,
    markNoteRead,
    withdrawNote,
    signOut,
  };
}
