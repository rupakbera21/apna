"use client";

import React, { useEffect, useState } from "react";
import { BrandLogo } from "./BrandLogo";

interface SplashScreenProps {
  onDone: () => void;
}

/**
 * Signature soft, breathing APNA launch experience.
 * Plays on every page load/reload and can be dismissed immediately on tap/key.
 */
export function SplashScreen({ onDone }: SplashScreenProps) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const exitTimer = window.setTimeout(() => setExiting(true), 2150);
    const doneTimer = window.setTimeout(() => onDone(), 2750);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onDone]);

  const dismiss = () => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(() => onDone(), 420);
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
        <div className="apna-splash-aura" aria-hidden="true" />
        <div className="apna-splash-logo">
          <BrandLogo variant="dark" height={50} />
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
