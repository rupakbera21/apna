"use client";
import React, { createContext, useContext } from "react";
import { themes, type Home } from "@/lib/home-setup";
import type { SupportedLocale } from "@/lib/contracts";

export const Look = createContext<SupportedLocale>("hi-IN");
export function homeLook(home: Home): SupportedLocale {
  return (
    (Object.keys(themes) as SupportedLocale[]).find(
      (key) => themes[key][0] === home.cities,
    ) ?? home.primaryIndicLocale
  );
}
// Small embroidered motifs. The choice belongs to the household, not the viewer.
const stitch: Record<SupportedLocale, [string, string, string]> = {
  "hi-IN": ["bandhani", "#ae3b28", "M0 -3v.3M-3 0v.3M3 0v.3M0 3v.3"],
  "bn-IN": ["jamdani", "#ad2635", "M0 -4 4 0 0 4 -4 0Z"],
  "ta-IN": ["temple", "#602856", "M-4 3 0 -4 4 3Z"],
  "te-IN": ["ikat", "#9e402d", "M-4 0H-2V-2H0V-4L4 0 0 4V2H-2V0"],
  "kn-IN": ["kasuti", "#754125", "M-4 -3 4 3M-4 3 4 -3M0 -4V4"],
  "ml-IN": ["kasavu", "#146665", "M-4 -2H4M-4 2H4"],
  "mr-IN": ["paithani", "#9c265c", "M-4 3Q-3 -4 4 -3Q4 3 -4 3Z"],
  "gu-IN": ["mirror", "#393074", "M-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M0 0v.2"],
  "pa-IN": ["phulkari", "#b43b26", "M0 0 -3 -3H0V0H3V-3ZM0 0 -3 3H0V0H3V3Z"],
  "or-IN": ["sambalpuri", "#8b3133", "M-4 0 0 -4 4 0 0 4ZM0 -2V2"],
  "en-IN": ["stars", "#394870", "M0 -4 1 -1 4 0 1 1 0 4 -1 1 -4 0 -1 -1Z"],
};
export function useStitch() {
  return stitch[useContext(Look)];
}
export function Embroidery() {
  const [, accent, d] = useStitch();
  return (
    <svg
      aria-hidden="true"
      className="embroidery"
      viewBox="0 0 240 14"
      preserveAspectRatio="xMidYMid slice"
    >
      <g stroke={accent} strokeWidth={1.4} fill="none" strokeLinecap="round">
        {Array.from({ length: 20 }, (_, i) => (
          <path key={i} d={d} transform={"translate(" + (6 + i * 12) + " 7)"} />
        ))}
      </g>
    </svg>
  );
}
