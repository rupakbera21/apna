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

/**
 * Reusable iOS-style bottom sheet with smooth backdrop fade, spring slide-up,
 * interactive swipe-to-dismiss handle, backdrop tap, and Escape-key support.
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
      style={{ opacity: Math.max(0.25, 1 - dragY / 360) }}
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
