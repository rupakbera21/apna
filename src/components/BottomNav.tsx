"use client";

import React from "react";
import { BookHeart, Home, Mic, Phone, Users } from "lucide-react";

export type NavTab = "ghar" | "yaadein" | "calls" | "family";

interface BottomNavProps {
  active: NavTab;
  onNavigate: (tab: NavTab) => void;
  onRecord: () => void;
}

const TAB_SLOTS: Record<NavTab, number> = {
  ghar: 0,
  yaadein: 1,
  calls: 3,
  family: 4,
};

export function BottomNav({ active, onNavigate, onRecord }: BottomNavProps) {
  const activeSlot = TAB_SLOTS[active];

  return (
    <nav className="apna-bottom-nav" aria-label="Main navigation">
      <span
        className="apna-nav-indicator"
        aria-hidden="true"
        style={{
          transform: `translateX(calc(${activeSlot} * 100%))`,
        }}
      />

      <button
        type="button"
        className={`apna-nav-item ${active === "ghar" ? "active" : ""}`}
        aria-current={active === "ghar" ? "page" : undefined}
        onClick={() => onNavigate("ghar")}
      >
        <Home size={20} strokeWidth={active === "ghar" ? 2.2 : 1.85} />
        <span>Ghar</span>
      </button>

      <button
        type="button"
        className={`apna-nav-item ${active === "yaadein" ? "active" : ""}`}
        aria-current={active === "yaadein" ? "page" : undefined}
        data-tour="memory" onClick={() => onNavigate("yaadein")}
      >
        <BookHeart size={20} strokeWidth={active === "yaadein" ? 2.2 : 1.85} />
        <span>Yaadein</span>
      </button>

      <button
        type="button"
        className="apna-nav-mic"
        aria-label="Record a voice note"
        onClick={onRecord}
      >
        <Mic size={22} strokeWidth={2.1} />
      </button>

      <button
        type="button"
        className={`apna-nav-item ${active === "calls" ? "active" : ""}`}
        aria-current={active === "calls" ? "page" : undefined}
        onClick={() => onNavigate("calls")}
      >
        <Phone size={20} strokeWidth={active === "calls" ? 2.2 : 1.85} />
        <span>Calls</span>
      </button>

      <button
        type="button"
        className={`apna-nav-item ${active === "family" ? "active" : ""}`}
        aria-current={active === "family" ? "page" : undefined}
        onClick={() => onNavigate("family")}
      >
        <Users size={20} strokeWidth={active === "family" ? 2.2 : 1.85} />
        <span>Family</span>
      </button>
    </nav>
  );
}
