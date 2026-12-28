"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

interface BottomSheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

const DISMISS_THRESHOLD_PX = 90;

const BASE_THEME_PROPS = [
  "--paper",
  "--paper-elevated",
  "--ink",
  "--ink-muted",
  "--primary",
  "--primary-dark",
  "--record",
  "--sunlight",
  "--sunlight-soft",
  "--rule",
  "--rule-strong",
] as const;

const SAATHI_ALIAS_MAP = {
  "--saathi-surface": "--paper",
  "--saathi-aura": "--primary",
  "--saathi-glow": "--sunlight",
  "--saathi-ink": "--ink",
  "--saathi-stop": "--record",
} as const;

function readActiveThemeVars(): Record<string, string> {
  if (typeof document === "undefined") return {};
  const scope =
    document.querySelector<HTMLElement>("main") ??
    document.querySelector<HTMLElement>(".apna-shell") ??
    document.documentElement;
  const shell = document.querySelector<HTMLElement>(".apna-shell");
  const cs = window.getComputedStyle(scope);
  const shellCs = shell ? window.getComputedStyle(shell) : cs;
  const pick = (prop: string) =>
    scope.style.getPropertyValue(prop).trim() ||
    shell?.style.getPropertyValue(prop).trim() ||
    cs.getPropertyValue(prop).trim() ||
    shellCs.getPropertyValue(prop).trim();
  const out: Record<string, string> = {};
  for (const prop of BASE_THEME_PROPS) {
    const v = pick(prop);
    if (v) out[prop] = v;
  }
  for (const [alias, baseProp] of Object.entries(SAATHI_ALIAS_MAP)) {
    const explicit =
      scope.style.getPropertyValue(alias).trim() ||
      shell?.style.getPropertyValue(alias).trim();
    const val = explicit || out[baseProp];
    if (val) out[alias] = val;
  }
  return out;
}

/**
 * Reusable iOS-style bottom sheet with smooth backdrop fade, spring slide-up,
 * interactive swipe-to-dismiss handle, backdrop tap, Escape-key support, and
 * live theme-token propagation from `.apna-shell` into the body portal.
 */
export function BottomSheet({
  open,
  title,
  onClose,
  children,
}: BottomSheetProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const startYRef = useRef<number | null>(null);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [themeVars, setThemeVars] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    const syncTheme = () => setThemeVars(readActiveThemeVars());
    syncTheme();
    if (typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(syncTheme);
    const targets = [
      document.documentElement,
      document.body,
      document.querySelector<HTMLElement>(".apna-shell"),
      document.querySelector<HTMLElement>("main"),
    ].filter((el): el is HTMLElement => Boolean(el));
    for (const target of targets) {
      observer.observe(target, {
        attributes: true,
        attributeFilter: ["style", "class", "data-theme"],
      });
    }
    return () => observer.disconnect();
  }, [open]);

  useEffect(() => {
    if (!open) {
      setDragY(0);
      setIsDragging(false);
      return;
    }
    const prevActive = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        const top = Array.from(document.querySelectorAll('[role="dialog"],dialog[open]')).pop();
        if (top !== closeBtnRef.current?.closest('[role="dialog"]')) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      prevActive?.focus?.();
    };
  }, [open, onClose]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    startYRef.current = e.clientY;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (startYRef.current === null) return;
    const delta = Math.max(0, e.clientY - startYRef.current);
    setDragY(delta);
  };

  const handlePointerEnd = () => {
    if (startYRef.current === null) return;
    const shouldClose = dragY >= DISMISS_THRESHOLD_PX;
    startYRef.current = null;
    setIsDragging(false);
    setDragY(0);
    if (shouldClose) {
      onClose();
    }
  };

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="apna-sheet-backdrop"
      role="presentation"
      style={{
        ...(themeVars as React.CSSProperties),
        opacity: Math.max(0.25, 1 - dragY / 360),
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="apna-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: isDragging
            ? "none"
            : "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <div
          className="apna-sheet-drag-zone"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          aria-hidden="true"
        >
          <div className="apna-sheet-handle" />
        </div>
        <div className="apna-sheet-header">
          <h2 className="apna-sheet-title">{title}</h2>
          <button
            ref={closeBtnRef}
            type="button"
            className="apna-icon-btn"
            aria-label="Close sheet"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        <div className="apna-sheet-body">{children}</div>
      </div>
    </div>,
    document.body
  );
}
