"use client";

import Image from "next/image";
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

export function StoryObjectArt({ kind, alt, size = 76 }: StoryObjectArtProps) {
  const photo = {pickle:"mango-pickle-jar.jpg",tea:"balcony.webp",programme:"play.webp"}[kind];
  return <Image src={`/samples/${photo}`} alt={alt} className="apna-story-thumb" width={size} height={size} unoptimized style={{width:size,height:size,objectFit:"cover",flexShrink:0}} />;
}
