"use client";

import React, { useId, useState } from "react";
import type { FamilyMember } from "@/lib/contracts";

interface FamilyAvatarProps {
  member: FamilyMember;
  size?: number;
}

const AVATAR_IMAGE_PATHS: Record<FamilyMember["id"], string> = {
  rohan: "/avatars/rohan.png",
  dadi: "/avatars/dadi.png",
  anjali: "/avatars/anjali.png",
  papa: "/avatars/papa.png",
};

/**
 * Renders original local portrait avatars.
 * - If a raster 3D portrait exists at /public/avatars/<id>.png it is used automatically.
 * - Otherwise renders an original soft-3D shaded vector portrait (radial clay
 *   lighting, specular eye highlights, blush, hair sheen, fabric depth) so every
 *   family member looks warm, dimensional, and razor-sharp at any DPI.
 */
export function FamilyAvatar({ member, size = 48 }: FamilyAvatarProps) {
  const [useVector, setUseVector] = useState(true);
  const uid = useId().replace(/:/g, "");

  // Allow optional drop-in PNG override later without code changes
  const rasterSrc = AVATAR_IMAGE_PATHS[member.id];

  const isDadi = member.hairStyle === "bun";
  const isAnjali = member.hairStyle === "ponytail";
  const isPapa = member.hairStyle === "mustache";

  const skinHighlight =
    member.id === "rohan"
      ? "#D59C73"
      : member.id === "dadi"
        ? "#DAA37B"
        : member.id === "anjali"
          ? "#E1AC84"
          : "#BA835C";
  const skinShadow =
    member.id === "rohan"
      ? "#945E39"
      : member.id === "dadi"
        ? "#96613D"
        : member.id === "anjali"
          ? "#9E6945"
          : "#7B4E2F";

  const hairBase = isDadi ? "#9B9A94" : isPapa ? "#362C27" : "#282321";
  const hairHighlight = isDadi ? "#D6D4CC" : isPapa ? "#5C524C" : "#4A433F";

  return (
    <span
      className="apna-avatar-frame"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        background: member.avatarBg,
      }}
    >
      {!useVector && rasterSrc ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={rasterSrc}
          alt={member.name}
          width={size}
          height={size}
          className="apna-avatar-img"
          onError={() => setUseVector(true)}
        />
      ) : (
        <svg
          width={size}
          height={size}
          viewBox="0 0 80 80"
          role="img"
          aria-label={member.name}
          style={{ display: "block" }}
        >
          <defs>
            <radialGradient id={`bg-${uid}`} cx="35%" cy="25%" r="80%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
              <stop offset="55%" stopColor={member.avatarBg} stopOpacity="0" />
              <stop offset="100%" stopColor="#203C32" stopOpacity="0.12" />
            </radialGradient>
            <radialGradient id={`skin-${uid}`} cx="38%" cy="32%" r="68%">
              <stop offset="0%" stopColor={skinHighlight} />
              <stop offset="65%" stopColor={member.skinTone} />
              <stop offset="100%" stopColor={skinShadow} />
            </radialGradient>
            <radialGradient id={`hair-${uid}`} cx="35%" cy="22%" r="72%">
              <stop offset="0%" stopColor={hairHighlight} />
              <stop offset="62%" stopColor={hairBase} />
              <stop offset="100%" stopColor="#1B1715" />
            </radialGradient>
            <linearGradient id={`shirt-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
              <stop offset="45%" stopColor={member.shirtColor} stopOpacity="0" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.2" />
            </linearGradient>
            <radialGradient id={`blush-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#D66D52" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#D66D52" stopOpacity="0" />
            </radialGradient>
            <clipPath id={`clip-${uid}`}>
              <circle cx="40" cy="40" r="40" />
            </clipPath>
          </defs>

          <g clipPath={`url(#clip-${uid})`}>
            {/* Soft dimensional circular studio backdrop */}
            <circle cx="40" cy="40" r="40" fill={member.avatarBg} />
            <circle cx="40" cy="40" r="40" fill={`url(#bg-${uid})`} />

            {/* Subtle neck cast shadow */}
            <ellipse cx="40" cy="59" rx="22" ry="12" fill="#203C32" opacity="0.08" />

            {/* Back hair / bun / ponytail */}
            {isDadi && (
              <>
                <circle cx="54" cy="24" r="11" fill={`url(#hair-${uid})`} />
                <circle cx="52" cy="21" r="4" fill="#FFFFFF" opacity="0.2" />
              </>
            )}
            {isAnjali && (
              <ellipse cx="40" cy="39" rx="21.5" ry="23" fill={`url(#hair-${uid})`} />
            )}

            {/* Shoulders & layered garment */}
            <path
              d="M14 80c2.5-15.5 13-22.5 26-22.5s23.5 7 26 22.5z"
              fill={member.shirtColor}
            />
            <path
              d="M14 80c2.5-15.5 13-22.5 26-22.5s23.5 7 26 22.5z"
              fill={`url(#shirt-${uid})`}
            />
            {/* Collar / shawl detail */}
            {isDadi && (
              <path
                d="M21 75c11-4.5 25-9.5 36-15l5 5.5c-12 6.5-25 12-38 15.5z"
                fill="#E3B146"
              />
            )}
            {isPapa && (
              <path
                d="M32 58l8 8 8-8-3-2-5 5-5-5z"
                fill="#FFFFFF"
                opacity="0.22"
              />
            )}
            {member.hairStyle === "short" && (
              <path
                d="M31 58c3 5 15 5 18 0"
                fill="none"
                stroke="#0F3E31"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            )}

            {/* Neck with under-chin soft shadow */}
            <rect x="33.5" y="49" width="13" height="12" rx="6" fill={`url(#skin-${uid})`} />
            <ellipse cx="40" cy="52.5" rx="7.5" ry="3.2" fill={skinShadow} opacity="0.45" />

            {/* Ears with inner depth */}
            <circle cx="22.5" cy="39.5" r="5" fill={`url(#skin-${uid})`} />
            <circle cx="22.8" cy="39.8" r="2.1" fill={skinShadow} opacity="0.32" />
            <circle cx="57.5" cy="39.5" r="5" fill={`url(#skin-${uid})`} />
            <circle cx="57.2" cy="39.8" r="2.1" fill={skinShadow} opacity="0.32" />

            {/* Tiny gold earrings for Anjali */}
            {isAnjali && (
              <>
                <circle cx="22" cy="43.5" r="1.7" fill="#F2C85B" />
                <circle cx="58" cy="43.5" r="1.7" fill="#F2C85B" />
              </>
            )}

            {/* Sculpted 3D head */}
            <ellipse cx="40" cy="37" rx="17" ry="19.5" fill={`url(#skin-${uid})`} />

            {/* Soft cheek warmth */}
            <ellipse cx="29.5" cy="42.5" rx="4.8" ry="3" fill={`url(#blush-${uid})`} />
            <ellipse cx="50.5" cy="42.5" rx="4.8" ry="3" fill={`url(#blush-${uid})`} />

            {/* Dimensional hair crown */}
            {isDadi && (
              <path
                d="M22.5 34.5c0-11 7.8-18.5 17.5-18.5s17.5 7.5 17.5 18.5c-5-5.5-11.2-8-17.5-8s-12.5 2.5-17.5 8z"
                fill={`url(#hair-${uid})`}
              />
            )}
            {isAnjali && (
              <>
                <path
                  d="M22.5 35.5c0-12 7.8-19 17.5-19s17.5 7 17.5 19c-4.5-6.2-10-8.8-17.5-8.8s-13 2.6-17.5 8.8z"
                  fill={`url(#hair-${uid})`}
                />
                <path
                  d="M29 22.5c5.5-3.2 14.5-3.2 21 0"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  opacity="0.16"
                />
              </>
            )}
            {isPapa && (
              <>
                <path
                  d="M22.5 33.5c0-10.8 7.5-17.5 17.5-17.5s17.5 6.7 17.5 17.5c-4-4.8-9.5-6.8-17.5-6.8s-13.5 2-17.5 6.8z"
                  fill={`url(#hair-${uid})`}
                />
                {/* Subtle silver temple touches */}
                <path d="M23 30c1.5-2.5 3.5-4 5.5-4.5" stroke="#CFCBC2" strokeWidth="2" strokeLinecap="round" fill="none" />
                <path d="M57 30c-1.5-2.5-3.5-4-5.5-4.5" stroke="#CFCBC2" strokeWidth="2" strokeLinecap="round" fill="none" />
              </>
            )}
            {member.hairStyle === "short" && (
              <>
                <path
                  d="M22.5 34.5c-1-12 6.8-19.5 17.5-19.5s18.2 7.2 17.2 19.5c-4.2-5.4-10-7.8-17.2-7.8s-13 2.4-17.5 7.8z"
                  fill={`url(#hair-${uid})`}
                />
                <path
                  d="M31 20.5c5-2.6 13-2.6 18 0"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  opacity="0.18"
                />
              </>
            )}

            {/* Eyebrows */}
            <path
              d="M29.5 33.5c2-1.4 4.8-1.4 6.6-0.2"
              fill="none"
              stroke={isDadi ? "#75746F" : "#2D2520"}
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <path
              d="M43.9 33.3c1.8-1.2 4.6-1.2 6.6 0.2"
              fill="none"
              stroke={isDadi ? "#75746F" : "#2D2520"}
              strokeWidth="1.9"
              strokeLinecap="round"
            />

            {/* Expressive glossy eyes */}
            <circle cx="33" cy="38" r="2.45" fill="#231A15" />
            <circle cx="33.8" cy="37.1" r="0.85" fill="#FFFFFF" />
            <circle cx="47" cy="38" r="2.45" fill="#231A15" />
            <circle cx="47.8" cy="37.1" r="0.85" fill="#FFFFFF" />

            {/* Soft nose bridge */}
            <path
              d="M40 39.2c-0.8 2.2-1.1 3.6 0 4.3 1.1 0.5 2-0.1 2-0.8"
              fill="none"
              stroke={skinShadow}
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity="0.52"
            />

            {/* Dadi bindi & round rim glasses with subtle lens sheen */}
            {isDadi && (
              <>
                <circle cx="40" cy="31" r="2.1" fill="#B33C20" />
                <circle
                  cx="33"
                  cy="38.2"
                  r="5.6"
                  fill="#FFFFFF"
                  fillOpacity="0.14"
                  stroke="#3A3029"
                  strokeWidth="1.5"
                />
                <circle
                  cx="47"
                  cy="38.2"
                  r="5.6"
                  fill="#FFFFFF"
                  fillOpacity="0.14"
                  stroke="#3A3029"
                  strokeWidth="1.5"
                />
                <path
                  d="M38.6 38c0.9-0.8 1.9-0.8 2.8 0"
                  fill="none"
                  stroke="#3A3029"
                  strokeWidth="1.5"
                />
              </>
            )}

            {/* Papa classic tidy moustache */}
            {isPapa && (
              <path
                d="M31.2 46.2c2.8-2.8 6.2-2.7 8.8-0.9 2.6-1.8 6-1.9 8.8 0.9-2.8 1-6.1 0.7-8.8-0.2-2.7 0.9-6 1.2-8.8 0.2z"
                fill="#2E2520"
              />
            )}

            {/* Warm smile */}
            {!isPapa ? (
              <path
                d="M34.5 46.5c2.5 3.1 8.5 3.1 11 0"
                fill="none"
                stroke="#43261B"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
            ) : (
              <path
                d="M36.2 49c2.2 1.8 5.4 1.8 7.6 0"
                fill="none"
                stroke="#43261B"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            )}
          </g>
        </svg>
      )}
    </span>
  );
}
