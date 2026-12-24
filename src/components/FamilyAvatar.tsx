import React from "react";
import type { FamilyMember } from "@/lib/contracts";

interface FamilyAvatarProps {
  member: FamilyMember;
  size?: number;
}

export function FamilyAvatar({ member, size = 48 }: FamilyAvatarProps) {
  const isDadi = member.hairStyle === "bun";
  const isAnjali = member.hairStyle === "ponytail";
  const isPapa = member.hairStyle === "mustache";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={member.name}
      style={{ flexShrink: 0, display: "block", borderRadius: "999px" }}
    >
      <circle cx="32" cy="32" r="32" fill={member.avatarBg} />
      <g>
        {/* Shoulders / clothes */}
        <path
          d="M12 60c2-11 10-16 20-16s18 5 20 16"
          fill={member.shirtColor}
        />
        {isDadi && (
          <path d="M18 56c8-3 18-7 27-11l4 4c-10 5-20 9-29 12z" fill="#E3B146" />
        )}
        {/* Hair behind head */}
        {isDadi && <circle cx="42" cy="19" r="9" fill="#8C8C88" />}
        {isAnjali && (
          <ellipse cx="32" cy="30" rx="16" ry="18" fill="#2E2925" />
        )}
        {/* Neck */}
        <rect x="27" y="40" width="10" height="8" rx="4" fill={member.skinTone} />
        {/* Ears */}
        <circle cx="19" cy="31" r="4" fill={member.skinTone} />
        <circle cx="45" cy="31" r="4" fill={member.skinTone} />
        {/* Head */}
        <ellipse cx="32" cy="29" rx="13" ry="15" fill={member.skinTone} />
        {/* Hair front */}
        {isDadi && (
          <path
            d="M18 28c0-9 6-15 14-15s14 6 14 15c-4-4-9-6-14-6s-10 2-14 6z"
            fill="#8C8C88"
          />
        )}
        {isAnjali && (
          <path
            d="M19 29c0-10 6-15 13-15s13 5 13 15c-4-5-9-7-13-7s-9 2-13 7z"
            fill="#2E2925"
          />
        )}
        {isPapa && (
          <path
            d="M19 27c0-9 6-14 13-14s13 5 13 14c-3-4-7-5-13-5s-10 1-13 5z"
            fill="#3A2F2A"
          />
        )}
        {member.hairStyle === "short" && (
          <path
            d="M19 28c-1-10 5-16 13-16s14 6 13 16c-3-4-7-6-13-6s-10 2-13 6z"
            fill="#2F2D2B"
          />
        )}
        {/* Eyes */}
        <circle cx="27" cy="30" r="1.7" fill="#261D18" />
        <circle cx="37" cy="30" r="1.7" fill="#261D18" />
        {/* Dadi bindi & glasses */}
        {isDadi && (
          <>
            <circle cx="32" cy="24.5" r="1.7" fill="#B33C20" />
            <circle
              cx="27"
              cy="30"
              r="4.2"
              fill="none"
              stroke="#3B322C"
              strokeWidth="1.2"
            />
            <circle
              cx="37"
              cy="30"
              r="4.2"
              fill="none"
              stroke="#3B322C"
              strokeWidth="1.2"
            />
            <line
              x1="31.2"
              y1="30"
              x2="32.8"
              y2="30"
              stroke="#3B322C"
              strokeWidth="1.2"
            />
          </>
        )}
        {/* Papa mustache */}
        {isPapa && (
          <path
            d="M25 36.5c2.2-2.2 4.8-2.2 7-0.8 2.2-1.4 4.8-1.4 7 0.8-2.2 0.8-4.8 0.5-7-0.2-2.2 0.7-4.8 1-7 0.2z"
            fill="#3A2F2A"
          />
        )}
        {/* Smile */}
        {!isPapa && (
          <path
            d="M28 36c2 2.2 6 2.2 8 0"
            fill="none"
            stroke="#3B241A"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        )}
      </g>
    </svg>
  );
}
