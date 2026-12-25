"use client";

import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";

interface BottomSheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Reusable iOS-style bottom sheet with smooth backdrop fade, spring slide-up,
 * drag-handle affordance, backdrop dismissal, and Escape-key support.
 */
export function BottomSheet({
  open,
  title,
  onClose,
  children,
}: BottomSheetProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevActive = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      prevActive?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="apna-sheet-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="apna-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="apna-sheet-handle" aria-hidden="true" />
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
    </div>
  );
}
