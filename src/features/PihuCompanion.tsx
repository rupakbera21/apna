"use client";
import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  Bell,
  ChevronRight,
  Moon,
  Phone,
  Play,
  Reply,
  Sun,
  X,
} from "lucide-react";
import { Pihu } from "@/components/Pihu";
import { getUiCatalog } from "@/lib/i18n/messages";
import { pihuLines, pihuDay } from "@/lib/pihu";
import {
  emptyPref,
  learnChoice,
  knockDelay,
  markKnock,
  mayKnock,
  perchText,
  prefKey,
  readPref,
  suggest,
  type Preference,
  type Choice,
} from "@/lib/pihu-companion";
import type { SupportedLocale } from "@/lib/contracts";

export function usePerch(scope: string) {
  const [entry, set] = useState({ scope: "", pref: emptyPref() });
  const current = useRef(entry);
  const reload = useCallback(() => {
    current.current = { scope, pref: readPref(scope) };
    set(current.current);
  }, [scope]);
  useEffect(() => {
    reload();
    const sync = (e: StorageEvent) => {
      if (e.key === prefKey(scope) || !e.key) reload();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [scope, reload]);
  const update = useCallback(
    (fn: (p: Preference) => Preference) => {
      if (scope !== current.current.scope) return;
      const pref = fn(current.current.pref);
      current.current = { scope, pref };
      set(current.current);
      try {
        localStorage.setItem(prefKey(scope), JSON.stringify(pref));
      } catch {}
    },
    [scope],
  );
  const [day, setDay] = useState("");
  useEffect(() => {
    const tick = () => setDay(pihuDay(new Date()));
    tick();
    const timer = setInterval(tick, 60000);
    return () => clearInterval(timer);
  }, []);
  const ready = entry.scope === scope && !!day;
  const pref = ready ? entry.pref : emptyPref();
  const quiet = ready && pref.quiet === day;
  const mute = () => {
    try {
      localStorage.removeItem(scope);
    } catch {}
    update((p) => ({ ...p, quiet: quiet ? "" : day }));
  };
  const choose = (choice: Choice) =>
    update((p) => ({ ...learnChoice(p, choice), last: Date.now() }));
  return { pref, ready, quiet, mute, choose, update, reload };
}
export type Perch = ReturnType<typeof usePerch>;

type Props = {
  host?: Window;
  scene: string;
  locale: SupportedLocale;
  fresh: boolean;
  senior: boolean;
  sender: string;
  due: boolean;
  blocked: boolean;
  perch: Perch;
  close: () => void;
  act: (choice: Choice) => void;
};
type Point = { x: number; y: number };
function clamp(n: number, max: number) {
  return Math.max(0, Math.min(n, max));
}
export function PihuCompanion({
  host,
  scene,
  locale,
  fresh,
  senior,
  sender,
  due,
  blocked,
  perch,
  close,
  act,
}: Props) {
  const [occupied, busy] = useState(false);
  const roaming = host?.document.documentElement.dataset.roam === "true";
  const frame = useRef<HTMLDivElement>(null);
  const [pos, place] = useState<Point | null>(null);
  const [mood, setMood] = useState("idle");
  const [folded, fold] = useState(true);
  const [catching, caught] = useState(false);
  const [left, flip] = useState(false);
  const drag = useRef<{
    id: number;
    start: Point;
    at: Point;
    moving: boolean;
  } | null>(null);
  const swallow = useRef(false);
  const knockingUntil = useRef(0);
  const { pref, quiet, ready, update } = perch;
  const ui = getUiCatalog(locale);
  const copy = pihuLines(locale, senior, sender);
  const [, wake, , , , dismiss, rest] = perchText(locale);
  const win = host ?? window;
  const choice = quiet
    ? "guide"
    : catching && sender
      ? "call"
      : suggest(pref, fresh, due, !!sender);
  const message = quiet
    ? rest
    : catching
      ? copy.catchMe
      : choice === "plan"
        ? ui.home.planCall
        : choice === "busy"
          ? copy.busy
          : choice === "call"
            ? host
              ? ui.home.planCall
              : copy.call
            : choice === "listen"
              ? fresh
                ? host
                  ? ui.home.latestFromHome
                  : copy.note
                : ui.dadi.listenFamily
              : ui.dadi.memories;
  const toggle = () => {
    if (host) {
      const dw = host.outerWidth - host.innerWidth,
        dh = host.outerHeight - host.innerHeight;
      try {
        host.resizeTo(
          (folded ? 364 : 110) + Math.max(dw, 0),
          (folded ? 268 : 110) + Math.max(dh, 0),
        );
      } catch {
        /* Window sizing is browser controlled. */
      }
    }
    fold(!folded);
  };
  const move = useCallback(
    (x: number, y: number) => {
      if (!frame.current) return;
      const w = frame.current.offsetWidth,
        h = frame.current.offsetHeight;
      const pad = host ? 0 : 8;
      place({
        x: pad + clamp(x - pad, win.innerWidth - w - 2 * pad),
        y:
          pad + clamp(y - pad, win.innerHeight - h - 2 * pad - (host ? 0 : 78)),
      });
    },
    [host, win],
  );
  React.useLayoutEffect(() => {
    if (host) return;
    const el = frame.current;
    if (!el) return;
    const reposition = () => {
      const rect = el.getBoundingClientRect();
      move(rect.left, rect.top);
    };
    reposition();
    const watcher = new ResizeObserver(reposition);
    watcher.observe(el);
    win.addEventListener("resize", reposition);
    return () => {
      watcher.disconnect();
      win.removeEventListener("resize", reposition);
    };
  }, [host, move, win, folded, blocked, occupied]);
  useEffect(() => {
    // No system monitoring. Pause only for APNA editing, focused dialogs and playback.
    const check = () =>
      busy(
        !!document.querySelector(
          '[role="dialog"],textarea:focus,input:focus,[contenteditable=true]:focus',
        ),
      );
    check();
    const watcher = new MutationObserver(check);
    watcher.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("focusin", check);
    document.addEventListener("focusout", check);
    return () => {
      watcher.disconnect();
      document.removeEventListener("focusin", check);
      document.removeEventListener("focusout", check);
    };
  }, []);
  useEffect(() => {
    if (
      !ready ||
      !folded ||
      quiet ||
      blocked ||
      occupied ||
      (!fresh && !due && !(pref.learn && sender && choice !== "guide"))
    )
      return;
    const timer = win.setInterval(
      () => {
        if (
          win.document.hidden ||
          drag.current ||
          !mayKnock(pref, Date.now()) ||
          frame.current?.matches(":hover, :has(:focus-visible)")
        )
          return;
        update((p) => markKnock(p, Date.now()));
        knockingUntil.current=Date.now()+3200;
        setMood("knock");
        win.clearInterval(timer);
      },
      knockDelay(pref, due),
    );
    return () => win.clearInterval(timer);
  }, [
    ready,
    folded,
    quiet,
    blocked,
    occupied,
    fresh,
    due,
    pref,
    win,
    update,
    sender,
    choice,
  ]);
  useEffect(() => {
    if (mood === "idle" || mood === "drag") return;
    const timer = win.setTimeout(
      () => {
        setMood("idle");
        caught(false);
      },
      mood === "fly" ? 1150 : 3200,
    );
    return () => win.clearTimeout(timer);
  }, [mood, win]);
  useEffect(() => {
    if (
      !folded ||
      quiet ||
      blocked ||
      occupied ||
      win.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const timer = win.setInterval(() => {
      if (
        drag.current ||
        win.document.hidden ||
        frame.current?.matches(":hover, :has(:focus-visible)") ||
        Date.now() < knockingUntil.current ||
        mood !== "idle"
      )
        return;
      setMood("fly");
      if (host) flip((v) => !v);
      else if (folded && win.innerWidth > 700) {
        const box = frame.current?.getBoundingClientRect();
        if (box)
          move(
            box.x > win.innerWidth / 2 ? 16 : win.innerWidth - box.width - 16,
            Math.max(80, win.innerHeight * 0.55),
          );
      }
    }, 45000);
    return () => win.clearInterval(timer);
  }, [win, quiet, blocked, occupied, mood, host, folded, move]);
  useEffect(() => {
    if (!roaming || !host || mood !== "fly" || occupied || quiet || blocked)
      return;
    const display = host.screen as Screen & {
      availLeft?: number;
      availTop?: number;
    };
    const x = display.availLeft ?? 0,
      y = display.availTop ?? 0;
    const dx = display.availWidth - host.outerWidth - 32,
      dy = display.availHeight - host.outerHeight - 32;
    if (dx <= 0 || dy <= 0) return;
    const tx = x + 16 + (host.screenX < x + 16 + dx / 2 ? dx : 0);
    const ty = y + 16 + dy * 0.72;
    const sx = host.screenX,
      sy = host.screenY;
    const start = host.performance.now();
    let raf = 0;
    function travel(t: number) {
      if (
        !host ||
        host.closed ||
        drag.current ||
        host.document.hidden ||
        frame.current?.matches(":hover, :has(:focus-visible)")
      )
        return;
      const u = clamp((t - start) / 1070, 1);
      const f = u * u * (3 - 2 * u);
      try {
        host.moveTo(
          Math.round(sx + (tx - sx) * f),
          Math.max(
            y,
            Math.round(sy + (ty - sy) * f - 64 * Math.sin(u * Math.PI)),
          ),
        );
      } catch {
        return;
      }
      if (u < 1) raf = host.requestAnimationFrame(travel);
    }
    raf = host.requestAnimationFrame(travel);
    return () => host.cancelAnimationFrame(raf);
  }, [roaming, host, mood, occupied, quiet, blocked]);
  useEffect(() => {
    if (!host && !folded && mood === "idle") {
      const timer = setTimeout(() => {
        if (!frame.current?.matches(":hover,:has(:focus-visible)")) fold(true);
      }, 12000);
      return () => clearTimeout(timer);
    }
  }, [host, folded, mood]);
  const [speaking, speak] = useState(false);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  useEffect(
    () => () => {
      if (utterance.current) win.speechSynthesis?.cancel();
    },
    [win],
  );
  const catchMe = () => {
    setMood("happy");
    caught(true);
    if (folded) toggle();
    if (
      !pref.sound ||
      quiet ||
      blocked ||
      occupied ||
      !win.speechSynthesis ||
      win.speechSynthesis.speaking
    )
      return;
    const voice = win.speechSynthesis
      .getVoices()
      .find((v) => v.localService && v.lang.startsWith(locale.slice(0, 2)));
    if (!voice) return;
    const line = new SpeechSynthesisUtterance(copy.catchMe);
    utterance.current = line;
    line.voice = voice;
    line.lang = locale;
    line.pitch = 1.15;
    line.onstart = () => speak(true);
    line.onend = line.onerror = () => {
      speak(false);
      utterance.current = null;
    };
    win.speechSynthesis.speak(line);
  };
  const dispatch = (c: Choice) => {
    if (blocked || occupied) return;
    perch.choose(c);
    window.focus();
    act(c);
    close();
  };
  const action = (c: Choice, label: string, icon: React.ReactNode) => (
    <button
      type="button"
      disabled={blocked || occupied}
      data-testid={"perch-" + c}
      className={choice === c ? "pc-accent" : ""}
      onClick={() => dispatch(c)}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
  const perchNode = (
    <div
      ref={frame}
      className={"pi-widget pc " + scene}
      data-testid="perch"
      data-compact={folded}
      data-host={!!host}
      data-flight={mood === "fly"}
      data-left={left}
      data-choice={choice}
      hidden={!host && (blocked || occupied)}
      lang={locale}
      style={
        !host && pos
          ? { left: pos.x, top: pos.y, right: "auto", bottom: "auto" }
          : undefined
      }
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <button
        type="button"
        className="pc-bird"
        data-testid="perch-bird"
        aria-label={mood === "knock" ? "Pihu · " + message : "Pihu"}
        aria-expanded={!folded}
        onClick={(e) => {
          if (swallow.current && e.detail) {
            swallow.current = false;
            return;
          }
          toggle();
        }}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          const rect = frame.current!.getBoundingClientRect();
          swallow.current = false;
          drag.current = {
            id: e.pointerId,
            start: { x: e.clientX, y: e.clientY },
            at: { x: rect.x, y: rect.y },
            moving: false,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          const x = e.clientX - d.start.x,
            y = e.clientY - d.start.y;
          if (!d.moving && Math.hypot(x, y) < 7) return;
          d.moving = true;
          setMood("drag");
          if (!host) move(d.at.x + x, d.at.y + y);
          else if (roaming) {
            try {
              host.moveBy(x, y);
            } catch {}
          } else flip(e.clientX > win.innerWidth / 2);
        }}
        onPointerUp={(e) => {
          if (drag.current?.id !== e.pointerId) return;
          if (drag.current.moving) {
            swallow.current = true;
            catchMe();
          }
          drag.current = null;
        }}
        onLostPointerCapture={() => {
          if (drag.current) {
            drag.current = null;
            setMood("idle");
          }
        }}
      >
        <Pihu
          scene={scene}
          size={86}
          mood={
            speaking
              ? "responding"
              : quiet
                ? "muted"
                : mood === "drag"
                  ? "fly"
                  : mood
          }
          prop={choice === "listen" ? "radio" : "phone"}
        />

        {mood === "knock" && !quiet && <b>✦</b>}
      </button>
      {!folded && (
        <>
          <div className="pc-top">
            <strong>
              Pihu <span>· APNA</span>
            </strong>
            <button
              type="button"
              data-testid="perch-quiet"
              aria-label={quiet ? wake : copy.quiet}
              title={quiet ? wake : copy.quiet}
              onClick={perch.mute}
            >
              {quiet ? <Sun /> : <Moon />}
            </button>
            <button type="button" aria-label={dismiss} onClick={close}>
              <X />
            </button>
          </div>
          <button
            className="pc-story"
            data-testid="perch-guide"
            disabled={blocked || occupied}
            onClick={() => dispatch("guide")}
          >
            <span aria-live="polite">{message}</span>
            <ChevronRight />
          </button>
          <div className="pc-actions">
            {sender && action("listen", ui.dadi.listenFamily, <Play />)}
            {due
              ? action("plan", ui.home.planCall, <Bell />)
              : sender && action("call", ui.home.planCall, <Phone />)}
            {sender && action("busy", copy.busy, <Reply />)}
            {!sender && action("guide", ui.dadi.memories, <ChevronRight />)}
          </div>
        </>
      )}
    </div>
  );
  return createPortal(perchNode, win.document.body);
}
