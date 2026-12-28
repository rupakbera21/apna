"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, Square, Volume2 } from "lucide-react";
import { Pihu } from "@/components/Pihu";
import { extensionForMimeType, pickSupportedAudioMimeType } from "@/lib/audio";
import { getUiCatalog } from "@/lib/i18n/messages";
import { getLanguageMeta, type SupportedLocale } from "@/lib/languages";
import {
  intents,
  welcome,
  matchTurn,
  suggest,
  turnCopy,
  type Intent,
  type Suggestion,
} from "@/lib/pihu-turn";
import { DEMO_FAMILY_LIST } from "@/lib/demo-families";
import { pihuLines } from "@/lib/pihu";

// Route requests naming a person to the picker. Never treat an arbitrary
// named person as the author of the latest note, or send known aliases for inference.
const demoNames = DEMO_FAMILY_LIST.flatMap((family) =>
  Object.values(family.memberAliases).flat(),
);
type Props = {
  memberNames: string[];
  locale: SupportedLocale;
  senior: boolean;
  scene: string;
  sender: string;
  online: boolean;
  talking: boolean;
  thinking: boolean;
  stop: () => void;
  narrate: (label: string) => void;
  actions: Record<Suggestion, () => void>;
  back: () => void;
};
type Step = "ready" | "requesting" | "recording" | "waiting";

export function PihuQuestion(p: Props) {
  const { locale, senior, sender, scene } = p;
  const copy = turnCopy(locale),
    words = pihuLines(locale, senior, sender),
    ui = getUiCatalog(locale);
  const [step, setStep] = useState<Step>("ready");
  const [level, setLevel] = useState(0);
  const [text, setText] = useState("");
  const [answer, setAnswer] = useState<Intent | null>(null);
  const [choice, setChoice] = useState<Suggestion | null>(null);
  const [failure, setFailure] = useState(false);
  const [remote, setRemote] = useState(false);
  const readTurn = useRef(false);
  const owner = useRef<AbortController | null>(null);
  const finish = useRef<(() => void) | null>(null);
  const labels: Record<Suggestion, string> = {
    listen: ui.dadi.listenFamily,
    call: copy.preview + " · " + words.call,
    busy: words.busy,
    reply: ui.dadi.reply,
    memories: ui.dadi.memories,
    family: ui.nav.family,
    plan: ui.home.planCall,
  };
  const needsName =
    choice && ["call", "busy", "reply", "listen"].includes(choice);
  function interpret(input: string): Intent {
    const local = matchTurn(input, locale);
    if (local !== "help") return local;
    const question = input.normalize("NFC").toLowerCase();
    const mentions = [...demoNames, ...p.memberNames].some((name) => {
      const word = name?.trim().normalize("NFC").toLowerCase();
      if (!word) return false;
      return /^[a-z ]+$/.test(word)
        ? new RegExp("\\b" + word + "\\b").test(question)
        : question.includes(word);
    });
    return mentions ? "family" : "help";
  }
  const prompt = !answer
    ? welcome(locale, senior)
    : answer === "news" && sender
      ? words.note
      : choice
        ? choice === "call"
          ? words.call
          : choice === "busy"
            ? words.draft
            : labels[choice]
        : answer === "cancel"
          ? ui.common.done
          : !sender && answer && answer !== "help"
            ? ui.dadi.noNotes
            : copy.clarify;
  const label = choice
    ? (choice === "call" ? copy.preview : labels[choice]) +
      (needsName ? " · " + sender : "")
    : "";
  function clear() {
    readTurn.current=false;
    owner.current?.abort();
    owner.current = null;
    finish.current = null;
    setStep("ready");
    setLevel(0);
    setText("");
    setFailure(false);
    setRemote(false);
    setChoice(null);
    setAnswer(null);
  }
  useEffect(() => {
    const hide = () => {
      if (document.hidden) clear();
    };
    window.addEventListener("pagehide", clear);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("pagehide", clear);
      document.removeEventListener("visibilitychange", hide);
      owner.current?.abort();
    };
  }, []);
  function resolve(intent: Intent) {
    setRemote(false);
    setFailure(false);
    setChoice(suggest(intent, choice, !!sender));
    setAnswer(intent);
  }
  function fail(signal: AbortSignal) {
    if (signal.aborted) return;
    clear();
    setFailure(true);
  }
  async function classify() {
    const question = text.trim();
    if (!question || step !== "ready" || owner.current) return;
    p.stop();
    const local = interpret(question);
    if (local !== "help" || !p.online) {
      resolve(local);
      return;
    }
    // Unknown questions stay on device until the user chooses the labelled AI button.
    if (!remote) {
      setAnswer(null);
      setRemote(true);
      return;
    }
    const task = new AbortController();
    owner.current = task;
    setStep("waiting");
    const timer = setTimeout(() => fail(task.signal), 9000);
    try {
      const res = await fetch("/api/assistant/pihu", {
        method: "POST",
        signal: task.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: question, locale, previous: choice }),
      });
      if (!res.ok) throw Error();
      const { intent } = await res.json();
      if (task.signal.aborted) return;
      owner.current = null;
      setStep("ready");
      resolve(intents.includes(intent) ? intent : "help");
    } catch {
      fail(task.signal);
    } finally {
      clearTimeout(timer);
    }
  }
  async function record() {
    if (owner.current || !p.online) return;
    p.stop();
    setFailure(false);
    setText("");
    setRemote(false);
    setAnswer(null);
    const task = new AbortController();
    owner.current = task;
    const { signal } = task;
    setStep("requesting");
    let watchdog = setTimeout(() => fail(signal), 20000);
    signal.addEventListener("abort", () => clearTimeout(watchdog), {
      once: true,
    });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const release = () => stream.getTracks().forEach((t) => t.stop());
      if (signal.aborted) {
        release();
        return;
      }
      signal.addEventListener("abort", release, { once: true });
      clearTimeout(watchdog);
      const mimeType = pickSupportedAudioMimeType();
      const rec = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined,
      );
      const parts: Blob[] = [];
      let frame = 0,
        ctx: AudioContext | undefined;
      const cleanup = () => {
        cancelAnimationFrame(frame);
        void ctx?.close().catch(() => {});
        ctx = undefined;
        rec.onstop = null;
        rec.onerror = null;
        rec.ondataavailable = null;
        if (rec.state === "recording") rec.stop();
        release();
      };
      signal.addEventListener("abort", cleanup, { once: true });
      try {
        ctx = new AudioContext();
        const meter = ctx.createAnalyser();
        meter.fftSize = 512;
        ctx.createMediaStreamSource(stream).connect(meter);
        const data = new Float32Array(meter.fftSize);
        const tick = () => {
          meter.getFloatTimeDomainData(data);
          setLevel(
            Math.min(
              1,
              Math.sqrt(data.reduce((s, x) => s + x * x, 0) / data.length) * 5,
            ),
          );
          frame = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        /* Keep the listening pose if no audio meter is available. */
      }
      rec.onerror = () => fail(signal);
      rec.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data);
      };
      rec.onstop = async () => {
        if (signal.aborted) return;
        cleanup();
        finish.current = null;
        clearTimeout(watchdog);
        setLevel(0);
        setStep("waiting");
        watchdog = setTimeout(() => fail(signal), 16000);
        try {
          const audio = new Blob(parts, {
            type: rec.mimeType || parts[0]?.type || "audio/webm",
          });
          if (!audio.size) throw Error();
          const form = new FormData();
          form.append(
            "file",
            audio,
            "question." + extensionForMimeType(audio.type),
          );
          form.append("language_code", locale);
          const response = await fetch("/api/notes/transcribe", {
            method: "POST",
            body: form,
            signal,
          });
          if (!response.ok) throw Error();
          const { transcript } = await response.json();
          if (signal.aborted) return;
          if (
            typeof transcript !== "string" ||
            !transcript.trim() ||
            transcript.length > 240
          )
            throw Error();
          setText(transcript);
          setStep("ready");
          owner.current = null;
          const local = interpret(transcript);
          if (local === "help") setRemote(true);
          else {
            readTurn.current=location.origin==="http://127.0.0.1:43172";
            resolve(local);
          }
        } catch {
          fail(signal);
        } finally {
          clearTimeout(watchdog);
        }
      };
      rec.start();
      setStep("recording");
      finish.current = () => {
        if (rec.state === "recording") {
          rec.stop();
          release();
        }
      };
      watchdog = setTimeout(() => finish.current?.(), 12000);
    } catch {
      fail(signal);
    }
  }
  const ready = step === "ready";
  useEffect(()=>{
    if(!readTurn.current || !ready)return;
    readTurn.current=false;
    if(!document.hidden && choice)p.narrate(choice==="call"?copy.preview:choice==="busy"?words.busy:labels[choice]);
  });
  const listening = step === "recording";
  const speaking = p.talking || p.thinking;
  return (
    <section className="pi-question" lang={locale} data-senior={senior}>
      <div className="pi-intro">
        <Pihu
          scene={scene}
          level={level}
          size={92}
          mood={
            listening
              ? "listening"
              : !ready || p.thinking
                ? "thinking"
                : p.talking
                  ? "responding"
                  : choice && answer
                    ? "happy"
                    : "idle"
          }
        />
        <div aria-live="polite">
          <strong>
            {words.hello}! · {getLanguageMeta(locale).nativeName}
          </strong>
          <p>
            {failure
              ? ui.common.tryAgain
              : listening
                ? copy.record + "…"
                : !ready
                  ? ui.common.loading
                  : remote
                    ? copy.clarify
                    : prompt}
          </p>
        </div>
        {ready && !remote && (
          <button
            type="button"
            aria-label={ui.common.aiNarration}
            data-testid="turn-say"
            onClick={() =>
              speaking
                ? p.stop()
                : p.narrate(
                    !answer
                      ? welcome(locale, senior)
                      : answer === "news" && sender
                        ? ui.dadi.listenFamily
                        : choice === "call"
                          ? copy.preview
                          : choice
                            ? choice === "busy"
                              ? words.draft
                              : labels[choice]
                            : copy.clarify,
                  )
            }
          >
            <Volume2 size={20} />
          </button>
        )}
      </div>
      {ready && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!remote) void classify();
          }}
        >
          <input
            data-testid="turn-input"
            aria-label={copy.ask}
            placeholder={copy.examples[0]}
            autoComplete="off"
            maxLength={240}
            disabled={!ready}
            value={text}
            onChange={(e) => {
              p.stop();
              setText(e.target.value);
              setRemote(false);
              setAnswer(null);
              setFailure(false);
            }}
          />
          <button type="submit" disabled={!ready || !text.trim() || remote}>
            {copy.ask}
          </button>
        </form>
      )}
      {ready && remote && (
        <button
          className="pi-next"
          type="button"
          data-testid="turn-ai"
          onClick={() => void classify()}
        >
          Sarvam 105B · {copy.ask} →
        </button>
      )}
      {ready && !remote && answer && choice && (
        <button
          type="button"
          className="pi-next"
          data-testid="turn-next"
          onClick={() => {
            p.stop();
            p.actions[choice]();
          }}
        >
          {label} →
        </button>
      )}
      {ready && !remote && (
        <div className="pi-samples">
          {(choice && needsName ? [2, 3, 4] : [0, 5, 7])
            .filter((i) => intents[i] !== choice)
            .map((i) => (
              <button
                type="button"
                key={i}
                onClick={() => {
                  p.stop();
                  setText(copy.examples[i]);
                  resolve(matchTurn(copy.examples[i], locale));
                }}
              >
                {copy.examples[i]}
              </button>
            ))}
        </div>
      )}
      {p.online && <small>{copy.privacy}</small>}
      <div className="pi-samples">
        {p.online && (ready || listening) && (
          <button
            type="button"
            data-testid="turn-mic"
            onClick={() => (listening ? finish.current?.() : void record())}
          >
            {listening ? <Square size={16} /> : <Mic size={16} />}{" "}
            {listening ? ui.common.done : copy.record}
          </button>
        )}
        <button
          type="button"
          data-testid="turn-back"
          onClick={() => {
            p.stop();
            clear();
            if (ready) p.back();
          }}
        >
          {ready ? ui.common.back : ui.common.cancel}
        </button>
      </div>
    </section>
  );
}
