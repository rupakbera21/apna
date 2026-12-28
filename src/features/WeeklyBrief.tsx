"use client";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { BottomSheet } from "@/components/BottomSheet";
import { Pihu } from "@/components/Pihu";
import { FamilyAvatar } from "@/components/FamilyAvatar";
import { weekly, coworkDraft } from "@/lib/weekly";
import type { ActorId, FamilyNote, SupportedLocale } from "@/lib/contracts";
import type { CallReminder } from "@/lib/assistant-contracts";
import type { Home } from "@/lib/home-setup";
import { LANGUAGE_REGISTRY } from "@/lib/languages";
import { formatIstReminderLabel } from "@/lib/assistant-time";
import styles from "./weekly.module.css";

interface Props {
  home: Home;
  viewer: ActorId;
  notes: FamilyNote[];
  reminders: CallReminder[];
  now: number;
  blocked: string | null;
  locale: SupportedLocale;
  onCall: (id: ActorId) => void;
  onReply: (note: FamilyNote) => void;
  onPlan: (id: ActorId, reminder?: string) => void;
}
const titles: Record<SupportedLocale, string> = {
  "en-IN": "Your week at home",
  "hi-IN": "इस हफ़्ते घर की ख़बर",
  "bn-IN": "এই সপ্তাহে বাড়ির খবর",
  "ta-IN": "இந்த வார வீட்டுச் செய்திகள்",
  "te-IN": "ఈ వారం ఇంటి వార్తలు",
  "mr-IN": "या आठवड्यातील घरच्या बातम्या",
  "gu-IN": "આ અઠવાડિયાના ઘરના સમાચાર",
  "kn-IN": "ಈ ವಾರದ ಮನೆಯ ಸುದ್ದಿ",
  "ml-IN": "ഈ ആഴ്ചയിലെ വീട്ടുവിശേഷങ്ങൾ",
  "or-IN": "ଏ ସପ୍ତାହର ଘର ଖବର",
  "pa-IN": "ਇਸ ਹਫ਼ਤੇ ਘਰ ਦੀ ਖ਼ਬਰ",
};
export function WeeklyBrief({
  home,
  viewer,
  notes,
  reminders,
  now,
  blocked,
  locale,
  onCall,
  onReply,
  onPlan,
}: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState("");
  const [pick, setPick] = useState("");
  const week = weekly(home, viewer, notes, reminders, now, blocked);
  const { items, plans } = week;
  const pending = items.filter((i) => i.pending);
  const due = plans.find((r) => Date.parse(r.dueAtIso) <= now);
  const title = titles[locale];
  const tr = (en: string, hi: string, bn: string, ta: string) =>
    locale === "hi-IN"
      ? hi
      : locale === "bn-IN"
        ? bn
        : locale === "ta-IN"
          ? ta
          : en;
  const name = (id: ActorId) =>
    locale === home.primaryIndicLocale
      ? home.members[id].hindiName
      : home.members[id].name;
  const date = (ms: number) =>
    new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      timeZone: "Asia/Kolkata",
    }).format(ms);
  const labels = {
    event: tr(
      "Event mentioned",
      "कार्यक्रम का ज़िक्र",
      "অনুষ্ঠানের কথা",
      "நிகழ்வு",
    ),
    check: tr(
      "Check the plan",
      "पहले पूछें",
      "আগে জেনে নাও",
      "திட்டத்தைச் சரிபார்",
    ),
    question: tr("Open question", "अधूरी बात", "বাকি কথা", "பதிலுக்காக"),
    news: tr("Update", "ख़बर", "খবর", "செய்தி"),
  };
  const planLabel = tr(
    "View reminder",
    "रिमाइंडर देखें",
    "রিমাইন্ডার দেখুন",
    "நினைவூட்டலைப் பார்",
  );
  const empty = tr(
    "You're caught up",
    "सब देख लिया",
    "সব খবর পড়া হয়েছে",
    "எல்லாம் பார்த்துவிட்டீர்கள்",
  );
  const draft = coworkDraft(week, now, LANGUAGE_REGISTRY[locale].nativeName);
  const refIndex = draft.rows.findIndex(
    (row) => row.ref === pick.trim().toUpperCase(),
  );
  const suggestion = due
    ? tr("A call is due", "कॉल का समय", "ফোন করার সময়", "அழைக்கும் நேரம்")
    : pending.length
      ? tr("Waiting for a reply", "जवाब बाकी", "উত্তর বাকি", "பதில் தேவை")
      : plans.length
        ? planLabel
        : tr("Updates", "ख़बरें", "খবর", "செய்திகள்");
  const first =
    due?.contactId ?? pending[0]?.note.authorId ?? plans[0]?.contactId;
  const close = () => {
    setOpen(false);
    setCopied("");
    setPick("");
  };
  const act = (fn: () => void) => {
    close();
    fn();
  };
  return (
    <>
      <button
        className={styles.entry}
        data-testid="weekly-brief"
        onClick={() => setOpen(true)}
      >
        <Pihu scene={home.sceneClass} size={58} prop="phone" />
        <span>
          <strong>{title}</strong>
          <small>
            {first
              ? name(first) + " · " + suggestion
              : items.length
                ? suggestion + " · " + items.length
                : empty}
          </small>
        </span>
        <ChevronRight size={20} />
      </button>
      <BottomSheet title={title} open={open} onClose={close}>
        {open && (
          <div className={styles.body} data-testid="weekly-body">
            <div className={styles.summary}>
              <b>
                {name(viewer)} · {date(week.start)} – {date(now)} IST
              </b>
              <div>
                {items.length} {tr("updates", "ख़बरें", "খবর", "செய்திகள்")} ·{" "}
                {pending.length} {tr("open", "बाकी", "বাকি", "நிலுவை")} ·{" "}
                {plans.length}{" "}
                {tr("reminders", "रिमाइंडर", "রিমাইন্ডার", "நினைவூட்டல்கள்")}
              </div>
              <p>
                Pihu ·{" "}
                {due
                  ? tr(
                      "Your call reminder is due.",
                      "कॉल का समय हो गया।",
                      "ফোন করার সময় হয়েছে।",
                      "அழைக்கும் நேரம் வந்துவிட்டது.",
                    )
                  : pending.length
                    ? tr(
                        "A short reply is a good start.",
                        "एक छोटा सा जवाब भेजें।",
                        "ছোট্ট একটা উত্তর দাও।",
                        "சிறு பதிலுடன் தொடங்கலாம்.",
                      )
                    : plans.length
                      ? planLabel
                      : empty}
              </p>
            </div>
            {plans.map((plan) => (
              <button
                key={plan.id}
                className={styles.plan}
                onClick={() => act(() => onPlan(plan.contactId, plan.id))}
              >
                {name(plan.contactId)} ·{" "}
                {formatIstReminderLabel(plan.dueAtIso, locale)} · {planLabel}
              </button>
            ))}
            {items.map((row) => {
              const { note, kind, replied, plan } = row;
              const id = note.authorId;
              const index = pending.indexOf(row);
              return (
                <article key={note.id} data-ref={draft.rows[index]?.ref}>
                  <div className={styles.person}>
                    <FamilyAvatar member={home.members[id]} size={46} />
                    <div>
                      <strong>{name(id)}</strong>
                      <small>
                        {date(Date.parse(note.createdAt))} ·{" "}
                        {replied
                          ? tr(
                              "Replied",
                              "जवाब दिया",
                              "উত্তর দেওয়া হয়েছে",
                              "பதில் அளித்தது",
                            )
                          : labels[kind]}
                      </small>
                    </div>
                    {draft.rows[index]?.ref}
                  </div>
                  <p lang={note.locale}>{note.transcript}</p>
                  <div className={styles.buttons}>
                    <button onClick={() => act(() => onCall(id))}>
                      {tr(
                        "Call preview",
                        "कॉल देखें",
                        "কল প্রিভিউ",
                        "அழைப்பு முன்னோட்டம்",
                      )}
                    </button>
                    <button onClick={() => act(() => onReply(note))}>
                      {tr("Reply", "जवाब दें", "উত্তর দিন", "பதில்")}
                    </button>
                    <button onClick={() => act(() => onPlan(id, plan?.id))}>
                      {plan
                        ? planLabel
                        : tr(
                            "Remind me",
                            "याद दिलाएँ",
                            "মনে করিয়ে দিন",
                            "நினைவூட்டு",
                          )}
                    </button>
                  </div>
                </article>
              );
            })}
            {draft.rows.length > 0 && (
              <details>
                <summary>
                  Sarvam Cowork ·{" "}
                  {tr(
                    "Plan my week",
                    "हफ़्ते की योजना",
                    "সপ্তাহের পরিকল্পনা",
                    "வாரத் திட்டம்",
                  )}
                </summary>
                <p>
                  Optional · Review the anonymous task below. Copy and paste it
                  into Indus Cowork after signing in. Only the first 12 open
                  items are included. No names, recordings or message text.
                </p>
                <textarea
                  aria-label="Cowork task"
                  readOnly
                  value={draft.text}
                  rows={6}
                  onFocus={(e) => e.currentTarget.select()}
                />
                <div className={styles.buttons}>
                  <button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(draft.text);
                        setCopied("Copied");
                      } catch {
                        setCopied("Select the text above to copy manually.");
                      }
                    }}
                  >
                    Copy task
                  </button>
                  <a
                    href="https://indus.sarvam.ai/cowork"
                    rel="noreferrer"
                    target="_blank"
                  >
                    Open Cowork ↗
                  </a>
                </div>
                <small role="status">{copied}</small>
                <label>
                  Enter the suggested reference to review here
                  <input
                    value={pick}
                    placeholder="N1"
                    maxLength={4}
                    onChange={(e) => setPick(e.target.value)}
                  />
                </label>
                {pick &&
                  (refIndex < 0 ? (
                    <small>Choose a reference from this list.</small>
                  ) : (
                    <button
                      className={styles.plan}
                      onClick={(e) =>
                        e.currentTarget
                          .closest('[data-testid="weekly-body"]')
                          ?.querySelector(
                            '[data-ref="N' + (refIndex + 1) + '"] button',
                          )
                          ?.scrollIntoView({ block: "center" })
                      }
                    >
                      Review N{refIndex + 1} ·{" "}
                      {name(pending[refIndex].note.authorId)}
                    </button>
                  ))}
              </details>
            )}
          </div>
        )}
      </BottomSheet>
    </>
  );
}
