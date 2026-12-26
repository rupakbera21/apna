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
    let phase = 0;
    let smoothVol = 0;

    const shouldAnimate = (st: VoiceSessionStatus) =>
      st === "connecting" || st === "listening" || st === "responding";

    const drawFrame = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const size = variant === "compact" ? 40 : 220;
      if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }
      drawCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawCtx.clearRect(0, 0, size, size);

      const st = stateRef.current;
      const animating = shouldAnimate(st);
      const targetVol = animating ? volumeRef.current : 0;
      smoothVol = targetVol > smoothVol
        ? smoothVol * 0.45 + targetVol * 0.55
        : smoothVol * 0.88 + targetVol * 0.12;

      if (animating) {
        const speed =
          st === "responding" ? 0.048 : st === "listening" ? 0.032 : 0.022;
        phase += speed;
      }

      const cx = size / 2;
      const cy = size / 2;
      const baseR = size * (variant === "compact" ? 0.34 : 0.33);
      const pulse = baseR * (0.04 + smoothVol * 0.24);
      const pal = paletteRef.current;

      // Expose resolved painted fill color deterministically for theme inspection
      canvas.dataset.auraFill = pal.aura;
      canvas.dataset.auraGlow = pal.glow;
      canvas.dataset.auraSurface = pal.surface;

      // Soft translucent outer glow halo (no dark/black fringe)
      drawCtx.globalAlpha = st === "muted" || !animating ? 0.16 : st === "responding" ? 0.34 : 0.24;
      const outer = drawCtx.createRadialGradient(cx, cy, baseR * 0.45, cx, cy, baseR + pulse + size * 0.14);
      outer.addColorStop(0, pal.glow);
      outer.addColorStop(1, "rgba(255,250,241,0)");
      drawCtx.fillStyle = outer;
      drawCtx.beginPath();
      drawCtx.arc(cx, cy, baseR + pulse + size * 0.14, 0, Math.PI * 2);
      drawCtx.fill();

      // Fluid asymmetric luminous blob edge
      drawCtx.globalAlpha = st === "muted" || st === "ended" ? 0.35 : 0.86;
      drawCtx.fillStyle = pal.aura;
      drawCtx.beginPath();
      const steps = 48;
      for (let i = 0; i <= steps; i++) {
        const theta = (i / steps) * Math.PI * 2;
        const wobble =
          Math.sin(theta * 3 + phase) * (0.045 + smoothVol * 0.09) +
          Math.cos(theta * 5 - phase * 1.3) * (0.028 + smoothVol * 0.055);
        const r = baseR * (1 + wobble) + pulse * 0.45;
        const x = cx + Math.cos(theta) * r;
        const y = cy + Math.sin(theta) * r;
        if (i === 0) drawCtx.moveTo(x, y);
        else drawCtx.lineTo(x, y);
      }
      drawCtx.closePath();
      drawCtx.fill();

      // Translucent layered sunlight inner core
      const inner = drawCtx.createRadialGradient(
        cx - baseR * 0.18,
        cy - baseR * 0.18,
        baseR * 0.05,
        cx,
        cy,
        baseR * 0.78
      );
      inner.addColorStop(0, pal.surface);
      inner.addColorStop(0.55, pal.glow);
      inner.addColorStop(1, "rgba(0,0,0,0)");
      drawCtx.globalAlpha = st === "muted" || !animating ? 0.2 : 0.62;
      drawCtx.fillStyle = inner;
      drawCtx.beginPath();
      drawCtx.arc(cx, cy, baseR * (0.72 + smoothVol * 0.12), 0, Math.PI * 2);
      drawCtx.fill();

      drawCtx.globalAlpha = 1;
    };

    const tick = () => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      drawFrame();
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
          <circle cx="60" cy="60" r="46" fill={pal.glow} opacity="0.45" />
          <circle cx="60" cy="60" r="34" fill={pal.aura} opacity={state === "muted" || state === "ended" ? 0.4 : 0.85} />
          <circle cx="52" cy="52" r="14" fill={pal.surface} opacity="0.6" />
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
