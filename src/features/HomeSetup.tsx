"use client";
import { familyText } from "@/lib/i18n/family";
import { getUiCatalog } from "@/lib/i18n/messages";
import { Look, Embroidery } from "@/components/HomeLook";
import { Pihu } from "@/components/Pihu";
import { useState } from "react";
import { FamilyAvatar, portraits } from "@/components/FamilyAvatar";
import { LANGUAGE_LIST, type SupportedLocale } from "@/lib/languages";
import { SHARMA_MEMBERS } from "@/lib/sample-data";
import { themes, makeHome, type Home, type HomeInput } from "@/lib/home-setup";

export function HomeSetup({
  initialLanguage = "hi-IN",
  onCreate,
  onBack,
}: {
  initialLanguage?: SupportedLocale;
  onCreate: (home: Home) => void;
  onBack: () => void;
}) {
  const words = familyText[initialLanguage],
    ui = getUiCatalog(initialLanguage),
    en = initialLanguage === "en-IN";
  const [v, set] = useState<HomeInput>({
    name: "",
    me: "",
    other: "",
    language: initialLanguage,
    receiver: "hi-IN",
    selfPortrait: "rohan",
    otherPortrait: "dadi",
    simple: true,
    palette: initialLanguage,
  });
  const [step, go] = useState(0);
  const [picked, pick] = useState(false);
  const [theme, color, sun, paper, scene] = themes[v.palette];
  const first = step === 0,
    person = first ? "me" : "other",
    face = first ? "selfPortrait" : "otherPortrait";
  const lang = first ? "language" : "receiver";
  const same =
    v.me.trim().normalize().toLowerCase() ===
    v.other.trim().normalize().toLowerCase();
  const ready = v.name.trim() && v[person].trim() && (first || !same);
  return (
    <form
      className="home-setup"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        if (step < 2) go(step + 1);
        else onCreate(makeHome(v, crypto.randomUUID()));
      }}
    >
      <Look.Provider value={v.palette}>
        <div
          className="look-preview"
          style={
            {
              "--primary": color,
              background: paper,
              color,
            } as React.CSSProperties
          }
        >
          <Pihu scene={scene} size={64} mood="happy" />
          <div>
            <strong>{theme}</strong>
            <br />
            <small>
              {!en
                ? words.theme
                : picked
                  ? "Your chosen theme"
                  : "Suggested from your language · Change in step 3"}
            </small>
          </div>
          <Embroidery />
        </div>
      </Look.Provider>
      <div className="setup-steps">
        {[0, 1, 2].map((i) => (
          <i key={i} style={{ opacity: i <= step ? 1 : 0.15 }} />
        ))}
      </div>
      <strong>
        {
          ["1/3 · " + words.me, "2/3 · " + words.other, "3/3 · " + words.theme][
            step
          ]
        }
      </strong>
      {step < 2 ? (
        <div className="setup-grid" key={person}>
          {first && (
            <label>
              {words.family}
              <input
                required
                maxLength={30}
                placeholder={en ? "e.g. Sen family" : words.family}
                value={v.name}
                onChange={(e) => set({ ...v, name: e.target.value })}
              />
            </label>
          )}
          <label>
            {first ? words.me : words.other}
            <input
              required
              maxLength={24}
              value={v[person]}
              onChange={(e) => set({ ...v, [person]: e.target.value })}
              placeholder={
                !en
                  ? first
                    ? words.me
                    : words.other
                  : first
                    ? "e.g. Tara"
                    : "e.g. Nani"
              }
            />
          </label>
          {!first && same && <small>{words.duplicate}</small>}
          <label>
            {!en
              ? ui.language.chooseLanguage
              : first
                ? "Your language"
                : "Their language"}
            <select
              value={v[lang]}
              onChange={(e) => {
                const l = e.target.value as SupportedLocale;
                set({
                  ...v,
                  [lang]: l,
                  ...(first && !picked ? { palette: l } : {}),
                });
              }}
            >
              {LANGUAGE_LIST.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeName}
                </option>
              ))}
            </select>
          </label>
          <div aria-label="Choose portrait" className="portrait-row">
            {portraits.map((p, i) => (
              <button
                key={p}
                type="button"
                aria-label={"Portrait " + (i + 1)}
                aria-pressed={v[face] === p}
                disabled={!first && p === v.selfPortrait}
                onClick={() =>
                  set({
                    ...v,
                    [face]: p,
                    ...(first && p === v.otherPortrait
                      ? { otherPortrait: v.selfPortrait }
                      : {}),
                  })
                }
              >
                <FamilyAvatar
                  member={SHARMA_MEMBERS.rohan}
                  portrait={p}
                  size={43}
                />
              </button>
            ))}
          </div>
          {!first && (
            <label className="simple-choice">
              <input
                type="checkbox"
                checked={v.simple}
                onChange={(e) => set({ ...v, simple: e.target.checked })}
              />
              {words.simple}
            </label>
          )}
        </div>
      ) : (
        <>
          <div
            className="setup-preview"
            style={{ background: color, color: paper }}
          >
            <FamilyAvatar
              member={SHARMA_MEMBERS.rohan}
              portrait={v.selfPortrait}
              size={64}
            />
            <FamilyAvatar
              member={SHARMA_MEMBERS.dadi}
              portrait={v.otherPortrait}
              size={64}
            />
            <h3>{v.name}</h3>
            <span style={{ color: sun }}>
              {v.me} &amp; {v.other} · {theme}
            </span>
          </div>
          <div className="swatches">
            {LANGUAGE_LIST.map((l) => (
              <button
                type="button"
                aria-label={themes[l.code][0]}
                key={l.code}
                aria-pressed={v.palette === l.code}
                onClick={() => {
                  pick(true);
                  set({ ...v, palette: l.code });
                }}
              >
                <i
                  style={{
                    background: `linear-gradient(135deg,${themes[l.code][1]} 62%,${themes[l.code][2]} 62%)`,
                  }}
                />
              </button>
            ))}
          </div>
        </>
      )}
      <small>{words.notice}</small>
      <div className="setup-nav">
        <button type="button" onClick={() => (step ? go(step - 1) : onBack())}>
          {ui.common.back}
        </button>
        <button className="apna-btn-primary" disabled={!ready}>
          {step === 2 ? words.open : words.next}
        </button>
      </div>
    </form>
  );
}
