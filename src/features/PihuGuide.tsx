"use client";
import { tunePihuClip } from "@/lib/pihu-tone";
import React, { useEffect, useRef, useState } from "react";
import type { Perch } from "./PihuCompanion";
import {
  suggest,
  learningHint,
  knockDelay,
  mayKnock,
  markKnock,
  perchText,
  type Choice,
} from "@/lib/pihu-companion";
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
import { guidance, tourSeen, Spotlight } from "./PihuHelp";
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
  playback?: "loading" | "playing";
  startTour?: boolean;
  startAsk?: boolean;
  guestTurnMode?: boolean;
  perch: Perch;
  due: boolean;
  detached: boolean;
  blocked: boolean;
  float: () => void;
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
  pin: (travel?: boolean) => void;
  canTravel: boolean;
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
  const [canTravel, allowTravel] = useState(false);
  useEffect(() => {
    allowTravel(
      !privateMode &&
        window.matchMedia("(pointer:fine) and (min-width: 800px)").matches,
    );
  }, [privateMode]);
  const pin = async (travel = false) => {
    const before = epoch.current;
    const child = travel
      ? window.open("about:blank", "_blank", "popup,width=110,height=110")
      : await (window as PiPWindow).documentPictureInPicture?.requestWindow({
          width: 110,
          height: 110,
        });
    if (!child) throw Error("Window unavailable");
    if (travel) child.document.documentElement.dataset.roam = "true";
    host?.close();
    if (before !== epoch.current) {
      child.close();
      return;
    }
    child.document.title = "Pihu · APNA";
    child.document.body.style.cssText = "margin:0;background:#fff9ef";
    // Popup and PiP documents do not inherit loaded Next.js stylesheets.
    // Keep SVG fragment references local and avoid refetching fonts in about:blank.
    child.document.body.style.fontFamily = "system-ui, sans-serif";
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        const style = child.document.createElement("style");
        style.textContent = Array.from(sheet.cssRules)
          .filter((rule) => rule.type !== CSSRule.FONT_FACE_RULE)
          .map((rule) => rule.cssText)
          .join("\n");
        child.document.head.append(style);
      } catch {
        if (!sheet.href) continue;
        const link = child.document.createElement("link");
        link.rel = "stylesheet";
        link.href = sheet.href;
        child.document.head.append(link);
      }
    }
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
    canTravel,
  };
}

export function PihuGuide(p: Props) {
  const player = useRef<HTMLAudioElement | null>(null);
  const pending = useRef<AbortController | null>(null);
  const [thinking, setThinking] = useState(false);
  const [asking, setAsking] = useState(false);
  const { quiet, pref, update, mute } = p.perch;
  const [float, wake, sound, learn, forget, , , fly] = perchText(p.locale);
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
  const choice = suggest(pref, fresh, p.due, !!sender);
  const message =
    choice === "plan" && reminder
      ? ui.home.planCall + " · " + reminder
      : choice === "busy"
        ? copy.busy
        : choice === "listen"
          ? fresh
            ? copy.note
            : ui.dadi.listenFamily + " · " + sender
          : choice === "call"
            ? copy.call
            : reminder
              ? ui.home.planCall + " · " + reminder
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
    if (
      !p.perch.ready ||
      p.detached ||
      p.blocked ||
      open ||
      quiet ||
      (!fresh && !p.due && !(pref.learn && sender))
    )
      return;
    const timer = setInterval(
      () => {
        if (
          document.hidden ||
          !mayKnock(pref, Date.now()) ||
          document.querySelector('[role="dialog"],dialog[open],input:focus,textarea:focus')
        )
          return;
        update((x) => markKnock(x, Date.now()));
        setHint(true);
        clearInterval(timer);
      },
      knockDelay(pref, p.due),
    );
    return () => clearInterval(timer);
  }, [
    p.perch.ready,
    p.detached,
    p.blocked,
    open,
    quiet,
    fresh,
    p.due,
    pref,
    sender,
    update,
  ]);
  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(false), 3000);
    return () => clearTimeout(timer);
  }, [hint]);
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
  const say = async (text: string, staticHint?: string, localOnly = false) => {
    stop();
    p.onSpeak();
    setFailed(false);
    // Only static UI copy goes to Bulbul. Personal names, drafts, reminders
    // and family notes never leave the page through this helper.
    if (p.useBulbul && !localOnly) {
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
        ].map(line => /[.!?।]$/.test(line.trim()) ? line.trim() : line.trim() + (["bn-IN","hi-IN","mr-IN"].includes(locale) ? "।" : ".")).join(" ");
      try {
        const response = await fetch("/api/narrate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: req.signal,
          body: JSON.stringify({
            text: phrase,
            languageCode: locale,
            actorId: "pihu",
            deliveryTone: senior ? "caring" : caught ? "positive" : "everyday",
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
          tunePihuClip(audio);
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
  const [intro, invite] = useState(false);
  const [step, setStep] = useState<number|null>(null);
  const eligible = p.perch.ready && !p.blocked && !p.detached && !quiet && !open;
  useEffect(() => {
    if (!eligible) return;
    try {
      if (document.documentElement.hasAttribute("data-pihu-desktop")) {
        const start = () => {
          if (!document.documentElement.hasAttribute("data-pihu-open") ||
              localStorage.getItem("apna.pihu.desktop-tour.v1") ||
              (senior && !sender) || document.querySelector("dialog[open],[role=dialog]")) return;
          localStorage.setItem("apna.pihu.desktop-tour.v1", "1");
          invite(false);
          setOpen(true);
          setStep(0);
        };
        window.addEventListener("pihu-open",start);
        start();
        return () => window.removeEventListener("pihu-open",start);
      }
      if (!localStorage.getItem(tourSeen)) {
        localStorage.setItem(tourSeen, "1");
        invite(true);
      }
    } catch {}
  }, [eligible, senior, sender]);
  useEffect(()=>{
    if(p.startTour){ invite(false); setOpen(true); setStep(0); }
  },[p.startTour]);
  useEffect(()=>{
    if(p.startAsk){invite(false); setOpen(true); setAsking(true)}
  },[p.startAsk]);
  const words = guidance[locale];
  const stops = [
    ...(sender ? [
      {label:ui.dadi.listenFamily+" · "+sender, key:"listen", line:words[4], run:p.onListen},
      {label:copy.call, key:"call", line:words[5], run:p.onCall},
      {label:ui.dadi.reply+" · "+sender, key:"reply", line:words[6], run:p.onReply},
    ] : []),
    {label:ui.dadi.memories, key:"memory", line:words[7], run:p.onStory},
    {label:ui.nav.family, key:"family", line:words[8], run:p.onFamily},
  ].filter(item=>!senior || !["memory","family"].includes(item.key));
  const toggle = stops.length>0 && <button type="button" data-testid="pi-tour-toggle" className="pi-toggle" role="switch"
    aria-checked={step!==null} onClick={()=>{stop();setStep(step===null?0:null)}}>{words[0]}<i/></button>;
  const close = () => {
    setStep(null);
    invite(false);
    stop();
    setCaught(false);
    setAsking(false);
    setOpen(false);
    setHint(false);
    setFailed(false);
  };
  useEffect(()=>{
    window.addEventListener("pihu-suspend",close);
    return ()=>window.removeEventListener("pihu-suspend",close);
  });
  const remember = (what: string) => {
    try {
      localStorage.setItem(scope, what + ":" + pihuDay(new Date()));
    } catch {}
  };
  const act = (fn: () => void, id?: string) => {
    if (id === "call" || id === "busy" || id === "plan" || id === "listen")
      p.perch.choose(id as Choice);
    if (!quiet) remember("helped");
    close();
    setHappy(true);
    fn();
  };
  const show = () => {
    invite(false);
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
      onClick={() => act(fn, id)}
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
        aria-label={hint && !quiet ? "Pihu · " + message : "Pihu"}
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
            if (pref.sound && !quiet)
              void say(copy.catchMe, copy.catchMe, true);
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
            prop={p.playback || (fresh && !reminder) ? "radio" : "phone"}
            level={p.playback==="playing" ? 0.3 : 0}
            mood={
              offset.x || offset.y
                ? "fly"
                : p.playback === "playing" ? "listening"
                : p.playback === "loading" ? "thinking"
                : happy
                  ? "delighted"
                  : !quiet && p.due ? "knock"
                  : !quiet && fresh ? "curious"
                  : hint && !quiet
                    ? "knock"
                    : "idle"
            }
          />
        </span>
      </button>
      <button className="pi-voice-entry" type="button" data-testid="ghar-saathi"
        aria-haspopup="dialog" aria-labelledby="pi-voice-title" aria-describedby="pi-voice-example"
        onClick={()=>{stop();p.onVoice()}}>
        <span>
          <strong id="pi-voice-title">{voiceEntry[locale][0]}</strong>
          <small id="pi-voice-example">{voiceEntry[locale][1]}</small>
        </span>
        <span className="pi-mic"><Mic size={20} aria-hidden="true"/></span>
      </button>
      {!intro && !quiet && !open && (hint || p.due) && <button type="button" className="pi-bubble" onClick={show}><strong>Pihu</strong><span>{hint||p.due?message:fresh&&sender?ui.dadi.listenFamily+" · "+sender:sender?ui.dadi.whatToAsk+" · "+sender:ui.dadi.memories}</span><ChevronRight size={17}/></button>}
      {intro && eligible && stops.length>0 && <div className="pi-tip" data-testid="pi-welcome">
        <button onClick={()=>{show();setStep(0)}}>{words[1]} →</button>
        <button aria-label={ui.language.close} onClick={()=>invite(false)}>×</button>
      </div>}
      {open && step!==null && stops[step] && <Spotlight
        scene={scene} locale={locale} step={step} count={stops.length} item={stops[step]}
        change={setStep} close={close} run={()=>act(stops[step].run)} toggle={toggle}/>}
      <BottomSheet open={open && (step===null || !stops[step])} title="Pihu · APNA" onClose={close}>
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
              listen: () => act(p.onListen, "listen"),
              call: () => act(p.onCall, "call"),
              reply: () => act(p.onReply),
              busy: () => act(() => p.onDraft(copy.draft), "busy"),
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
              <div className="pc-comic">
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
            {toggle}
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
              {!p.guestTurnMode && action("voice", <Mic />, "Pihu · हिन्दी / English", p.onVoice)}
            </div>
            <div className="pi-options">
              <button
                type="button"
                data-testid="pi-float"
                onClick={() => {
                  close();
                  p.float();
                }}
              >
                <Pihu size={32} scene={scene} />
                {float}
              </button>
              {p.canTravel && (
                <button
                  type="button"
                  data-testid="pi-roam"
                  onClick={() => {
                    p.pin(true);
                    close();
                  }}
                >
                  <Pihu scene={scene} mood="fly" size={31} />
                  {fly}
                </button>
              )}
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
                  mute();

                  close();
                }}
              >
                <Moon size={16} />
                {quiet ? wake : copy.quiet}
              </button>
            </div>
            <div className="pc-settings">
              <label>
                <input
                  type="checkbox"
                  checked={pref.sound}
                  onChange={() => update((x) => ({ ...x, sound: !x.sound }))}
                />
                {sound}
              </label>
              <label>
                <input
                  data-testid="perch-learn"
                  aria-describedby="pi-learn-info"
                  type="checkbox"
                  checked={pref.learn}
                  onChange={() =>
                    update((x) => ({
                      ...x,
                      learn: !x.learn,
                      scores: [0, 0, 0],
                      periods: [],
                      ignored: false,
                    }))
                  }
                />
                {learn}
              </label>
              <small id="pi-learn-info" style={{gridColumn:"1 / -1",lineHeight:1.5,whiteSpace:"normal"}}>{learningHint(locale)}</small>
              {pref.learn && (
                <button
                  type="button"
                  onClick={() =>
                    update((x) => ({
                      ...x,
                      learn: false,
                      scores: [0, 0, 0],
                      periods: [],
                      ignored: false,
                    }))
                  }
                >
                  {forget}
                </button>
              )}
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}

const voiceEntry: Record<SupportedLocale, [string,string]> = {
  "en-IN":["Talk to Pihu", 'Say “Open my memories”'],
  "hi-IN":["पीहू से बोलें", 'कहें “मेरी यादें खोलो”'],
  "bn-IN":["পিহুর সঙ্গে কথা বলুন", 'বলুন “Open my memories”'],
  "ta-IN":["பிஹுவுடன் பேசுங்கள்", '“Open my memories” என்று சொல்லுங்கள்'],
  "te-IN":["పిహుతో మాట్లాడండి", '“Open my memories” అని చెప్పండి'],
  "kn-IN":["ಪಿಹು ಜೊತೆ ಮಾತನಾಡಿ", '“Open my memories” ಎಂದು ಹೇಳಿ'],
  "ml-IN":["പിഹുവിനോട് സംസാരിക്കൂ", '“Open my memories” എന്ന് പറയൂ'],
  "mr-IN":["पिहूशी बोला", '“Open my memories” असे म्हणा'],
  "gu-IN":["પીહુ સાથે વાત કરો", '“Open my memories” બોલો'],
  "pa-IN":["ਪਿਹੂ ਨਾਲ ਗੱਲ ਕਰੋ", '“Open my memories” ਕਹੋ'],
  "or-IN":["ପିହୁ ସହ କଥା ହୁଅନ୍ତୁ", '“Open my memories” କୁହନ୍ତୁ'],
};
