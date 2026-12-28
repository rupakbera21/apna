"use client";
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Phone,
  Mic,
  Play,
  ChevronRight,
  Volume2,
  PictureInPicture2,
  Moon,
  BookHeart,
} from "lucide-react";
import { BottomSheet } from "@/components/BottomSheet";
import { PihuQuestion } from "./PihuQuestion";
import { turnCopy } from "@/lib/pihu-turn";
import { Pihu } from "@/components/Pihu";
import { pihuDay, pihuLines } from "@/lib/pihu";
import type { SupportedLocale } from "@/lib/contracts";
import { getUiCatalog } from "@/lib/i18n/messages";

type PiPWindow = Window & {
  documentPictureInPicture?: {
    requestWindow: (size: { width: number; height: number }) => Promise<Window>;
  };
};
type Props = {
  scope: string;
  scene: string;
  locale: SupportedLocale;
  viewer: string;
  senior: boolean;
  memberNames: string[];
  sender: string;
  fresh: boolean;
  reminder?: string;
  onListen: () => void;
  onCall: () => void;
  onDraft: (text: string) => void;
  onVoice: () => void;
  onFamily: () => void;
  onReply: () => void;
  onStory: () => void;
  onPlan: () => void;
  pin: () => void;
  onSpeak: () => void;
  useBulbul: boolean;
  canPin: boolean;
};

export function usePihuWindow(scope: string, privateMode: boolean) {
  const [pinned, setHost] = useState<{ scope: string; child: Window } | null>(
    null,
  );
  const host = pinned?.child;

  const [enabled, setEnabled] = useState(false);
  const epoch = useRef(0);
  useEffect(() => {
    setEnabled(
      !!(window as PiPWindow).documentPictureInPicture && !privateMode,
    );
    const nextEpoch = epoch.current + 1;
    return () => {
      epoch.current = nextEpoch;
    };
  }, [scope, privateMode]);
  useEffect(
    () => () => {
      host?.close();
    },
    [host, scope, privateMode],
  );
  const pin = async () => {
    const before = epoch.current;
    const child = await (
      window as PiPWindow
    ).documentPictureInPicture?.requestWindow({ width: 320, height: 178 });
    if (!child) return;
    if (before !== epoch.current) {
      child.close();
      return;
    }
    child.document.title = "Pihu · APNA";
    child.document.body.style.cssText = "margin:0;background:#fff9ef";
    for (const el of document.querySelectorAll('link[rel="stylesheet"],style'))
      child.document.head.append(el.cloneNode(true));
    child.addEventListener(
      "pagehide",
      () => setHost((old) => (old?.child === child ? null : old)),
      { once: true },
    );
    const root = document.querySelector("main.apna-shell");
    if (root)
      for (const key of ["--primary", "--primary-dark", "--sunlight"])
        child.document.body.style.setProperty(
          key,
          getComputedStyle(root).getPropertyValue(key),
        );
    setHost({ scope, child });
  };
  return {
    host: privateMode || scope !== pinned?.scope || host?.closed ? null : host,
    pin,
    canPin: enabled,
  };
}

export function PihuWidget({
  host,
  scene,
  locale,
  fresh,
  onReturn,
}: {
  host: Window;
  scene: string;
  locale: SupportedLocale;
  fresh: boolean;
  onReturn: () => void;
}) {
  const ui = getUiCatalog(locale);
  return createPortal(
    <button
      className="pi-widget"
      type="button"
      onClick={() => {
        window.focus();
        onReturn();
        host.close();
      }}
    >
      <Pihu
        scene={scene}
        mood={fresh ? "knock" : "idle"}
        prop={fresh ? "radio" : "phone"}
        size={96}
      />
      <span>
        <strong>Pihu · APNA</strong>
        <br />
        {fresh ? ui.home.latestFromHome : ui.home.planCall} →
      </span>
    </button>,
    host.document.body,
  );
}

export function PihuGuide(p: Props) {
  const player = useRef<HTMLAudioElement | null>(null);
  const pending = useRef<AbortController | null>(null);
  const [thinking, setThinking] = useState(false);
  const [asking, setAsking] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [open, setOpen] = useState(false),
    [hint, setHint] = useState(false),
    [caught, setCaught] = useState(false),
    [talk, setTalk] = useState(false),
    [happy, setHappy] = useState(false),
    [failed, setFailed] = useState(false);
  const [offset, move] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; flight: boolean } | null>(null);
  const speech = useRef<SpeechSynthesisUtterance | null>(null);
  const { scope, scene, locale, senior, sender, fresh, reminder } = p;
  const ui = getUiCatalog(locale),
    copy = pihuLines(locale, senior, sender);
  const message = reminder
    ? ui.home.planCall + " · " + reminder
    : sender
      ? fresh
        ? copy.note
        : copy.call
      : ui.dadi.memories;
  const stop = () => {
    pending.current?.abort();
    pending.current = null;
    setThinking(false);
    if (player.current) {
      const audio = player.current;
      player.current = null;
      audio.pause();
      audio.removeAttribute("src");
      setTalk(false);
    }
    if (speech.current) {
      speech.current = null;
      window.speechSynthesis?.cancel();
      setTalk(false);
    }
  };
  useEffect(() => {
    const day = pihuDay(new Date());
    try {
      const pref = localStorage.getItem(scope);
      if (pref === "quiet:" + day) {
        setQuiet(true);
        return;
      }
      if (pref === "helped:" + day) {
        setHappy(true);
        return;
      }
      if (pref === "seen:" + day) return;
      localStorage.setItem(scope, "seen:" + day);
    } catch {
      return;
    }
    setHint(true);
    const end = setTimeout(() => setHint(false), 12000);
    return () => clearTimeout(end);
  }, [scope]);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      stop();
    };
  }, []);
  useEffect(() => {
    if (!happy) return;
    const end = setTimeout(() => setHappy(false), 2000);
    return () => clearTimeout(end);
  }, [happy]);
  const say = async (text: string, staticHint?: string) => {
    stop();
    p.onSpeak();
    setFailed(false);
    // Only static UI copy goes to Bulbul. Personal names, drafts, reminders
    // and family notes never leave the page through this helper.
    if (p.useBulbul) {
      const req = new AbortController();
      pending.current = req;
      setThinking(true);
      const timeout = setTimeout(() => req.abort(), 12000);
      const phrase =
        staticHint ??
        [
          caught ? copy.catchMe : copy.hello,
          ui.dadi.listenFamily,
          ui.dadi.reply,
          ui.home.planCall,
        ].join(". ");
      try {
        const response = await fetch("/api/narrate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: req.signal,
          body: JSON.stringify({
            text: phrase,
            languageCode: locale,
            actorId: "family-radio",
            deliveryTone: "everyday",
            isMixedSource: false,
          }),
        });
        if (!response.ok) throw Error("unavailable");
        const result = await response.json();
        if (pending.current !== req) return;
        if (
          typeof result.audioBase64 !== "string" ||
          !result.audioBase64.startsWith("UklGR")
        )
          throw Error("audio");
        const audio = new Audio("data:audio/wav;base64," + result.audioBase64);
        player.current = audio;
        audio.onplaying = () => {
          if (player.current === audio) {
            setThinking(false);
            setTalk(true);
          }
        };
        audio.onended = () => {
          if (player.current === audio) stop();
        };
        audio.onerror = () => {
          if (player.current === audio) {
            stop();
            setFailed(true);
          }
        };
        await audio.play();
        return;
      } catch {
        if (pending.current !== req) return;
        stop();
      } finally {
        clearTimeout(timeout);
      }
    }
    if (
      !window.speechSynthesis ||
      typeof SpeechSynthesisUtterance === "undefined"
    ) {
      setFailed(true);
      return;
    }
    const voice = window.speechSynthesis
      .getVoices()
      .find(
        (v) =>
          v.localService && v.lang.toLowerCase().startsWith(locale.slice(0, 2)),
      );
    if (!voice) {
      setFailed(true);
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = locale;
    u.voice = voice;
    u.rate = senior ? 0.87 : 0.99;
    u.pitch = 1.12;
    speech.current = u;
    u.onstart = () => {
      if (speech.current === u) setTalk(true);
    };
    u.onend = u.onerror = (e: Event) => {
      if (speech.current === u) {
        speech.current = null;
        setTalk(false);
        if (e.type === "error") setFailed(true);
      }
    };
    window.speechSynthesis.speak(u);
  };
  const close = () => {
    stop();
    setCaught(false);
    setAsking(false);
    setOpen(false);
    setHint(false);
    setFailed(false);
  };
  const remember = (what: string) => {
    try {
      localStorage.setItem(scope, what + ":" + pihuDay(new Date()));
    } catch {}
  };
  const act = (fn: () => void) => {
    if (!quiet) remember("helped");
    close();
    setHappy(true);
    fn();
  };
  const show = () => {
    setOpen(true);
    setHint(false);
  };
  const action = (
    id: string,
    icon: React.ReactNode,
    label: string,
    fn: () => void,
  ) => (
    <button
      type="button"
      key={id}
      data-testid={"pi-" + id}
      onClick={() => act(fn)}
    >
      {icon}
      <span>{label}</span>
      <ChevronRight size={17} />
    </button>
  );
  return (
    <div className={"pi-guide" + (senior ? " pi-senior" : "")}>
      <button
        className="pi-perch"
        data-testid="pihu"
        aria-label="Pihu"
        aria-haspopup="dialog"
        type="button"
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, y: e.clientY, flight: false };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const x = e.clientX - d.x,
            y = e.clientY - d.y;
          if (Math.hypot(x, y) > 7) d.flight = true;
          if (d.flight)
            move({
              x: Math.min(144, Math.max(-12, x)),
              y: Math.min(52, Math.max(-56, y)),
            });
        }}
        onPointerCancel={() => {
          drag.current = null;
          move({ x: 0, y: 0 });
        }}
        onPointerUp={() => {
          if (drag.current?.flight) {
            setCaught(true);
            show();
          }
          drag.current = null;
          move({ x: 0, y: 0 });
        }}
        onClick={show}
      >
        <span
          style={{
            transform: "translate(" + offset.x + "px," + offset.y + "px)",
          }}
        >
          <Pihu
            size={78}
            scene={scene}
            prop={fresh && !reminder ? "radio" : "phone"}
            mood={
              offset.x || offset.y
                ? "fly"
                : happy
                  ? "happy"
                  : hint
                    ? "knock"
                    : "idle"
            }
          />
        </span>
      </button>
      <button
        type="button"
        className="pi-bubble"
        onClick={show}
        aria-haspopup="dialog"
        aria-label={"Pihu · " + ui.dadi.whatToAsk}
      >
        <strong>Pihu</strong>
        <span>{quiet ? ui.dadi.whatToAsk : message}</span>
        <ChevronRight size={16} />
      </button>
      <BottomSheet open={open} title="Pihu · APNA" onClose={close}>
        {asking ? (
          <PihuQuestion
            memberNames={p.memberNames}
            scene={scene}
            senior={senior}
            sender={sender}
            locale={locale}
            online={p.useBulbul}
            stop={stop}
            talking={talk}
            thinking={thinking}
            narrate={(line) => void say(line, line)}
            back={() => setAsking(false)}
            actions={{
              listen: () => act(p.onListen),
              call: () => act(p.onCall),
              reply: () => act(p.onReply),
              busy: () => act(() => p.onDraft(copy.draft)),
              memories: () => act(p.onStory),
              family: () => act(p.onFamily),
              plan: () => act(p.onPlan),
            }}
          />
        ) : (
          <div className="pi-panel">
            <div className="pi-intro">
              <Pihu
                size={105}
                scene={scene}
                mood={
                  talk
                    ? "responding"
                    : thinking
                      ? "thinking"
                      : caught
                        ? "happy"
                        : "idle"
                }
                prop="phone"
              />
              <div>
                <strong>
                  {caught ? copy.catchMe : copy.hello + ", " + p.viewer + "!"}
                </strong>
                <p>{caught && sender ? copy.call : message}</p>
              </div>
              <button
                data-testid="pi-say"
                type="button"
                aria-busy={thinking}
                aria-pressed={talk}
                aria-label={"Pihu · " + ui.dadi.listenFamily}
                onClick={() =>
                  talk || thinking
                    ? stop()
                    : say(
                        (caught ? copy.catchMe : copy.hello + ", " + p.viewer) +
                          ". " +
                          (caught && sender ? copy.call : message),
                      )
                }
              >
                <Volume2 size={21} />
              </button>
            </div>
            {failed && (
              <p role="status">
                {locale === "hi-IN"
                  ? "इस उपकरण पर आवाज़ उपलब्ध नहीं है।"
                  : "Audio unavailable on this device."}
              </p>
            )}
            <button
              className="pi-ask"
              data-testid="pi-ask"
              type="button"
              onClick={() => {
                stop();
                p.onSpeak();
                setAsking(true);
              }}
            >
              {turnCopy(locale).ask} <ChevronRight size={18} />
            </button>
            <div className="pi-actions">
              {reminder &&
                action(
                  "plan",
                  <Phone />,
                  ui.home.planCall + " · " + reminder,
                  p.onPlan,
                )}
              {sender &&
                action(
                  "listen",
                  <Play />,
                  ui.dadi.listenFamily + " · " + sender,
                  p.onListen,
                )}
              {sender && action("call", <Phone />, copy.call, p.onCall)}
              {sender &&
                action("busy", <Mic />, copy.busy, () => p.onDraft(copy.draft))}
              {action("memory", <BookHeart />, ui.dadi.memories, p.onStory)}
              {action("voice", <Mic />, "Pihu · हिन्दी / English", p.onVoice)}
            </div>
            <div className="pi-options">
              {p.canPin && (
                <button
                  type="button"
                  data-testid="pi-pin"
                  onClick={() => {
                    p.pin();
                    close();
                  }}
                >
                  <PictureInPicture2 size={17} />
                  {copy.pin}
                </button>
              )}
              <button
                type="button"
                data-testid="pi-quiet"
                onClick={() => {
                  remember("quiet");
                  setQuiet(true);
                  close();
                }}
              >
                <Moon size={16} />
                {copy.quiet}
              </button>
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
