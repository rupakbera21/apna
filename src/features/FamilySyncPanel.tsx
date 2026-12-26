"use client";

import React, { useState } from "react";
import { Copy, Link2, ShieldCheck, Users } from "lucide-react";
import { isPrivateFamilyEnabled } from "@/lib/family-contracts";

interface FamilySyncPanelProps {
  onContinueDemo: () => void;
}

/**
 * Private Family pairing entry panel.
 * Stays hidden when NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED is not "true"
 * so the existing Demo-first production experience stays untouched until
 * the Supabase migration and Auth settings are explicitly approved.
 */
export function FamilySyncPanel({ onContinueDemo }: FamilySyncPanelProps) {
  const [view, setView] = useState<"choose" | "create" | "join">("choose");
  const [familyName, setFamilyName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [inviteToken, setInviteToken] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  if (!isPrivateFamilyEnabled()) {
    return null;
  }

  return (
    <section
      className="apna-callout"
      aria-label="Private family setup"
      style={{ display: "grid", gap: "12px", marginTop: "12px" }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <ShieldCheck size={18} />
        <strong style={{ fontSize: "14px" }}>My Family (Private Beta)</strong>
      </div>

      {view === "choose" && (
        <div style={{ display: "grid", gap: "8px" }}>
          <button
            type="button"
            className="apna-btn-primary"
            style={{ minHeight: "44px" }}
            onClick={() => setView("create")}
          >
            <Users size={16} />
            Create My Family
          </button>
          <button
            type="button"
            className="apna-btn-secondary"
            style={{ minHeight: "44px" }}
            onClick={() => setView("join")}
          >
            <Link2 size={16} />
            Join Family
          </button>
          <button
            type="button"
            className="apna-text-link"
            onClick={onContinueDemo}
          >
            Try Demo (Sharma family)
          </button>
        </div>
      )}

      {view === "create" && (
        <div style={{ display: "grid", gap: "8px" }}>
          <input
            type="text"
            className="apna-textarea"
            style={{ minHeight: "44px" }}
            placeholder="Family name (e.g. Sharma family)"
            value={familyName}
            onChange={(e) => setFamilyName(e.target.value)}
            maxLength={80}
          />
          <input
            type="text"
            className="apna-textarea"
            style={{ minHeight: "44px" }}
            placeholder="Your name (e.g. Rohan)"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={60}
          />
          <p className="apna-muted" style={{ fontSize: "12px", margin: 0 }}>
            Invites expire after 24 hours and work only once. Pair carefully on
            trusted devices.
          </p>
          <button
            type="button"
            className="apna-btn-primary"
            style={{ minHeight: "44px" }}
            disabled={!familyName.trim() || !displayName.trim()}
            onClick={() =>
              setStatus("Sign in with your Supabase session to create your family.")
            }
          >
            Create & invite a family member
          </button>
          <button
            type="button"
            className="apna-text-link"
            onClick={() => {
              setView("choose");
              setStatus(null);
            }}
          >
            Back
          </button>
        </div>
      )}

      {view === "join" && (
        <div style={{ display: "grid", gap: "8px" }}>
          <input
            type="text"
            className="apna-textarea"
            style={{ minHeight: "44px" }}
            placeholder="Paste invitation code"
            value={inviteToken}
            onChange={(e) => setInviteToken(e.target.value)}
            maxLength={128}
          />
          <input
            type="text"
            className="apna-textarea"
            style={{ minHeight: "44px" }}
            placeholder="Your name (e.g. Dadi)"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={60}
          />
          <button
            type="button"
            className="apna-btn-primary"
            style={{ minHeight: "44px" }}
            disabled={!inviteToken.trim() || !displayName.trim()}
            onClick={() =>
              setStatus("Waiting for someone to join — accept explicitly once signed in.")
            }
          >
            <Copy size={16} />
            Accept invitation
          </button>
          <button
            type="button"
            className="apna-text-link"
            onClick={() => {
              setView("choose");
              setStatus(null);
            }}
          >
            Back
          </button>
        </div>
      )}

      {status && (
        <p className="apna-muted" role="status" style={{ fontSize: "12.5px", margin: 0 }}>
          {status}
        </p>
      )}
    </section>
  );
}
