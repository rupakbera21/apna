"use client";

import React, { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { BrandLogo } from "./BrandLogo";

interface SplashScreenProps {
  onDone: () => void;
}

/**
 * Signature soft, breathing APNA launch experience.
 * Plays on every page load/reload and can be dismissed immediately on tap/key.
 */
export function SplashScreen({ onDone }: SplashScreenProps) {
  const [exiting, setExiting] = useState(false);

  const player = React.useRef<HTMLAudioElement | null>(null);
  const [ready,setReady]=useState(false);
  const [sound, setSound] = useState(false);
  const [started, setStarted] = useState(false);
  const done = React.useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);
  useEffect(() => {
    const audio = new Audio("/apna-chime.mp3");
    player.current = audio;
    setReady(true);
    audio.volume = 0.48;
    audio.onplaying = () => setSound(true);
    audio.onended = () => setSound(false);
    try {
      if (localStorage.getItem("apna-chime") === "on")
        void audio.play().catch(() => {});
    } catch {}
    return () => {
      audio.pause();
      audio.onplaying = null;
      audio.onended = null;
      player.current = null;
    };
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(
      () => (exiting ? done.current() : setExiting(true)),
      exiting ? 540 : 2150,
    );
    return () => window.clearTimeout(timer);
  }, [started, exiting]);
  const dismiss = () => {
    player.current?.pause();
    setExiting(true);
  };
  const toggle = () => {
    const audio = player.current;
    if (!audio || exiting) return;
    try {
      localStorage.setItem("apna-chime", sound ? "off" : "on");
    } catch {}
    if (sound) {
      audio.pause();
      setSound(false);
      return;
    }
    setStarted(true);
    audio.currentTime = 0;
    void audio.play().catch(() => setSound(false));
  };
  return (
    <div
      className={`apna-splash ${exiting ? "exiting" : ""}`}
      onKeyDown={(e) => {
        if (e.key === "Escape") dismiss();
      }}
    >
      <button
        className="splash-skip"
        aria-label="Enter APNA"
        onClick={dismiss}
      />
      <button className="chime" disabled={!ready} onClick={toggle} aria-pressed={sound}>
        {sound ? <VolumeX size={17} /> : <Volume2 size={17} />}
        {sound ? "Mute opening tune" : "Play opening tune"}
      </button>
      <div className="apna-splash-inner">
        <div className="apna-splash-aura" aria-hidden="true" />
        <div className="apna-splash-logo">
          <BrandLogo variant="dark" height={50} />
        </div>
        <div className="apna-splash-wave" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
        <p className="apna-splash-tagline">Ghar ki awaaz, jahaan bhi ho.</p>
      </div>
    </div>
  );
}
