"use client";

import React from "react";
import { BookHeart, Home, Mic, Phone, Users } from "lucide-react";

export type NavTab = "ghar" | "yaadein" | "calls" | "family";

interface BottomNavProps {
  active: NavTab;
  onNavigate: (tab: NavTab) => void;
  onRecord: () => void;
}

export function BottomNav({ active, onNavigate, onRecord }: BottomNavProps) {
  return (
    <nav className="apna-bottom-nav" aria-label="Main navigation">
      <button
        type="button"
        className={`apna-nav-item ${active === "ghar" ? "active" : ""}`}
        aria-current={active === "ghar" ? "page" : undefined}
        onClick={() => onNavigate("ghar")}
      >
        <Home size={20} strokeWidth={1.9} />
        <span>Ghar</span>
      </button>

      <button
        type="button"
        className={`apna-nav-item ${active === "yaadein" ? "active" : ""}`}
        aria-current={active === "yaadein" ? "page" : undefined}
        onClick={() => onNavigate("yaadein")}
      >
        <BookHeart size={20} strokeWidth={1.9} />
        <span>Yaadein</span>
      </button>

      <button
        type="button"
        className="apna-nav-mic"
        aria-label="Record a voice note"
        onClick={onRecord}
      >
        <Mic size={22} strokeWidth={2} />
      </button>

      <button
        type="button"
        className={`apna-nav-item ${active === "calls" ? "active" : ""}`}
        aria-current={active === "calls" ? "page" : undefined}
        onClick={() => onNavigate("calls")}
      >
        <Phone size={20} strokeWidth={1.9} />
        <span>Calls</span>
      </button>

      <button
        type="button"
        className={`apna-nav-item ${active === "family" ? "active" : ""}`}
        aria-current={active === "family" ? "page" : undefined}
        onClick={() => onNavigate("family")}
      >
        <Users size={20} strokeWidth={1.9} />
        <span>Family</span>
      </button>
    </nav>
  );
}
