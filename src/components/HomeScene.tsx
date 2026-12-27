"use client";

import React, { useId } from "react";
import type { DemoFamilyId } from "@/lib/demo-families";

interface HomeSceneBackdropProps {
  familyId: DemoFamilyId;
  className?: string;
}

/**
 * Restrained, art-directed architectural/window motif layered softly inside
 * each household's Family Radio card. Decorative only (pointer-events: none).
 */
export function HomeSceneBackdrop({ familyId, className = "" }: HomeSceneBackdropProps) {
  const uid = useId().replace(/:/g, "");

  if (familyId === "chatterjee-sandbox") {
    // Kolkata balcony: muted blue rain streaks, green shutter slats, tiny alpana dot arc
    return (
      <svg
        viewBox="0 0 360 150"
        preserveAspectRatio="none"
        className={`apna-scene-backdrop ${className}`}
        aria-hidden="true"
        focusable="false"
      >
        <g opacity="0.2" stroke="#284B63" strokeWidth="1.5" strokeLinecap="round">
          <line x1="252" y1="8" x2="244" y2="38" />
          <line x1="278" y1="14" x2="268" y2="52" />
          <line x1="306" y1="6" x2="296" y2="44" />
          <line x1="334" y1="18" x2="326" y2="50" />
        </g>
        <g opacity="0.14" fill="#2E614E">
          <rect x="336" y="10" width="16" height="6" rx="2" />
          <rect x="336" y="22" width="16" height="6" rx="2" />
          <rect x="336" y="34" width="16" height="6" rx="2" />
          <rect x="336" y="46" width="16" height="6" rx="2" />
        </g>
        <g opacity="0.16" fill="none" stroke="#9E3B33" strokeWidth="1.4">
          <path d="M12 138 Q36 122 60 138" />
          <circle cx="36" cy="134" r="3" fill="#9E3B33" />
        </g>
      </svg>
    );
  }

  if (familyId === "iyer-sandbox") {
    // Chennai veranda: simple brass-toned kolam geometric lines & soft jasmine leaf shadow
    return (
      <svg
        viewBox="0 0 360 150"
        preserveAspectRatio="none"
        className={`apna-scene-backdrop ${className}`}
        aria-hidden="true"
        focusable="false"
      >
        <g opacity="0.16" fill="none" stroke="#8C6D2E" strokeWidth="1.5">
          <path d="M24 128 C34 114, 54 114, 64 128 C54 142, 34 142, 24 128 Z" />
          <path d="M44 108 C58 118, 58 138, 44 148 C30 138, 30 118, 44 108 Z" />
          <circle cx="44" cy="128" r="2.5" fill="#8C6D2E" />
        </g>
        <g opacity="0.11" fill="#245C46" className="apna-leaf-sway">
          <ellipse cx="322" cy="24" rx="26" ry="9" transform="rotate(-18 322 24)" />
          <ellipse cx="342" cy="48" rx="20" ry="7" transform="rotate(-32 342 48)" />
        </g>
      </svg>
    );
  }

  // Sharma default: warm Jaipur jali lattice arc with sunlight sweep
  return (
    <svg
      viewBox="0 0 360 150"
      preserveAspectRatio="none"
      className={`apna-scene-backdrop ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={`jali-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F2AF4B" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#F2AF4B" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path className="apna-jali-sweep" d="M220 0 H360 V150 H280 Z" fill={`url(#jali-${uid})`} />
      <g opacity="0.15" fill="none" stroke="#9C5D24" strokeWidth="1.4">
        <path d="M28 148 L44 128 L60 148" />
        <path d="M52 148 L68 128 L84 148" />
        <circle cx="56" cy="130" r="2" fill="#9C5D24" />
      </g>
    </svg>
  );
}

interface StoryObjectArtProps {
  kind: "pickle" | "tea" | "programme";
  alt: string;
  size?: number;
}

/**
 * Original object thumbnail illustrations for the three fictional households.
 * Sharma reuses the real mango pickle jar photograph; Chatterjee and Iyer use
 * crisp, warm, scalable local SVG illustrations.
 */
export function StoryObjectArt({ kind, alt, size = 76 }: StoryObjectArtProps) {
  if (kind === "tea") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 80 80"
        role="img"
        aria-label={alt}
        className="apna-story-thumb"
        style={{ background: "#EBF1F5", width: size, height: size, flexShrink: 0 }}
      >
        {/* Rain window frame */}
        <rect x="6" y="6" width="68" height="44" rx="6" fill="#D2E0EA" stroke="#284B63" strokeWidth="1.8" />
        <line x1="40" y1="6" x2="40" y2="50" stroke="#284B63" strokeWidth="1.2" opacity="0.5" />
        <line x1="20" y1="14" x2="16" y2="26" stroke="#284B63" strokeWidth="1.3" strokeLinecap="round" opacity="0.4" />
        <line x1="58" y1="16" x2="54" y2="28" stroke="#284B63" strokeWidth="1.3" strokeLinecap="round" opacity="0.4" />
        {/* Balcony sill */}
        <rect x="4" y="49" width="72" height="25" rx="4" fill="#F2CFC2" />
        {/* Two cups of tea */}
        <g>
          <path className="apna-steam-line" d="M26 36 C24 31, 28 29, 26 24" fill="none" stroke="#9E3B33" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
          <rect x="17" y="40" width="18" height="17" rx="4" fill="#FFFFFF" stroke="#284B63" strokeWidth="1.6" />
          <rect x="19" y="42" width="14" height="4" rx="1.5" fill="#9E5629" />
          <path d="M35 44 h4 a3 3 0 0 1 0 7 h-4" fill="none" stroke="#284B63" strokeWidth="1.5" />
        </g>
        <g>
          <rect x="45" y="42" width="18" height="15" rx="4" fill="#FFFFFF" stroke="#284B63" strokeWidth="1.6" />
          <rect x="47" y="44" width="14" height="4" rx="1.5" fill="#9E5629" />
          <path d="M63 46 h3.5 a2.8 2.8 0 0 1 0 6 H63" fill="none" stroke="#284B63" strokeWidth="1.5" />
        </g>
      </svg>
    );
  }

  if (kind === "programme") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 80 80"
        role="img"
        aria-label={alt}
        className="apna-story-thumb"
        style={{ background: "#FBF5E3", width: size, height: size, flexShrink: 0 }}
      >
        {/* Soft leaf shadow */}
        <ellipse cx="62" cy="18" rx="16" ry="6" fill="#245C46" opacity="0.14" transform="rotate(-24 62 18)" />
        {/* Folded theatre programme */}
        <g transform="rotate(-6 40 42)">
          <rect x="16" y="14" width="48" height="54" rx="5" fill="#FFFFFF" stroke="#8C6D2E" strokeWidth="1.8" />
          <rect x="16" y="14" width="48" height="12" rx="4" fill="#245C46" />
          <circle cx="28" cy="20" r="2.2" fill="#F2DC9F" />
          <circle cx="52" cy="20" r="2.2" fill="#F2DC9F" />
          <line x1="24" y1="36" x2="56" y2="36" stroke="#8C6D2E" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
          <line x1="24" y1="45" x2="50" y2="45" stroke="#245C46" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
          <line x1="24" y1="54" x2="46" y2="54" stroke="#245C46" strokeWidth="1.5" strokeLinecap="round" opacity="0.45" />
          {/* Folded bottom corner */}
          <path d="M54 68 L64 58 L64 68 Z" fill="#F2DC9F" />
        </g>
      </svg>
    );
  }

  // Fallback SVG (used in picker list where compact art works without image network)
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      role="img"
      aria-label={alt}
      className="apna-story-thumb"
      style={{ background: "#FFF2D6", width: size, height: size, flexShrink: 0 }}
    >
      <rect x="24" y="14" width="32" height="10" rx="3" fill="#B33C20" />
      <rect x="20" y="24" width="40" height="44" rx="10" fill="#F3B04C" stroke="#8C4E19" strokeWidth="1.8" />
      <rect x="27" y="34" width="26" height="20" rx="4" fill="#FFFAF1" />
      <line x1="31" y1="41" x2="49" y2="41" stroke="#165846" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="31" y1="47" x2="45" y2="47" stroke="#B33C20" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
