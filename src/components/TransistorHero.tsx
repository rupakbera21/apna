import React from "react";

interface TransistorHeroProps {
  className?: string;
  showBackdrop?: boolean;
  isPlaying?: boolean;
}

/**
 * Original flat vintage transistor radio illustration matching APNA's warm
 * Indian household visual system. Signal arcs animate strictly during real playback.
 */
export function TransistorHero({
  className,
  showBackdrop = false,
  isPlaying = false,
}: TransistorHeroProps) {
  const combinedClass = [
    className ?? "",
    isPlaying ? "apna-radio-playing" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <svg
      viewBox="0 0 260 210"
      className={combinedClass}
      aria-hidden="true"
      focusable="false"
    >
      {/* Warm amber sun */}
      <circle cx="152" cy="112" r="78" fill={showBackdrop ? "#F2AF4B" : "#F3B04C"} />

      {/* Subtle signal arcs (animate only when audio is actively playing) */}
      <g className="apna-signal-group">
        <path
          d="M90 52c8-7 20-8 29-2"
          fill="none"
          stroke="#FFF4DC"
          strokeWidth="3.5"
          strokeLinecap="round"
          opacity="0.8"
          className="apna-signal-arc-1"
        />
        <path
          d="M177 54c7-2 14 1 18 7"
          fill="none"
          stroke="#FFF4DC"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.7"
          className="apna-signal-arc-2"
        />
      </g>

      {/* Sage ground shadow */}
      <path
        d="M26 196h228v14H26z"
        fill={showBackdrop ? "#5E8B6E" : "#3E755C"}
        opacity={showBackdrop ? "0.95" : "0.75"}
      />

      {/* Antenna */}
      <line
        x1="150"
        y1="88"
        x2="112"
        y2="24"
        stroke="#FFF4DC"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="112" cy="24" r="4.5" fill="#FFF4DC" />

      {/* Radio body tilted slightly for warmth */}
      <g transform="rotate(-7 148 136)">
        {/* Handle */}
        <path
          d="M108 90v-14a8 8 0 0 1 8-8h58a8 8 0 0 1 8 8v14"
          fill="none"
          stroke="#FFF1D6"
          strokeWidth="5"
          strokeLinecap="round"
        />
        {/* Outer terracotta shell */}
        <rect
          x="74"
          y="88"
          width="148"
          height="94"
          rx="16"
          fill="#A93C1E"
        />
        {/* Inner cream face */}
        <rect
          x="82"
          y="96"
          width="132"
          height="78"
          rx="11"
          fill="#FFECC8"
        />
        {/* Speaker circle & grille */}
        <circle cx="118" cy="135" r="29" fill="#2A241E" />
        {[114, 121, 128, 135, 142, 149, 156].map((y) => (
          <line
            key={y}
            x1="92"
            y1={y}
            x2="144"
            y2={y}
            stroke="#C77847"
            strokeWidth="2.4"
            opacity="0.8"
          />
        ))}
        {/* Tuning dial window */}
        <rect x="155" y="106" width="50" height="24" rx="4" fill="#1F4D40" />
        {[162, 168, 174, 180, 186, 192, 198].map((x, idx) => (
          <line
            key={x}
            x1={x}
            y1={idx % 2 === 0 ? "111" : "115"}
            x2={x}
            y2="125"
            stroke="#FFF4DC"
            strokeWidth="1.6"
          />
        ))}
        {/* Red tuning needle */}
        <line
          x1="183"
          y1="108"
          x2="183"
          y2="128"
          stroke="#E15A31"
          strokeWidth="2.4"
        />
        {/* Knobs */}
        <circle cx="169" cy="153" r="11.5" fill="#9E391C" />
        <circle cx="169" cy="151" r="9.5" fill="#DC7636" />
        <line
          x1="169"
          y1="143"
          x2="169"
          y2="148"
          stroke="#FFF4DC"
          strokeWidth="2"
        />
        <circle cx="196" cy="153" r="11.5" fill="#9E391C" />
        <circle cx="196" cy="151" r="9.5" fill="#DC7636" />
        <line
          x1="196"
          y1="143"
          x2="196"
          y2="148"
          stroke="#FFF4DC"
          strokeWidth="2"
        />
      </g>

      {/* Small botanical leaves & marigold flowers on left */}
      <g>
        <path
          d="M68 196c-12-22-14-48-2-64 14 14 18 42 8 64z"
          fill="#7AA474"
        />
        <path
          d="M84 196c1-20 12-38 24-44 0 18-6 34-18 44z"
          fill="#618D62"
        />
        {/* Flower 1 */}
        <circle cx="52" cy="144" r="9" fill="#F6C34C" />
        <circle cx="52" cy="144" r="3.4" fill="#B33C20" />
        {/* Flower 2 */}
        <circle cx="72" cy="170" r="8" fill="#F6C34C" />
        <circle cx="72" cy="170" r="3" fill="#B33C20" />
      </g>
    </svg>
  );
}
