"use client";

import React, { useId } from "react";
import type { FamilyMember } from "@/lib/contracts";

export const portraits = [
  "rohan",
  "dadi",
  "anjali",
  "papa",
  "mili",
  "ma",
  "kavin",
  "paati",
] as const;
export type Portrait = (typeof portraits)[number];

// Skin, hair, fabric, lining, backdrop, face width, blink period.
const paint = {
  rohan: ["#ce8659", "#2b2130", "#225574", "#82b7be", "#ffe0a2", 30, 4.6],
  dadi: ["#d99268", "#e4dcd0", "#bd422b", "#ffce60", "#ffe3b5", 32, 5.3],
  anjali: ["#ba754e", "#302239", "#93537e", "#ffc391", "#efcfde", 29, 3.9],
  papa: ["#bb7249", "#3b3030", "#276050", "#e5d5a2", "#c6ddc5", 32, 5.9],
  mili: ["#b66e4a", "#241b29", "#df6042", "#ffcd60", "#ffd6c5", 28, 4.1],
  ma: ["#d88e62", "#302331", "#fff0d4", "#bb3542", "#bde2df", 30, 4.9],
  kavin: ["#995536", "#231d25", "#156567", "#f5ba46", "#f7d189", 31, 3.8],
  paati: ["#a85e40", "#8b7c7a", "#682e67", "#ffc554", "#ffddae", 30, 5.6],
} as const;

export const FamilyAvatar = React.memo(function FamilyAvatar({
  member,
  size = 48,
  portrait,
  bare = false,
}: {
  member: FamilyMember;
  size?: number;
  portrait?: Portrait;
  bare?: boolean;
}) {
  const who = portrait ?? member.portrait ?? member.id;
  const [skin, hair, shirt, trim, bg, w, pace] = paint[who];
  const k = useId().replace(/:/g, "");
  const ink = "#352027",
    gold = "#ffd366";
  const elder = who === "dadi" || who === "paati",
    sari = elder || who === "ma";
  const bindi = sari || who === "anjali";
  const glasses = elder || who === "mili";
  const hairline = {
    rohan:
      "M25 55 Q12 42 22 26 L15 25 Q28 6 52 11 Q80 1 90 20 L96 18 Q95 27 89 31 Q100 45 87 59 L82 44 Q77 40 76 29 Q56 43 31 38Z",
    dadi: "M23 60 C8 15 41 6 56 14 C83 7 102 33 89 58 L82 47 Q61 35 56 23 Q49 40 28 45Z",
    anjali:
      "M25 60 Q6 13 47 11 Q87 5 92 36 L88 59 L79 40 Q64 39 46 25 Q43 40 29 47Z",
    papa: "M23 62 Q11 22 33 17 Q54 1 82 17 Q99 22 89 60 L83 54 Q86 32 73 30 Q58 38 35 31 Q28 32 27 55Z",
    mili: "M22 61 Q4 21 40 11 C87 -5 105 41 89 61 Q80 51 77 29 Q65 42 41 39 L47 32 Q38 39 28 40Z",
    ma: "M23 61 Q11 39 20 26 Q27 6 55 12 Q87 5 93 35 L88 63 L80 43 Q65 39 53 22 Q49 36 30 43Z",
    kavin:
      "M22 57 Q5 44 19 33 Q8 18 29 17 Q33 3 46 11 Q58 -1 69 11 Q86 6 88 21 Q107 27 92 41 Q96 52 88 57 L80 37 Q73 45 66 35 Q53 45 45 36 Q37 43 28 37Z",
    paati:
      "M24 61 C4 28 31 7 53 13 Q88 4 93 36 L87 61 L81 46 Q58 39 53 22 Q47 39 30 44Z",
  }[who];
  return (
    <span
      className={bare ? "kin-bust" : "apna-avatar-frame"}
      data-portrait={who}
      style={
        {
          width: size,
          height: size,
          background: bare ? "transparent" : bg,
          "--blink": pace + "s",
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      <svg width="100%" height="100%" viewBox="0 0 112 112" fill="none">
        <defs>
          <radialGradient id={k + "s"} cx=".39" cy=".33" r=".73">
            <stop stopColor="#fff0cd" />
            <stop offset=".31" stopColor={skin} stopOpacity=".25" />
            <stop offset=".69" stopColor={skin} stopOpacity=".1" />
            <stop offset="1" stopColor="#551725" stopOpacity=".75" />
          </radialGradient>
          <linearGradient id={k + "f"} x2="0" y2="1">
            <stop stopColor="#fff" stopOpacity=".22" />
            <stop offset="1" stopOpacity=".22" />
          </linearGradient>
        </defs>
        {who === "mili" && (
          <path
            fill={hair}
            d="M17 42C11 64 21 77 10 91Q45 110 58 85Q80 110 103 91Q94 82 95 45Z"
          />
        )}
        {who === "anjali" && (
          <path fill={hair} d="M35 19Q2 9 10 57Q15 81 5 87Q39 92 33 48Z" />
        )}
        {sari && (
          <circle
            cx={who === "paati" ? 86 : 32}
            cy={elder ? 24 : 56}
            r={18}
            fill={hair}
          />
        )}
        <path d="M6 118Q9 86 43 84H69Q102 85 106 118" fill={shirt} />
        <path
          d="M6 118Q9 86 43 84H69Q102 85 106 118"
          fill={"url(#" + k + "f)"}
        />
        <path d="M44 75V89Q56 103 68 89V75" fill={skin} />
        <path d="M44 75V89Q56 97 68 84V75" fill="#692120" opacity=".45" />
        {sari ? (
          <>
            <path d="M87 86L38 116" stroke={trim} strokeWidth="20" />
            <path d="M87 86L38 116" stroke={shirt} strokeWidth="10" />
            <path
              d="M87 86L38 116"
              stroke={gold}
              strokeDasharray="2 4"
              strokeWidth="4"
            />
            <path d="M37 86Q49 113 74 86" stroke={gold} strokeWidth="2" />
          </>
        ) : (
          <path
            d={
              who === "kavin"
                ? "M41 86Q56 112 71 86"
                : "M38 85L48 100L56 94L65 100L74 85"
            }
            stroke={trim}
            strokeWidth="5"
          />
        )}
        <g className="kin-head">
          {[24, 88].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="57" rx="7" ry="9" fill={skin} />
              <ellipse
                cx={x}
                cy="58"
                rx="3"
                ry="5"
                fill="#792e25"
                opacity=".4"
              />
              {(bindi || who === "mili") && (
                <>
                  <circle cx={x} cy="64" r="3" fill={gold} />
                  <path
                    d="M24 67v2"
                    transform={"translate(" + (x - 24) + " 0)"}
                    stroke="#fff0be"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                </>
              )}
            </g>
          ))}
          <rect
            x={56 - w}
            y="17"
            width={2 * w}
            height="72"
            rx={w - 1}
            fill={skin}
          />
          <rect
            x={56 - w}
            y="17"
            width={2 * w}
            height="72"
            rx={w - 1}
            fill={"url(#" + k + "s)"}
          />
          <path d={hairline} fill={hair} />
          <path d={hairline} fill={"url(#" + k + "f)"} />
          {who === "kavin" ? (
            <path
              d="M23 25Q28 16 36 23M40 17Q47 12 52 20M60 17Q69 10 74 19"
              stroke="#695458"
              strokeWidth="3"
              strokeLinecap="round"
            />
          ) : (
            <path
              d={
                sari
                  ? "M48 18Q41 30 28 33M60 18Q71 32 83 32"
                  : "M31 23Q44 15 63 18"
              }
              stroke={elder ? "#fffaf2" : "#c39e91"}
              opacity=".46"
              strokeWidth="3"
              strokeLinecap="round"
            />
          )}
          {who === "paati" &&
            [0, 1, 2, 3, 4].map((i) => (
              <circle
                key={i}
                cx={89 + 6 * Math.sin(i * 0.74)}
                cy={25 + i * 6}
                r="4.4"
                fill={i % 2 ? "#ffedbd" : "#fffcdf"}
              />
            ))}
          {bindi && (
            <circle cx="56" cy="43" r={who === "ma" ? 4 : 3} fill="#a21322" />
          )}
          {[42, 70].map((x) => (
            <g key={x}>
              <ellipse
                cx={x + (x < 50 ? -5 : 5)}
                cy="64"
                rx="7"
                ry="4.5"
                fill="#ee6959"
                opacity=".43"
              />
              <path
                d={`M${x - 7} 48q7 -5 14 -1`}
                stroke={ink}
                opacity=".85"
                strokeWidth={who === "papa" ? 4 : 2.7}
                strokeLinecap="round"
              />
              <g className="kin-eye">
                <ellipse cx={x} cy="56.5" rx="4.3" ry="5.3" fill={ink} />
                <circle cx={x + 1.4} cy="54.4" r="1.55" fill="#fffcf0" />
              </g>
              {glasses && (
                <circle
                  cx={x}
                  cy="57"
                  r={who === "mili" ? 12 : 11}
                  fill="#fff"
                  fillOpacity=".07"
                  stroke={who === "paati" ? "#ffd384" : ink}
                  strokeWidth="2.35"
                />
              )}
            </g>
          ))}
          {glasses && (
            <path d="M53 56Q56 54 59 56" stroke={ink} strokeWidth="2" />
          )}
          <path
            d="M55 58L53 64Q56 66 59 64"
            stroke="#823629"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {who === "paati" && <circle cx="61" cy="64" r="2" fill={gold} />}
          <path d="M46 71Q56 76 66 71Q56 85 46 71" fill="#792c29" />
          <path
            d="M49 73Q56 76 63 73"
            stroke="#fff4d8"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {who === "papa" && (
            <path
              d="M56 69Q46 62 38 75Q48 76 56 72Q64 76 74 75Q67 63 56 69"
              fill={hair}
            />
          )}
        </g>
      </svg>
    </span>
  );
});
