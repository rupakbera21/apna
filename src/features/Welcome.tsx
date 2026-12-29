"use client";
import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Phone,
  BookHeart,
  Volume2,
  Plus,
  Accessibility,
  Check,
} from "lucide-react";
import { useDemoVoice } from "./useDemoVoice";
import { householdName, placeLabel } from "@/lib/i18n/household";
import { BrandLogo } from "@/components/BrandLogo";
import { Pihu } from "@/components/Pihu";
import { Street } from "@/components/Street";
import { Look, Embroidery } from "@/components/HomeLook";
import { themes } from "@/lib/home-setup";

import { DEMO_FAMILY_LIST } from "@/lib/demo-families";
import { greeting } from "@/lib/ghar";
import { LANGUAGE_LIST, type SupportedLocale } from "@/lib/languages";
import { getUiCatalog } from "@/lib/i18n/messages";
import { reading, previewNotice } from "@/lib/i18n/reading";
import { welcomeCopy } from "@/lib/i18n/welcome";
const guide: Record<SupportedLocale, string> = {
  "en-IN": "Show me the controls",
  "hi-IN": "पीहू से सीखें",
  "bn-IN": "পিহুর সঙ্গে শিখুন",
  "ta-IN": "பிஹுவுடன் கற்க",
  "te-IN": "పిహుతో నేర్చుకోండి",
  "kn-IN": "ಪಿಹು ಜೊತೆ ಕಲಿಯಿರಿ",
  "ml-IN": "പിഹുവിനൊപ്പം പഠിക്കാം",
  "mr-IN": "पिहूसोबत शिका",
  "gu-IN": "પિહુ સાથે શીખો",
  "pa-IN": "ਪੀਹੂ ਨਾਲ ਸਿੱਖੋ",
  "or-IN": "ପିହୁ ସହ ଶିଖନ୍ତୁ",
};
const addresses = [
  ["Jaipur", "Sharma"],
  ["Kolkata", "Chatterjee"],
  ["Chennai", "Iyer"],
] as const;
export type Entry = "skip" | "home" | "setup" | "senior" | "tour";
export const welcomeKey = "apna.welcome.v1";
export function Welcome({
  finish,
  initialLanguage,
  initialFamily,
  allowSetup,
}: {
  initialFamily: string;
  initialLanguage: SupportedLocale;
  finish: (entry: Entry, index: number, language?: SupportedLocale) => void;
  allowSetup: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, choose] = useState(
      Math.max(
        0,
        DEMO_FAMILY_LIST.findIndex((f) => f.id === initialFamily),
      ),
    ),
    [step, setStep] = useState(0);
  const voice = useDemoVoice();
  function go(next: number) {
    voice.stop();
    setStep(next);
  }
  const manuallyPicked = useRef(false);
  const [chosen, setChosen] = useState<SupportedLocale>();
  const lang = chosen ?? initialLanguage;
  const ui = getUiCatalog(lang),
    english = lang === "en-IN";
  const [
    headline,
    emotion,
    purpose,
    chooseFamily,
    demo,
    skip,
    enter,
    explain,
    explore,
    create,
    simple,
    tea,
    play,
    teaQuestion,
    playQuestion,
  ] = welcomeCopy[lang];
  const cards = addresses.map((pair) => pair.map((x) => placeLabel(x, lang)));
  const [city, family] = cards[index];
  const home = DEMO_FAMILY_LIST[index],
    locale = home.primaryIndicLocale;
  const elder =
    lang === locale ? home.members.dadi.hindiName : home.members.dadi.name;
  const memory = [ui.home.pickleTitle, tea, play][index];
  const question = [ui.home.pickleQuestion, teaQuestion, playQuestion][index];
  const done = (entry: Entry) =>
    finish(
      entry,
      entry === "skip" &&
        initialFamily.startsWith("local-") &&
        !manuallyPicked.current
        ? -1
        : index,
      chosen,
    );
  const [previous, backTo] = useState(0);
  const startDemo = () => {
    backTo(step);
    go(2);
    void voice.play(greeting(home, lang), lang, home.id);
  };
  const [, color, sun, paper, scene] = themes[locale];
  React.useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    const el = dialog.current!;
    el.scrollTop = 0;
    el.querySelector("h1")?.focus({ preventScroll: true });
  }, [step]);
  const titles = [
    headline,
    householdName(home, lang),
    elder,
    english ? "A memory worth keeping" : ui.dadi.memories,
    english ? "A reason to call " + elder : ui.dadi.whatToAsk,
  ];
  const lines = [
    emotion,
    explain,
    "“" + greeting(home, lang) + "”",
    memory,
    "“" + question + "”",
  ];
  const demoAction = (
    <button className={step === 0 ? "enter" : "demo-link"} onClick={startDemo}>
      {demo}
    </button>
  );
  return (
    <Look.Provider value={locale}>
      <dialog
        ref={dialog}
        data-step={step}
        lang={lang}
        className="welcome"
        aria-labelledby="welcome-title"
        onCancel={(e) => {
          e.preventDefault();
          done("skip");
        }}
        style={
          {
            "--primary": color,
            "--paper": paper,
            "--sunlight": sun,
          } as React.CSSProperties
        }
      >
        <header>
          <BrandLogo height={24} />
          <select
            className="intro-language"
            aria-label={ui.language.chooseLanguage}
            value={lang}
            onChange={(e) => {
              voice.stop();
              setChosen(e.target.value as SupportedLocale);
            }}
          >
            {LANGUAGE_LIST.map((l) => (
              <option key={l.code} value={l.code} lang={l.code}>
                {l.nativeName}
              </option>
            ))}
          </select>
          <button onClick={() => done("skip")} aria-label={skip}>
            {skip}
          </button>
        </header>
        <div className="postcard" key={locale}>
          <Street />
          <div className="postbird">
            <Pihu
              scene={scene}
              size={145}
              mood={
                voice.state === "playing"
                  ? "listening"
                  : voice.state === "loading"
                    ? "thinking"
                    : step === 4
                      ? "happy"
                      : "idle"
              }
              level={0.35}
              prop={step === 2 ? "radio" : "phone"}
            />
          </div>
        </div>
        <section>
          <div className="choose-caption">{chooseFamily}</div>
          <div className="places" role="group" aria-label={chooseFamily}>
            {cards.map(([place, name], i) => (
              <button
                key={place}
                aria-label={place + " · " + name}
                aria-pressed={i === index}
                onClick={() => {
                  voice.stop();
                  manuallyPicked.current = true;
                  choose(i);
                }}
              >
                {i === index && <Check size={14} />}
                <span>
                  {place}
                  <small>{name}</small>
                </span>
              </button>
            ))}
          </div>
          <div aria-live="polite" key={step} className="intro-copy">
            <small>
              {step === 0
                ? "Ghar ki awaaz, jahaan bhi ho"
                : family + " · " + city + " · " + ui.home.demoSuffix}
            </small>
            <h1 tabIndex={-1} id="welcome-title">
              {titles[step]}
            </h1>
            <p>{lines[step]}</p>
            {step === 2 && (
              <button
                className="story-audio"
                data-state={voice.state}
                onClick={() =>
                  voice.state === "playing" || voice.state === "loading"
                    ? voice.stop()
                    : void voice.play(greeting(home, lang), lang, home.id)
                }
              >
                <Volume2 size={18} />
                <span aria-live="polite">
                  {voice.state === "error"
                    ? ui.common.tryAgain
                    : voice.state === "loading" || voice.state === "playing"
                      ? ui.common.cancel
                      : reading[lang].listen}
                </span>
                <span className="story-wave" aria-hidden="true">
                  {[7, 13, 19, 10, 16, 8, 12].map((h) => (
                    <i
                      key={h}
                      style={{ height: h, animationDelay: -h / 10 + "s" }}
                    />
                  ))}
                </span>
                <small>
                  {voice.state === "loading"
                    ? ui.common.loading
                    : ui.common.aiNarration}
                </small>
              </button>
            )}
            {step === 0 && <strong className="intro-purpose">{purpose}</strong>}
            {step === 4 && (
              <p className="intro-warning">{previewNotice[lang]}</p>
            )}
          </div>
          {step === 0 ? (
            <div className="intro-flow">
              <span>
                <Volume2 />
                {english ? "Hear updates" : reading[lang].listen}
              </span>
              <span>
                <BookHeart />
                {english ? "Keep stories" : ui.dadi.memories}
              </span>
              <span>
                <Phone />
                {english ? "Call home" : ui.home.planCall}
              </span>
            </div>
          ) : (
            <Embroidery />
          )}
          {step === 0 ? (
            <>
              {demoAction}
              <button className="other-entry" onClick={() => go(1)}>
                {enter}
                <ArrowRight size={16} />
              </button>
            </>
          ) : step === 1 ? (
            <div className="entry-options">
              <button className="enter" onClick={() => done("home")}>
                {explore.replace("@", family)}
                <ArrowRight />
              </button>
              {allowSetup && (
                <button onClick={() => done("setup")}>
                  <Plus />
                  {create}
                </button>
              )}
              <button onClick={() => done("senior")}>
                <Accessibility />
                {simple.replace("@", elder)}
              </button>
            </div>
          ) : (
            <button
              className="enter"
              onClick={() => (step === 4 ? done("home") : go(step + 1))}
            >
              {
                (english
                  ? ["See the memory", "Find a question", "Open home"]
                  : [ui.dadi.memories, ui.dadi.whatToAsk, ui.common.done])[
                  step - 2
                ]
              }
              <ArrowRight size={19} />
            </button>
          )}
          {step === 4 && (
            <button className="other-entry" onClick={() => done("tour")}>
              {english ? "Show me the controls" : guide[lang]}{" "}
              <ArrowRight size={16} />
            </button>
          )}
          {step > 0 && (
            <div className="intro-foot">
              <button onClick={() => go(step === 2 ? previous : step - 1)}>
                <ArrowLeft size={16} />
                {ui.common.back}
              </button>
              {step === 1 ? (
                demoAction
              ) : (
                <span>
                  {ui.home.demoSuffix} · {step - 1} / 3
                </span>
              )}
            </div>
          )}
        </section>
      </dialog>
    </Look.Provider>
  );
}
