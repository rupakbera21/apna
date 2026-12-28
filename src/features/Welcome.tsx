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
import { BrandLogo } from "@/components/BrandLogo";
import { Pihu } from "@/components/Pihu";
import { Street } from "@/components/Street";
import { Look, Embroidery } from "@/components/HomeLook";
import { themes } from "@/lib/home-setup";

const cards = [
  [
    "hi-IN",
    "Jaipur",
    "Sharma",
    "Rohan",
    "Dadi",
    "Call me before you add the spices.",
    "An old pickle jar brings back memories of summers in Dadi’s kitchen.",
    "Dadi, when do you add the masala?",
  ],
  [
    "bn-IN",
    "Kolkata",
    "Chatterjee",
    "Mili",
    "Ma",
    "Shall we have tea together on Thursday?",
    "Mili remembers sitting with Ma on the balcony after school.",
    "Ma, what time shall we have tea on Thursday?",
  ],
  [
    "ta-IN",
    "Chennai",
    "Iyer",
    "Kavin",
    "Paati",
    "Will you say your first line for me?",
    "Kavin has a speaking part in the school play. Paati wants to hear it.",
    "Paati, can I practise my first line with you?",
  ],
] as const;
export type Entry = "skip" | "home" | "setup" | "senior" | "tour";
export const welcomeKey = "apna.welcome.v1";
export function Welcome({
  finish,
  allowSetup,
}: {
  finish: (entry: Entry, index: number) => void;
  allowSetup: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, choose] = useState(0),
    [step, go] = useState(0);
  const [locale, city, family, person, elder, note, memory, question] =
    cards[index];
  const [, color, sun, paper, scene] = themes[locale];
  useEffect(() => {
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
    "When did you last call home?",
    "Meet " + person + "’s family",
    "A message from " + elder,
    "A memory worth keeping",
    "A reason to call " + elder,
  ];
  const lines = [
    "I’m Pihu. I’ll help you hear family updates in your language and find something to talk about on your next call.",
    "Try a fictional household in " +
      ["English and Hindi", "Bengali and English", "Tamil and English"][index] +
      ". You can switch languages and families any time.",
    "“" + note + "”",
    memory,
    "“" + question + "”",
  ];
  return (
    <Look.Provider value={locale}>
      <dialog
        ref={dialog}
        lang="en"
        className="welcome"
        aria-labelledby="welcome-title"
        onCancel={(e) => {
          e.preventDefault();
          finish("skip", index);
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
          <BrandLogo height={27} />
          <button onClick={() => finish("skip", index)} aria-label="Enter APNA">
            Skip intro <ArrowRight size={16} />
          </button>
        </header>
        <div className="postcard" key={locale}>
          <Street />
          <div className="postbird">
            <Pihu
              scene={scene}
              size={145}
              mood={step === 4 ? "happy" : "idle"}
              prop={step === 2 ? "radio" : "phone"}
            />
          </div>
        </div>
        <section>
          <div className="places" aria-label="Preview a sample family">
            {cards.map(([code, place, name], i) => (
              <button
                key={code}
                aria-label={name + " family · " + place}
                aria-pressed={i === index}
                onClick={() => choose(i)}
              >
                {i === index && <Check size={14} />}
                {place}
              </button>
            ))}
          </div>
          <div aria-live="polite" key={step} className="intro-copy">
            <small>
              {step === 0
                ? "Ghar ki awaaz, jahaan bhi ho"
                : family + " family · " + city + " · Demo"}
            </small>
            <h1 tabIndex={-1} id="welcome-title">
              {titles[step]}
            </h1>
            <p>{lines[step]}</p>
          </div>
          {step === 0 ? (
            <div className="intro-flow">
              <span>
                <Volume2 />
                Hear updates
              </span>
              <span>
                <BookHeart />
                Keep stories
              </span>
              <span>
                <Phone />
                Call home
              </span>
            </div>
          ) : (
            <Embroidery />
          )}
          {step === 1 ? (
            <div className="entry-options">
              <button className="enter" onClick={() => finish("home", index)}>
                Explore the {family} family <ArrowRight />
              </button>
              {allowSetup && (
                <button onClick={() => finish("setup", index)}>
                  <Plus /> Create my demo family
                </button>
              )}
              <button onClick={() => finish("senior", index)}>
                <Accessibility /> Try {elder}’s simple view
              </button>
            </div>
          ) : (
            <button
              className="enter"
              onClick={() =>
                step === 0
                  ? go(1)
                  : step === 4
                    ? finish("tour", index)
                    : go(step + 1)
              }
            >
              {
                [
                  "Take me home",
                  "",
                  "See the memory",
                  "Find a question",
                  "Show me the controls",
                ][step]
              }{" "}
              <ArrowRight size={19} />
            </button>
          )}
          <div className="intro-foot">
            {step > 0 && (
              <button onClick={() => go(step === 2 ? 0 : step - 1)}>
                <ArrowLeft size={16} /> Back
              </button>
            )}
            {step < 2 ? (
              <button onClick={() => go(2)}>60-second demo with Pihu →</button>
            ) : (
              <span>Demo · {step - 1} / 3</span>
            )}
          </div>
        </section>
      </dialog>
    </Look.Provider>
  );
}
