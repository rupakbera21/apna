"use client";

import React, { useEffect, useState } from "react";
import { BrandLogo } from "./BrandLogo";

interface SplashScreenProps {
  onDone: () => void;
}

/**
 * Minimal 1.35s cold-launch signature experience.
 * - Uses the official unmodified APNA wordmark.
 * - Tap or press any key to dismiss immediately.
 * - Plays once per browser tab session; never blocks ready content.
 */
export function SplashScreen({ onDone }: SplashScreenProps) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const exitTimer = window.setTimeout(() => setExiting(true), 1080);
    const doneTimer = window.setTimeout(() => onDone(), 1380);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onDone]);

  const dismiss = () => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(() => onDone(), 240);
  };

  return (
    <div
      className={`apna-splash ${exiting ? "exiting" : ""}`}
      role="button"
      tabIndex={0}
      aria-label="Enter APNA"
      onClick={dismiss}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
          dismiss();
        }
      }}
    >
      <div className="apna-splash-inner">
        <div className="apna-splash-logo">
          <BrandLogo variant="dark" height={46} />
        </div>
        <div className="apna-splash-wave" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
        <p className="apna-splash-tagline">
          Ghar ki awaaz, jahaan bhi ho.
        </p>
      </div>
    </div>
  );
}
