import React from "react";

interface WaveformBarsProps {
  /** Normalized 0..1 amplitude level when recording/playing */
  level?: number;
  active?: boolean;
}

const STATIC_HEIGHTS = [
  10, 22, 38, 18, 46, 30, 14, 28, 36, 16, 10, 14, 10, 26, 40, 22, 12, 34, 48,
  24, 38, 16, 10, 28, 34, 18, 42, 26, 16, 24, 32, 14, 20, 12,
];

export function WaveformBars({ level = 0, active = false }: WaveformBarsProps) {
  return (
    <div className="apna-wave" aria-hidden="true">
      {STATIC_HEIGHTS.map((base, idx) => {
        const dynamicScale = active
          ? 0.45 + Math.max(0.15, level) * (0.65 + ((idx % 5) * 0.12))
          : 1;
        const height = Math.max(6, Math.min(54, Math.round(base * dynamicScale)));
        return (
          <span
            key={idx}
            className="apna-wave-bar"
            style={{
              height: `${height}px`,
              opacity: active ? 0.95 : 0.78,
            }}
          />
        );
      })}
    </div>
  );
}
