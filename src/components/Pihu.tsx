"use client";
import {useStitch} from "./HomeLook";
import React, { useId } from "react";

export type Mood =
  | "idle"
  | "curious"
  | "delighted"
  | "listening"
  | "connecting"
  | "thinking"
  | "responding"
  | "happy"
  | "fly"
  | "knock"
  | "muted";
export function Pihu({
  scene = "",
  mood = "idle",
  size = 88,
  level = 0,
  prop = "none",
}: {
  scene?: string;
  mood?: string;
  size?: number;
  level?: number;
  prop?: "phone" | "radio" | "none";
}) {
  const id = "pi" + useId().replace(/[^a-z0-9]/gi, "");
  const bengal = scene.endsWith("chatterjee"),
    south = scene.endsWith("iyer");
  const fill = (k: string) => "url(#" + id + k + ")";
  const volume =
    mood === "listening" || mood === "responding"
      ? Math.min(1, Math.sqrt(Math.max(level || 0, 0)) * 1.75)
      : 0;
  const listening = mood === "listening";
  const [trim,accent,motif]=useStitch();
  return (
    <svg
      viewBox="0 0 160 160"
      width={size}
      height={size}
      className="pihu"
      data-mood={mood}
      data-outfit={scene}
      aria-hidden="true"
      style={
        {
          "--lean": 4 + volume * 5 + "deg",
          "--cup": -91 - volume * 17 + "deg",
          "--heard": volume,
          "--lift": -volume * (listening ? 2 : 7) + "px",
          "--flap": -volume * 26 + "deg",
          "--gape": 1 + volume * 1.1,
        } as React.CSSProperties
      }
    >
      <defs>
        {(
          [
            ["coat", "#e89948", "#8e422e"],
            ["bib", "#fffce7", "#ffd69c"],
            ["feather", "#387481", "#123742"],
            ["iris", "#61332d", "#261526"],
            ["gold", "#ffdf69", "#f58c23"],
          ] as const
        ).map(([k, a, b]) => (
          <radialGradient key={k} id={id + k} cx=".4" cy=".22" r=".78">
            <stop stopColor={a} />
            <stop offset="1" stopColor={b} />
          </radialGradient>
        ))}
      </defs>
      <ellipse cx="78" cy="145" rx="43" ry="5" fill="#503128" opacity=".13" />
      <g className="pi-hop">
        <g fill="none" stroke="#a94e21" strokeWidth="5" strokeLinecap="round">
          <path d="M67 130v10l-9 3m9-3 2 4M93 130v10l9 3m-9-3-2 4" />
        </g>
        <path
          fill={fill("feather")}
          d="M69 123Q9 133 11 102q7 4 17 1-18-6-14-17 22 15 55 11"
        />
        <g className="pi-breathe">
          <ellipse cx="80" cy="103" rx="46" ry="35" fill={fill("coat")} />
          <ellipse cx="80" cy="109" rx="34" ry="29" fill={fill("bib")} />
          <path
            d="M65 115q6 6 11 0m6 6q5 5 9 0"
            stroke="#dd9855"
            strokeWidth="3"
            opacity=".5"
            fill="none"
            strokeLinecap="round"
          />
          <g className="pi-wing">
            <path
              d="M45 84Q19 84 22 126q13 1 26-11c0 0-5 9 1 8q24-26-4-39"
              fill={fill("feather")}
            />
            <path
              d="M31 103q1-9 11-12m-7 21 10-10"
              fill="none"
              stroke="#9ec3b0"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </g>
          <g data-pihu-scarf="" fill="var(--primary)">
            <path d="M98 91q27 12 37-3l-4 12 8 6q-23 10-41-6" />
            <path d="M39 83q41 18 82-1l-3 14-39 17-37-16Z" />
          </g>
          <g data-trim={trim}>
            <path
              d="M42 89Q81 108 119 89L113 103Q80 126 47 103Z"
              fill={bengal ? "#fff4dc" : accent}
            />
            <path
              d="M47 101Q80 124 113 101"
              stroke={bengal ? accent : "#ffd570"}
              fill="none"
              strokeWidth="3"
            />
            {trim==="temple" ? (
              <path
                d="m50 101 7-4 2 9 8-6 2 10 9-9 6 10 9-10 2 7 8-10 2 6 7-8"
                fill="#ffcf58"
              />
            ) : (
              [57, 68, 92, 103].map((x, i) => (
                <path
                  key={x}
                  transform={`translate(${x} ${i === 0 || i === 3 ? 101 : 105})`}
                  d={motif}
                  fill="none"
                  stroke={bengal ? accent : "#ffec9e"}
                  strokeWidth={trim==="bandhani"?2:1.45}
                  strokeLinecap="round"
                />
              ))
            )}
            <circle cx="80" cy="110" r="6" fill={fill("gold")} />
            <circle cx="80" cy="110" r="3" fill={south ? "#107563" : accent} />
          </g>
          <g className="pi-head">
            <path
              fill={fill("coat")}
              d="M26 63C25 35 45 20 66 19Q55 10 62 6q9-3 21 11Q86 3 97 6q6 2-4 13c28 3 43 22 41 48-1 25-22 33-54 33S25 92 26 63Z"
            />
            <path
              fill="#65382f"
              d="M26 60Q26 35 52 29q16-3 28 14Q96 23 114 33q18 9 20 29L80 87Z"
            />
            <path
              fill={fill("bib")}
              d="M80 58Q56 18 34 53C14 88 53 98 80 98s65-10 46-45Q104 18 80 58"
            />
            {[55, 105].map((x, i) => (
              <g key={x} transform={"translate(" + x + " 63)"}>
                <ellipse
                  cx={i ? 9 : -9}
                  cy="15"
                  rx="9"
                  ry="5"
                  fill="#fa8561"
                  opacity=".62"
                />
                <path
                  stroke="#743d2b"
                  strokeWidth="3"
                  strokeLinecap="round"
                  d="M-7-18q6-5 13-1"
                  fill="none"
                />
                <g className="pi-eye">
                  <ellipse rx="13" ry="15" fill="#fffdf6" />
                  <ellipse
                    cx={i ? -2 : 2}
                    rx="10.5"
                    ry="13"
                    fill={fill("iris")}
                  />
                  <circle cx="-2" cy="-5" r="4" fill="white" />
                  <circle cx="5" cy="4" r="2" fill="#ffe4a3" />
                </g>
                <path
                  className="pi-smile"
                  d="M-9 2Q0-10 9 2"
                  stroke="#49212b"
                  strokeWidth="4"
                  fill="none"
                  strokeLinecap="round"
                />
              </g>
            ))}
            {(mood==="happy" || mood==="delighted") && <g fill="#e95c56" opacity=".5">
              <ellipse cx="48" cy="79" rx="9" ry="4"/><ellipse cx="112" cy="79" rx="9" ry="4"/>
            </g>}
            {mood==="delighted" && <g className="pi-hearts" fill="#ce4543">
              <path d="M17 39C-2 27 12 17 17 25C24 16 34 29 17 39Z"/>
              <path d="M142 52C126 42 137 32 142 39C149 30 158 43 142 52Z"/>
            </g>}
            <path className="pi-beak" d="M70 73q10 20 20 0" fill="#922c23" />
            <path d="M70 73q10-13 20 0L80 78Z" fill={fill("gold")} />
            {south ? (
              <g>
                <path
                  d="M114 32Q90 6 126 19L119 28Q145 10 137 37Z"
                  fill="#37775a"
                />
                {[0, 1, 2, 3].map((i) => (
                  <g
                    key={i}
                    transform={
                      "translate(" + (108 + 8 * i) + " " + (23 + 8 * i) + ")"
                    }
                  >
                    <circle r="8" fill={trim==="phulkari"?"#ffbc42":trim==="stars"?"#c7d1ff":"#ffffe9"} />
                    <circle r="3" fill={trim==="kasuti"?"#ba4c38":"#ffbb53"} />
                  </g>
                ))}
              </g>
            ) : bengal ? (
              <g transform="translate(119 34)">
                <path
                  d="M-7 0Q-33-9-23-21Q-5-20-7 0M3-4Q4-25 22-20Q20-5 3-4"
                  fill="#287251"
                />
                {[0, 72, 144, 216, 288].map((a) => (
                  <ellipse
                    key={a}
                    transform={"rotate(" + a + ")"}
                    cy="-9"
                    rx="6"
                    ry="10"
                    fill="#df403c"
                  />
                ))}
                <circle r="5" fill="#ffd158" />
              </g>
            ) : (
              <g>
                <path
                  d="M109 26Q83 27 91 9Q108 9 111 21Q115 0 134 12Q135 29 109 26"
                  fill="#ca4527"
                  stroke="#ffd46a"
                  strokeWidth="2"
                />
                <path
                  d="M96 15l7 6m21-6-6 6"
                  stroke="#fff5c1"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <path
                  fill={fill("gold")}
                  d="M119 17l5 10 10 3-10 5-5 10-4-10-10-5 10-3Z"
                />
              </g>
            )}
          </g>
          {listening && (
            <g
              className="pi-sound"
              fill="none"
              stroke="var(--primary)"
              strokeWidth="3.5"
              strokeLinecap="round"
            >
              <path d="M143 59q7 6 2 14" />
              <path d="M149 53q12 10 4 24" />
            </g>
          )}
          <g className="pi-wave">
            {prop === "phone" && (
              <g transform="rotate(-22 124 97)">
                <rect
                  x="115"
                  y="73"
                  width="26"
                  height="46"
                  rx="6"
                  fill="#132e36"
                  stroke="#fff0bd"
                  strokeWidth="2"
                />
                <rect
                  x="118"
                  y="80"
                  width="20"
                  height="32"
                  rx="3"
                  fill="#9bdfc4"
                />
                <path
                  d="M124 88q-3 10 8 15l3-5-5-2-2 2-2-5 2-2Z"
                  fill="#175448"
                />
              </g>
            )}
            {prop === "radio" && (
              <g transform="rotate(10 120 110)">
                <path stroke="#50332b" strokeWidth="3" d="M136 98l9-27" />
                <rect
                  x="96"
                  y="96"
                  rx="6"
                  width="48"
                  height="32"
                  fill="#e15a32"
                  stroke="#fff0c6"
                  strokeWidth="3"
                />
                <circle cx="111" cy="112" r="10" fill="#493335" />
                <path
                  d="M104 109h14m-14 6h14m8-9h11"
                  stroke="#fff2b9"
                  strokeWidth="3"
                />
                <circle cx="130" cy="117" r="4" fill="#ffda6e" />
              </g>
            )}
            <path
              d="M111 93q14-7 21 14l-1 6-7-4 1 6q-24-6-14-22"
              fill={fill("feather")}
            />
            {listening && (
              <path
                d="M114 97q7 0 12 8m-12-3 6 6"
                fill="none"
                stroke="#a9d5ba"
                strokeWidth="2"
                strokeLinecap="round"
              />
            )}
          </g>
        </g>
      </g>
    </svg>
  );
}
