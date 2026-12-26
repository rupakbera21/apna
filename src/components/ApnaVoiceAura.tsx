"use client";

import React, { useEffect, useRef, useState } from "react";
import type { VoiceSessionStatus } from "@/lib/voice-agent-client";

interface ApnaVoiceAuraProps {
  /** Normalized audio level from 0 (silence) to 1 (peak). */
  volume: number;
  /** Live session state controlling motion energy. */
  state: VoiceSessionStatus;
  /** Full hero Aura or compact in-app strip Aura. */
  variant?: "full" | "compact";
  className?: string;
}

interface ResolvedPalette {
  aura: string;
  glow: string;
  surface: string;
  stop: string;
}

function readPalette(el: HTMLElement | null): ResolvedPalette {
  if (typeof window === "undefined") {
    return { aura: "currentColor", glow: "currentColor", surface: "transparent", stop: "currentColor" };
  }
  const main = document.querySelector<HTMLElement>("main");
  const shell = document.querySelector<HTMLElement>(".apna-shell");
  const hostCs = el ? window.getComputedStyle(el) : null;
  const mainCs = main ? window.getComputedStyle(main) : null;
  const shellCs = shell ? window.getComputedStyle(shell) : null;
  const rootCs = window.getComputedStyle(document.documentElement);

  const pickBase = (prop: string, fallback: string) =>
    main?.style.getPropertyValue(prop).trim() ||
    shell?.style.getPropertyValue(prop).trim() ||
    el?.style.getPropertyValue(prop).trim() ||
    mainCs?.getPropertyValue(prop).trim() ||
    shellCs?.getPropertyValue(prop).trim() ||
    hostCs?.getPropertyValue(prop).trim() ||
    rootCs.getPropertyValue(prop).trim() ||
    fallback;

  const pickAlias = (alias: string, baseProp: string, fallback: string) =>
    main?.style.getPropertyValue(alias).trim() ||
    shell?.style.getPropertyValue(alias).trim() ||
    el?.style.getPropertyValue(alias).trim() ||
    pickBase(baseProp, fallback);

  return {
    aura: pickAlias("--saathi-aura", "--primary", "#165846"),
    glow: pickAlias("--saathi-glow", "--sunlight", "#ffdb94"),
    surface: pickAlias("--saathi-surface", "--paper", "#fffaf1"),
    stop: pickAlias("--saathi-stop", "--record", "#b33c20"),
  };
}

// Draw in a 220-unit square for both the full view and the compact strip.
// Alpha comes from the gradient stops so the app's paper shows through.
function paintAura(
  ctx: CanvasRenderingContext2D,
  palette: ResolvedPalette,
  phase: number,
  energy: number,
  state: VoiceSessionStatus,
  compact: boolean
) {
  const { aura, glow, surface } = palette;
  // Canvas interpolates toward black with a plain transparent stop.
  const fade = /^#[0-9a-f]{6}$/i.test(aura)
    ? aura + "00"
    : CSS.supports("color", "color-mix(in srgb, red 0%, transparent)")
      ? "color-mix(in srgb, " + aura + " 0%, transparent)"
      : "transparent";
  const speaking = state === "responding";
  const still = state === "muted" || state === "ended" || state === "stopping";
  const alpha = still ? 0.44 : state === "connecting" ? 0.65 : 1;
  const radius = (compact ? 95 : 85) + energy * (compact ? 5 : 7);
  const tau = Math.PI * 2;
  const accent = speaking ? 0.65 : 0.42;
  const ring = (r: number) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, tau);
  };
  ctx.save();
  ctx.translate(110, 110);

  // Diffuse light behind the glass. No opaque base layer.
  const bloom = ctx.createRadialGradient(0, 0, radius * 0.6, 0, 0, 109);
  bloom.addColorStop(0, aura);
  bloom.addColorStop(1, fade);
  ctx.globalAlpha = alpha * (0.065 + energy * 0.09);
  ctx.fillStyle = bloom;
  ctx.fillRect(-110, -110, 220, 220);

  ring(radius);
  ctx.save();
  ctx.clip();
  const tint = ctx.createLinearGradient(-62, -64, 48, 90);
  tint.addColorStop(0, surface);
  tint.addColorStop(0.35, glow);
  tint.addColorStop(0.58, surface);
  tint.addColorStop(1, aura);
  ctx.globalAlpha = alpha * 0.29;
  ctx.fillStyle = tint;
  ctx.fill();

  // A lighter ribbon sits behind two crossing folds. Each strand follows
  // a pair of Bezier curves sharing the same tangent at the midpoint.
  const sweep = (color: string, offset: number, direction: number, opacity: number) => {
    const t = phase * direction + offset;
    const lift = (35 + 47 * energy) * direction;
    const mid = Math.sin(t * 0.83) * (10 + 12 * energy);
    const slope = lift * (0.85 + 0.32 * Math.cos(t));
    const pivot = 14 * Math.cos(t * 0.71);
    const base = 7 * Math.sin(t);
    const bend = lift * (1.14 + Math.sin(t * 1.21) * 0.38);
    const layer = (amount: number) => {
      const y = mid + amount * (9 + 8 * energy);
      const h = slope * (1 - amount * 1.42);
      ctx.moveTo(-radius - 2, base + 14 * direction);
      ctx.bezierCurveTo(-65, base - bend * (1 - amount * 0.7),
        pivot - 39, y - h, pivot, y);
      ctx.bezierCurveTo(pivot + 39, y + h,
        65, base + bend * (1 - amount * 1.45), radius + 2, base - 14 * direction);
    };
    const count = compact ? 9 : 24;
    ctx.strokeStyle = color;
    for (let i = count; i >= 0; i--) {
      const amount = i / count;
      ctx.beginPath();
      layer(amount);
      ctx.lineWidth = compact ? 3.8 : 1.6;
      ctx.globalAlpha = alpha * opacity * (0.05 + 0.39 * (1 - amount) ** 2);
      ctx.stroke();
    }
    ctx.beginPath();
    layer(0);
    ctx.lineWidth = compact ? 4 : 1.15;
    ctx.globalAlpha = alpha * opacity * 0.86;
    ctx.stroke();
  };
  sweep(glow, 2.2, -1, accent + 0.4);
  sweep(aura, 0.45, 1, 0.93);
  sweep(aura, 3.6, -1, 0.61);
  sweep(surface, 0.74, 1, 0.78);
  ctx.beginPath();
  ctx.moveTo(-radius, 0);
  ctx.bezierCurveTo(-64, 24, -36, -58 + 20 * Math.sin(phase),
    7, -25 + 20 * Math.cos(phase));
  ctx.bezierCurveTo(42, 8 + 16 * energy, 56, 25, radius, -2);
  ctx.lineWidth = compact ? 3.4 : 1.7;
  ctx.globalAlpha = alpha * 0.93;
  ctx.strokeStyle = glow;
  ctx.stroke();

  const lens = ctx.createRadialGradient(0, -3, radius * 0.56, 0, 0, radius);
  lens.addColorStop(0, fade);
  lens.addColorStop(0.79, aura);
  lens.addColorStop(1, surface);
  ctx.globalAlpha = alpha * 0.16;
  ctx.fillStyle = lens;
  ctx.fillRect(-110, -110, 220, 220);
  ctx.restore();

  // Fine reflective edge and a short upper reflection.
  const rim = ctx.createLinearGradient(-45, -88, 48, 90);
  rim.addColorStop(0, aura);
  rim.addColorStop(0.22, surface);
  rim.addColorStop(0.52, glow);
  rim.addColorStop(0.8, surface);
  rim.addColorStop(1, aura);
  ring(radius);
  ctx.globalAlpha = alpha * 0.55;
  ctx.lineWidth = compact ? 4 : 1.25;
  ctx.strokeStyle = rim;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, radius - 5, 3.52, 4.61);
  ctx.globalAlpha = alpha * 0.94;
  ctx.strokeStyle = surface;
  ctx.lineWidth = compact ? 5 : 2.35;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();
}

/**
 * Theme-aware fluid Aura visualizer inspired by LiveKit's Agent Audio Visualizer Aura.
 * - Pure local HTML5 Canvas renderer (zero LiveKit room, zero extra mic, zero deps).
 * - Resolves APNA semantic CSS tokens (`--saathi-aura`, `--saathi-glow`, `--saathi-surface`)
 *   and refreshes automatically via MutationObserver when theme tokens change —
 *   NEVER calling getComputedStyle per frame.
 * - Automatically falls back to a calm static SVG ring for `prefers-reduced-motion`
 *   or when canvas 2D context is unavailable.
 */
export function ApnaVoiceAura({
  volume,
  state,
  variant = "full",
  className = "",
}: ApnaVoiceAuraProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const volumeRef = useRef(0);
  const phaseRef = useRef(0);
  const energyRef = useRef(0);
  const stateRef = useRef<VoiceSessionStatus>(state);
  const paletteRef = useRef<ResolvedPalette>(readPalette(null));
  const [reducedMotion, setReducedMotion] = useState(false);
  const [canvasFailed, setCanvasFailed] = useState(false);
  const [paletteTick, setPaletteTick] = useState(0);

  volumeRef.current = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0));
  stateRef.current = state;

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  // Observe theme token changes across document, shell, main, and portal without per-frame style reads
  useEffect(() => {
    const syncPalette = () => {
      paletteRef.current = readPalette(hostRef.current);
      setPaletteTick((t) => t + 1);
    };
    syncPalette();
    if (typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(syncPalette);
    const portal = hostRef.current?.closest<HTMLElement>(".apna-sheet-backdrop");
    const targets = [
      document.documentElement,
      document.body,
      document.querySelector<HTMLElement>(".apna-shell"),
      document.querySelector<HTMLElement>("main"),
      portal,
      hostRef.current,
    ].filter((node): node is HTMLElement => Boolean(node));
    for (const node of targets) {
      observer.observe(node, {
        attributes: true,
        attributeFilter: ["style", "class", "data-theme"],
      });
    }
    return () => observer.disconnect();
  }, []);

  // Canvas animation loop (paused when reduced motion, canvas unavailable, hidden tab, inactive, or muted)
  useEffect(() => {
    if (reducedMotion || canvasFailed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext("2d");
    } catch {
      ctx = null;
    }
    if (!ctx) {
      setCanvasFailed(true);
      return;
    }
    const drawCtx = ctx;

    let rafId = 0;
    let previousFrame = 0;
    const compact = variant === "compact";
    const size = compact ? 40 : 244;
    const pal = paletteRef.current;
    canvas.dataset.auraFill = pal.aura;
    canvas.dataset.auraGlow = pal.glow;
    canvas.dataset.auraSurface = pal.surface;
    const shouldAnimate = (st: VoiceSessionStatus) =>
      st === "connecting" || st === "listening" || st === "responding";

    const drawFrame = () => {
      const now = performance.now();
      const delta = previousFrame ? Math.min(60, now - previousFrame) : 16;
      previousFrame = now;
      const pixels = Math.round(size * Math.min(window.devicePixelRatio || 1, 2));
      if (canvas.width !== pixels || canvas.height !== pixels) {
        canvas.width = canvas.height = pixels;
      }
      drawCtx.setTransform(pixels / 220, 0, 0, pixels / 220, 0, 0);
      drawCtx.clearRect(0, 0, 220, 220);
      const st = stateRef.current;
      const target = st === "listening" || st === "responding" ? volumeRef.current : 0;
      const tauMs = target > energyRef.current ? 23 : 122;
      energyRef.current = shouldAnimate(st)
        ? target + (energyRef.current - target) * Math.exp(-delta / tauMs)
        : 0;
      if (shouldAnimate(st)) {
        const speed = st === "responding" ? 1.35 : st === "connecting" ? 0.42 : 0.68;
        phaseRef.current += (speed + energyRef.current * 1.65) * delta / 1000;
      }
      paintAura(drawCtx, pal, phaseRef.current, energyRef.current, st, compact);
    };

    const tick = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      if (now - previousFrame >= 1000 / 32) drawFrame();
      if (shouldAnimate(stateRef.current)) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const onVisibility = () => {
      if (!document.hidden && !rafId && shouldAnimate(stateRef.current)) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    drawFrame();
    if (shouldAnimate(stateRef.current) && !document.hidden) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion, canvasFailed, variant, state, paletteTick]);

  const useSvg = reducedMotion || canvasFailed;
  const pal = paletteRef.current;

  const dim = variant === "compact" ? 40 : undefined;

  return (
    <div
      ref={hostRef}
      className={`apna-saathi-aura apna-saathi-aura--${variant} ${className}`}
      data-aura-state={state}
      data-aura-renderer={useSvg ? "svg" : "canvas"}
      aria-hidden="true"
      style={
        variant === "compact"
          ? { width: dim, height: dim }
          : { width: "clamp(156px, 54vw, 244px)", height: "clamp(156px, 54vw, 244px)" }
      }
    >
      {useSvg ? (
        <svg viewBox="0 0 120 120" width="100%" height="100%" aria-hidden="true">
          <g opacity={state === "muted" || state === "ended" ? 0.45 : 1}>
            <circle cx="60" cy="60" r="48" fill={pal.aura} fillOpacity=".1"
              stroke={pal.aura} strokeOpacity=".35" />
            <path d="M12 59 Q32 18 60 60 T108 61 Q88 80 60 60 T12 59"
              fill={pal.aura} fillOpacity=".28" stroke={pal.aura} strokeWidth="1.5" />
            <path d="M12 61 Q35 94 60 60 T108 59 Q88 42 60 60 T12 61"
              fill={pal.aura} fillOpacity=".18" stroke={pal.aura} strokeWidth="1.2" />
            <path d="M13 62 C43 65 37 25 65 50 S95 72 107 56"
              fill="none" stroke={pal.glow} strokeWidth="2.2" />
            <path d="M19 44 Q29 17 55 16" fill="none" stroke={pal.surface} strokeWidth="2" />
          </g>
        </svg>
      ) : (
        <canvas
          ref={canvasRef}
          style={{ width: "100%", height: "100%", display: "block" }}
        />
      )}
    </div>
  );
}
