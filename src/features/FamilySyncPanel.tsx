"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Copy, Link2, LogOut, ShieldCheck, Trash2, Users } from "lucide-react";
import { isPrivateFamilyEnabled } from "@/lib/family-contracts";

interface SessionState {
  accessToken: string;
  refreshToken?: string | null;
  userId: string;
  email: string | null;
}

interface MemberRow {
  id: string;
  family_id: string;
  user_id: string;
  role: "owner" | "member";
  display_name: string;
  relationship: string;
  preferred_locale: "en-IN" | "hi-IN";
  simple_view: boolean;
  avatar_key: "rohan" | "dadi" | "anjali" | "papa";
}

interface FamilyRow {
  id: string;
  name: string;
  created_by: string;
}

interface FamilySyncPanelProps {
  onContinueDemo: () => void;
}

const SESSION_KEY = "apna-private-session-v1";

/**
 * Private Family pairing & management panel backed by real `/api/family/*` routes.
 * Renders null when NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED is not "true" so the
 * existing Demo-first production experience stays completely untouched until
 * the Supabase migration and Auth settings are explicitly enabled.
 */
export function FamilySyncPanel({ onContinueDemo }: FamilySyncPanelProps) {
  const enabled = isPrivateFamilyEnabled();
  const [session, setSession] = useState<SessionState | null>(null);
  const [family, setFamily] = useState<FamilyRow | null>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [view, setView] = useState<"choose" | "auth" | "create" | "join">("choose");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [familyName, setFamilyName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [relationship, setRelationship] = useState("Family");
  const [preferredLocale, setPreferredLocale] = useState<"en-IN" | "hi-IN">("en-IN");
  const [simpleView, setSimpleView] = useState(false);
  const [inviteToken, setInviteToken] = useState("");
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadFamily = useCallback(async (jwt: string, refreshToken?: string | null) => {
    let activeJwt = jwt;
    let res = await fetch("/api/family", {
      headers: { Authorization: `Bearer ${activeJwt}` },
      cache: "no-store",
    });
    if (res.status === 401 && refreshToken) {
      const refRes = await fetch("/api/family/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
      if (refRes.ok) {
        const refreshed = (await refRes.json()) as {
          accessToken?: string;
          refreshToken?: string | null;
          user?: { id: string; email: string | null };
        };
        if (refreshed.accessToken && refreshed.user?.id) {
          activeJwt = refreshed.accessToken;
          const next: SessionState = {
            accessToken: refreshed.accessToken,
            refreshToken: refreshed.refreshToken ?? refreshToken,
            userId: refreshed.user.id,
            email: refreshed.user.email,
          };
          setSession(next);
          try {
            localStorage.setItem(SESSION_KEY, JSON.stringify(next));
          } catch {}
          res = await fetch("/api/family", {
            headers: { Authorization: `Bearer ${activeJwt}` },
            cache: "no-store",
          });
        }
      }
    }
    if (res.status === 401) {
      setSession(null);
      setFamily(null);
      setMembers([]);
      try {
        localStorage.removeItem(SESSION_KEY);
      } catch {}
      return;
    }
    if (!res.ok) return;
    const data = (await res.json()) as { family: FamilyRow | null; members: MemberRow[] };
    setFamily(data.family);
    setMembers(data.members ?? []);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const urlInvite = params.get("invite");
      if (urlInvite) {
        setInviteToken(urlInvite);
        setView("join");
      }
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SessionState;
        if (parsed.accessToken && parsed.userId) {
          setSession(parsed);
          void loadFamily(parsed.accessToken, parsed.refreshToken);
        }
      }
    } catch {}
  }, [enabled, loadFamily]);

  if (!enabled) return null;

  const isOwner = Boolean(
    session && members.some((m) => m.user_id === session.userId && m.role === "owner")
  );

  const sendOtp = async () => {
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const res = await fetch("/api/family/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not send sign-in code.");
        return;
      }
      setOtpSent(true);
      setStatus("Check your email for the 6-digit sign-in code.");
    } catch {
      setError("Network error while sending sign-in code.");
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async () => {
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const res = await fetch("/api/family/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, token: otp }),
      });
      const data = (await res.json()) as {
        accessToken?: string;
        refreshToken?: string | null;
        user?: { id: string; email: string | null };
        error?: string;
      };
      if (!res.ok || !data.accessToken || !data.user?.id) {
        setError(data.error ?? "Invalid or expired code.");
        return;
      }
      const nextSession: SessionState = {
        accessToken: data.accessToken,
        refreshToken: data.refreshToken ?? null,
        userId: data.user.id,
        email: data.user.email,
      };
      setSession(nextSession);
      try {
        localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
      } catch {}
      setOtp("");
      setOtpSent(false);
      await loadFamily(nextSession.accessToken);
      setView("choose");
      setStatus("Signed in successfully.");
    } catch {
      setError("Network error while verifying code.");
    } finally {
      setBusy(false);
    }
  };

  const createFamily = async () => {
    if (!session) {
      setView("auth");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/family", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({
          familyName,
          displayName,
          relationship: relationship || "Owner",
          preferredLocale,
          simpleView,
          avatarKey: simpleView ? "dadi" : "rohan",
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not create your family.");
        return;
      }
      await loadFamily(session.accessToken);
      setView("choose");
      setStatus("Your family is ready. Invite a family member.");
    } catch {
      setError("Network error while creating family.");
    } finally {
      setBusy(false);
    }
  };

  const acceptInvite = async () => {
    if (!session) {
      setView("auth");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/family/invitations/accept", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({
          token: inviteToken,
          displayName,
          relationship: relationship || "Family",
          preferredLocale,
          simpleView,
          avatarKey: simpleView ? "dadi" : "anjali",
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not join family.");
        return;
      }
      await loadFamily(session.accessToken);
      setInviteToken("");
      setView("choose");
      setStatus("Your family is connected.");
    } catch {
      setError("Network error while accepting invitation.");
    } finally {
      setBusy(false);
    }
  };

  const createInvite = async () => {
    if (!session || !family) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/family/invitations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({ familyId: family.id, expiresInHours: 24 }),
      });
      const data = (await res.json()) as { inviteUrl?: string; error?: string };
      if (!res.ok || !data.inviteUrl) {
        setError(data.error ?? "Could not create invite.");
        return;
      }
      setInviteUrl(data.inviteUrl);
      setStatus("Single-use invite link ready (expires in 24h).");
    } catch {
      setError("Network error while creating invite.");
    } finally {
      setBusy(false);
    }
  };

  const removeMember = async (targetUserId: string) => {
    if (!session || !family) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/family/members", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({ familyId: family.id, targetUserId }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not update membership.");
        return;
      }
      await loadFamily(session.accessToken);
      setStatus(
        targetUserId === session.userId ? "You left this family." : "Member removed."
      );
    } catch {
      setError("Network error while updating membership.");
    } finally {
      setBusy(false);
    }
  };

  const signOut = () => {
    setSession(null);
    setFamily(null);
    setMembers([]);
    setInviteUrl(null);
    setView("choose");
    setStatus("Signed out.");
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {}
  };

  return (
    <section
      className="apna-callout"
      aria-label="Private family setup"
      style={{ display: "grid", gap: "12px", marginTop: "12px" }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <ShieldCheck size={18} />
          <strong style={{ fontSize: "14px" }}>My Family</strong>
        </div>
        {session && (
          <button type="button" className="apna-btn-danger-link" onClick={signOut}>
            <LogOut size={14} /> Sign out
          </button>
        )}
      </div>

      {!session && view === "choose" && (
        <div style={{ display: "grid", gap: "8px" }}>
          <button type="button" className="apna-btn-primary" style={{ minHeight: "44px" }} onClick={() => setView("auth")}>
            Sign in with email
          </button>
          <button type="button" className="apna-text-link" onClick={onContinueDemo}>
            Try Demo (Sharma family)
          </button>
        </div>
      )}

      {!session && view === "auth" && (
        <div style={{ display: "grid", gap: "8px" }}>
          <input
            type="email"
            className="apna-textarea"
            style={{ minHeight: "44px" }}
            placeholder="Your email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {otpSent && (
            <input
              type="text"
              inputMode="numeric"
              className="apna-textarea"
              style={{ minHeight: "44px" }}
              placeholder="6-digit email code"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              maxLength={12}
            />
          )}
          <button
            type="button"
            className="apna-btn-primary"
            style={{ minHeight: "44px" }}
            disabled={busy || !email.trim() || (otpSent && otp.trim().length < 6)}
            onClick={() => void (otpSent ? verifyOtp() : sendOtp())}
          >
            {busy ? "Please wait…" : otpSent ? "Verify & sign in" : "Send sign-in code"}
          </button>
          <button type="button" className="apna-text-link" onClick={() => { setView("choose"); setOtpSent(false); }}>
            Back
          </button>
        </div>
      )}

      {session && !family && view === "choose" && (
        <div style={{ display: "grid", gap: "8px" }}>
          <button type="button" className="apna-btn-primary" style={{ minHeight: "44px" }} onClick={() => setView("create")}>
            <Users size={16} /> Create My Family
          </button>
          <button type="button" className="apna-btn-secondary" style={{ minHeight: "44px" }} onClick={() => setView("join")}>
            <Link2 size={16} /> Join Family
          </button>
        </div>
      )}

      {session && !family && view === "create" && (
        <div style={{ display: "grid", gap: "8px" }}>
          <input type="text" className="apna-textarea" style={{ minHeight: "44px" }} placeholder="Family name" value={familyName} onChange={(e) => setFamilyName(e.target.value)} maxLength={80} />
          <input type="text" className="apna-textarea" style={{ minHeight: "44px" }} placeholder="Your name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={60} />
          <input type="text" className="apna-textarea" style={{ minHeight: "44px" }} placeholder="Relationship (e.g. Grandson)" value={relationship} onChange={(e) => setRelationship(e.target.value)} maxLength={40} />
          <select className="apna-textarea" style={{ minHeight: "44px" }} value={preferredLocale} onChange={(e) => setPreferredLocale(e.target.value as "en-IN" | "hi-IN")}>
            <option value="en-IN">English</option>
            <option value="hi-IN">हिन्दी (Hindi)</option>
          </select>
          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px" }}>
            <input type="checkbox" checked={simpleView} onChange={(e) => setSimpleView(e.target.checked)} />
            Use Simple View (larger text & buttons)
          </label>
          <button type="button" className="apna-btn-primary" style={{ minHeight: "44px" }} disabled={busy || !familyName.trim() || !displayName.trim()} onClick={() => void createFamily()}>
            {busy ? "Creating…" : "Create My Family"}
          </button>
          <button type="button" className="apna-text-link" onClick={() => setView("choose")}>Back</button>
        </div>
      )}

      {session && !family && view === "join" && (
        <div style={{ display: "grid", gap: "8px" }}>
          <input type="text" className="apna-textarea" style={{ minHeight: "44px" }} placeholder="Paste invitation code" value={inviteToken} onChange={(e) => setInviteToken(e.target.value)} maxLength={128} />
          <input type="text" className="apna-textarea" style={{ minHeight: "44px" }} placeholder="Your name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={60} />
          <select className="apna-textarea" style={{ minHeight: "44px" }} value={preferredLocale} onChange={(e) => setPreferredLocale(e.target.value as "en-IN" | "hi-IN")}>
            <option value="hi-IN">हिन्दी (Hindi)</option>
            <option value="en-IN">English</option>
          </select>
          <button type="button" className="apna-btn-primary" style={{ minHeight: "44px" }} disabled={busy || !inviteToken.trim() || !displayName.trim()} onClick={() => void acceptInvite()}>
            {busy ? "Joining…" : "Accept invitation"}
          </button>
          <button type="button" className="apna-text-link" onClick={() => setView("choose")}>Back</button>
        </div>
      )}

      {session && family && (
        <div style={{ display: "grid", gap: "10px" }}>
          <p style={{ margin: 0, fontWeight: 600 }}>{family.name} · {members.length} connected</p>
          <div style={{ display: "grid", gap: "6px" }}>
            {members.map((m) => (
              <div key={m.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13.5px" }}>
                <span>{m.display_name} ({m.relationship}){m.role === "owner" ? " · Owner" : ""}</span>
                {(isOwner && m.user_id !== session.userId) && (
                  <button type="button" className="apna-btn-danger-link" disabled={busy} onClick={() => void removeMember(m.user_id)}>
                    <Trash2 size={14} /> Remove
                  </button>
                )}
              </div>
            ))}
          </div>
          {isOwner && (
            <button type="button" className="apna-btn-secondary" style={{ minHeight: "44px" }} disabled={busy} onClick={() => void createInvite()}>
              <Link2 size={16} /> Invite a family member
            </button>
          )}
          {inviteUrl && (
            <button
              type="button"
              className="apna-text-link"
              onClick={() => {
                void navigator.clipboard?.writeText(inviteUrl);
                setStatus("Invite link copied.");
              }}
            >
              <Copy size={14} /> Copy invite link (expires in 24h)
            </button>
          )}
          <button type="button" className="apna-btn-danger-link" disabled={busy} onClick={() => void removeMember(session.userId)}>
            Leave family
          </button>
        </div>
      )}

      {error && <p role="alert" style={{ margin: 0, fontSize: "12.5px", color: "var(--record)" }}>{error}</p>}
      {status && <p role="status" className="apna-muted" style={{ margin: 0, fontSize: "12.5px" }}>{status}</p>}
    </section>
  );
}
