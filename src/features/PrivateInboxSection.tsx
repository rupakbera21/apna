"use client";

import React from "react";
import { ChevronRight, Mic, RefreshCw, Trash2 } from "lucide-react";
import { SHARMA_MEMBERS, formatRelativeNoteTime } from "@/lib/sample-data";
import { FamilyAvatar } from "@/components/FamilyAvatar";
import type { PrivateMemberRow, PrivateNoteRow } from "./usePrivateFamily";

interface PrivateInboxSectionProps {
  familyName: string;
  currentUserId: string;
  members: PrivateMemberRow[];
  notes: PrivateNoteRow[];
  loading: boolean;
  syncError: string | null;
  realtimeStatus: "idle" | "connected" | "reconnecting";
  onRefresh: () => void;
  onOpenNote: (note: PrivateNoteRow) => void;
  onWithdrawNote: (noteId: string) => void;
  onRecord: () => void;
}

export function PrivateInboxSection({
  familyName,
  currentUserId,
  members,
  notes,
  loading,
  syncError,
  realtimeStatus,
  onRefresh,
  onOpenNote,
  onWithdrawNote,
  onRecord,
}: PrivateInboxSectionProps) {
  const memberById = new Map(members.map((m) => [m.user_id, m]));

  return (
    <section aria-label={`${familyName} updates`} style={{ display: "grid", gap: "12px" }}>
      <div className="apna-section-head">
        <h2 className="apna-section-title">
          {familyName}
          {realtimeStatus === "connected" && (
            <span
              className="apna-muted"
              style={{ fontSize: "12px", fontWeight: 500, marginLeft: "8px" }}
            >
              · Live
            </span>
          )}
          {realtimeStatus === "reconnecting" && (
            <span
              className="apna-muted"
              style={{ fontSize: "12px", fontWeight: 500, marginLeft: "8px" }}
            >
              · Reconnecting…
            </span>
          )}
        </h2>
        <button
          type="button"
          className="apna-text-link"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Refresh family updates"
        >
          <RefreshCw size={15} />
          {loading ? "Syncing…" : "Refresh"}
        </button>
      </div>

      {syncError && (
        <div className="apna-error-callout" role="alert">
          {syncError}
        </div>
      )}

      {notes.length === 0 ? (
        <div className="apna-callout" style={{ display: "grid", gap: "10px", textAlign: "center" }}>
          <p style={{ margin: 0, fontWeight: 600 }}>Your family space is ready.</p>
          <p className="apna-muted" style={{ margin: 0, fontSize: "13.5px" }}>
            Record your first voice update to share privately with your family.
          </p>
          <button
            type="button"
            className="apna-btn-primary"
            style={{ minHeight: "44px", maxWidth: "220px", margin: "0 auto" }}
            onClick={onRecord}
          >
            <Mic size={16} /> Record an update
          </button>
        </div>
      ) : (
        <div className="apna-row-list">
          {notes.map((note) => {
            const isSent = note.sender_id === currentUserId;
            const counterpartId = isSent ? note.recipient_id : note.sender_id;
            const counterpart = memberById.get(counterpartId);
            const avatarMember =
              SHARMA_MEMBERS[counterpart?.avatar_key ?? "rohan"] ?? SHARMA_MEMBERS.rohan;
            const isUnread = !isSent && !note.read_at;

            return (
              <div
                key={note.id}
                style={{ display: "flex", alignItems: "center", gap: "6px" }}
              >
                <button
                  type="button"
                  className="apna-person-row"
                  style={{ flex: 1 }}
                  onClick={() => onOpenNote(note)}
                >
                  <FamilyAvatar member={avatarMember} size={46} />
                  <div className="apna-person-body">
                    <div className="apna-person-head">
                      <p className="apna-person-name">
                        {isSent
                          ? `To ${counterpart?.display_name ?? "Family"}`
                          : counterpart?.display_name ?? "Family"}
                        {isUnread && (
                          <span
                            aria-label="Unread update"
                            style={{
                              display: "inline-block",
                              width: "8px",
                              height: "8px",
                              borderRadius: "99px",
                              background: "var(--record)",
                              marginLeft: "6px",
                            }}
                          />
                        )}
                      </p>
                      <span className="apna-person-time">
                        {formatRelativeNoteTime(note.created_at)}
                      </span>
                    </div>
                    <p className="apna-person-text">
                      {note.transcript}
                    </p>
                  </div>
                  <ChevronRight size={18} className="apna-chevron" />
                </button>
                {isSent && (
                  <button
                    type="button"
                    className="apna-icon-btn"
                    aria-label="Withdraw shared update"
                    onClick={() => onWithdrawNote(note.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
