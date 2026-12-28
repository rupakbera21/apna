"use client";
import {toolLabels} from "@/lib/i18n/tools";
import { useEffect, useRef, useState } from "react";
import { Languages, ChevronRight } from "lucide-react";
import { BottomSheet } from "@/components/BottomSheet";
import {
  ALL_LOCALES,
  LANGUAGE_REGISTRY,
  type SupportedLocale,
} from "@/lib/languages";
import { clipTypes, MAX_CLIP, clipKind } from "@/lib/studio";
import styles from "./studio.module.css";

const endpoint = "/api/yaadein/dub";
const headers = { "x-apna-studio": "1" };
function Player({ src, video }: { src: string; video: boolean }) {
  const props = {
    src,
    controls: true,
    preload: "metadata",
    onPlay: (e: React.SyntheticEvent<HTMLMediaElement>) => {
      document
        .querySelectorAll<HTMLMediaElement>(
          "[data-studio] audio,[data-studio] video",
        )
        .forEach((el) => {
          if (el !== e.currentTarget) el.pause();
        });
    },
  };
  return video ? <video playsInline {...props} /> : <audio {...props} />;
}
function Editor({ locale }: { locale: SupportedLocale }) {
  const labels = toolLabels(locale);
  const hi = locale === "hi-IN";
  const t = (en: string, hindi: string) => {
    if (locale === "bn-IN") {
      if (en.startsWith("Everyone featured")) return "ক্লিপে থাকা সবাই এটি Sarvam-এ আপলোড ও অনুবাদ করতে সম্মতি দিয়েছেন।";
      if (en.startsWith("Every speaker")) return "প্রত্যেক বক্তা এই ডাবের জন্য নিজের কণ্ঠ এআই দিয়ে ক্লোন করতে স্পষ্ট সম্মতি দিয়েছেন।";
      if (en.startsWith("Preserve voices")) return "মূল কণ্ঠ রাখুন · এআই ক্লোনিং";
      if (en.startsWith("Choose a different")) return "অন্য ভাষা বাছুন।";
    }
    return hi ? hindi : en;
  };
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [file, setFile] = useState<File>();
  const [original, setOriginal] = useState("");
  const [dub, setDub] = useState("");
  const [source, setSource] = useState<SupportedLocale>(locale);
  const [target, setTarget] = useState<SupportedLocale>(hi ? "en-IN" : "hi-IN");
  const [permission, permit] = useState(false),
    [clone, setClone] = useState(false),
    [consent, agree] = useState(false);
  const [ticket, setTicket] = useState("");
  const [phase, setPhase] = useState<
    "edit" | "sending" | "working" | "paused" | "failed" | "ready"
  >("edit");
  const [error, setError] = useState(false);
  const owner = useRef<AbortController | null>(null);
  const urls = useRef<string[]>([]);
  const revision = useRef(0);
  useEffect(() => {
    const controller = new AbortController();
    owner.current = controller;
    fetch(endpoint, { signal: controller.signal, cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setEnabled(d.enabled === true))
      .catch(() => setEnabled(false));
    const owned = urls.current;
    return () => {
      controller.abort();
      owned.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);
  useEffect(() => {
    if (phase !== "working") return;
    let live = true,
      checks = 0;
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      try {
        const r = await fetch(endpoint + "?ticket=" + ticket, {
          method: "POST",
          headers,
          signal: owner.current?.signal,
        });
        const data = await r.json();
        if (!live) return;
        if (data.state === "ready" && data.url) {
          setDub(data.url);
          setPhase("ready");
        } else if (data.state === "working" && ++checks < 40)
          timer = setTimeout(check, 15000);
        else
          setPhase(
            data.state === "failed" || data.state === "expired"
              ? "failed"
              : "paused",
          );
      } catch {
        if (live) setPhase("paused");
      }
    }
    timer = setTimeout(check, 1500);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [phase, ticket]);
  const video = file?.type === "video/mp4";
  const allowed =
    !!file && permission && (!clone || consent) && source !== target;
  async function choose(input: HTMLInputElement, result = false) {
    const next = input.files?.[0];
    input.value = "";
    if (!next) return;
    const id = ++revision.current;
    setError(false);
    if (!result) {
      permit(false);
      agree(false);
      setFile(undefined);
      setOriginal("");
      setDub("");
    }
    const bytes = await next
      .slice(0, 64)
      .arrayBuffer()
      .catch(() => null);
    if (id !== revision.current || owner.current?.signal.aborted) return;
    const kind = bytes && clipKind(next.type, new Uint8Array(bytes));
    if (
      !kind ||
      (!result && next.size > MAX_CLIP) ||
      (result && video !== (kind === "video"))
    ) {
      setError(true);
      return;
    }
    const url = URL.createObjectURL(next);
    urls.current.push(url);
    if (result) {
      setDub(url);
      setPhase("ready");
    } else {
      setFile(next);
      setOriginal(url);
    }
  }
  const pending = useRef(false);
  async function submit() {
    if (!enabled || !allowed || !file || pending.current) return;
    pending.current = true;
    const body = new FormData();
    body.append("file", file, "memory");
    body.append("source", source);
    body.append("target", target);
    body.append("voice", clone ? "original" : "preset");
    body.append("permission", "yes");
    if (clone && consent) body.append("clonePermission", "yes");
    setPhase("sending");
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body,
        signal: owner.current?.signal,
      });
      const data = await res.json();
      if (!res.ok || !data.ticket) throw Error();
      setTicket(data.ticket);
      setPhase("working");
    } catch {
      setPhase("failed");
    }
  }
  const languages = ALL_LOCALES.map((l) => (
    <option key={l} value={l}>
      {LANGUAGE_REGISTRY[l].nativeName}
    </option>
  ));
  return (
    <div className={styles.editor} data-studio>
      <p>
        {t(
          "Hear a family clip in another language. Nothing is shared with family.",
          "परिवार की आवाज़ दूसरी भाषा में सुनें। परिवार को कुछ नहीं भेजा जाएगा।",
        )}
      </p>
      {phase === "edit" && (
        <label>
          1 · {labels.clip}
          <input
            type="file"
            accept={clipTypes.join(",")}
            onChange={(e) => void choose(e.currentTarget)}
          />
          MP4 · WAV · MP3 · 4 MB
        </label>
      )}
      {error && (
        <p role="alert">
          {t(
            "Check the format and size. Match audio with audio or video with video.",
            "फ़ाइल का आकार और प्रकार जाँचें। ऑडियो के लिए ऑडियो और वीडियो के लिए वीडियो चुनें।",
          )}
        </p>
      )}
      {original && (
        <>
          <strong>
            {t("Original", "मूल क्लिप")} ·{" "}
            {LANGUAGE_REGISTRY[source].nativeName}
          </strong>
          <Player src={original} video={video} />
        </>
      )}
      {phase === "edit" && (
        <>
          <div className={styles.pair}>
            <label>
              {labels.from}
              <select
                value={source}
                onChange={(e) => {
                  setSource(e.target.value as SupportedLocale);
                  permit(false);
                  agree(false);
                }}
              >
                {languages}
              </select>
            </label>
            <label>
              {labels.to}
              <select
                value={target}
                onChange={(e) => {
                  setTarget(e.target.value as SupportedLocale);
                  permit(false);
                  agree(false);
                }}
              >
                {languages}
              </select>
            </label>
          </div>
          {source === target && (
            <p role="alert">
              {t("Choose a different language.", "दूसरी भाषा चुनें।")}
            </p>
          )}
          <label>
            2 · {labels.voice}
            <select
              value={clone ? "original" : "preset"}
              onChange={(e) => {
                setClone(e.target.value === "original");
                agree(false);
                permit(false);
              }}
            >
              <option value="preset">
                {t("Preset · Ishita", "तैयार आवाज़ · इशिता")}
              </option>
              <option value="original">
                {t("Preserve voices · AI cloning", "मूल आवाज़ · एआई क्लोनिंग")}
              </option>
            </select>
          </label>
          <label className={styles.check}>
            <input
              type="checkbox"
              disabled={!file}
              checked={permission}
              onChange={(e) => permit(e.target.checked)}
            />
            {t(
              "Everyone featured has agreed to upload this clip to Sarvam and translate it.",
              "सभी ने यह क्लिप Sarvam पर अपलोड और अनुवाद करने की अनुमति दी है।",
            )}
          </label>
          {clone && (
            <label className={styles.check}>
              <input
                type="checkbox"
                disabled={!file}
                checked={consent}
                onChange={(e) => agree(e.target.checked)}
              />
              {t(
                "Every speaker explicitly agrees to AI cloning of their voice for this dub.",
                "हर वक्ता ने इस डब के लिए अपनी आवाज़ की एआई क्लोनिंग की स्पष्ट अनुमति दी है।",
              )}
            </label>
          )}
          {enabled === true ? (
            <button
              className="apna-btn-primary"
              disabled={!allowed}
              onClick={submit}
            >
              {labels.submit}
            </button>
          ) : (
            enabled === false && (
              <>
                <p>
                  {t(
                    "Manual mode. APNA won’t upload anything. In Sarvam Content Studio, upload your clip, set the language and voice above, then export. Cloning defaults on there. Turn it off for a preset. Credits may apply.",
                    "मैनुअल मोड में APNA अपलोड नहीं करेगा। Sarvam Content Studio में क्लिप, भाषा और आवाज़ चुनें, फिर एक्सपोर्ट करें। तैयार आवाज़ के लिए क्लोनिंग बंद करें। क्रेडिट लग सकते हैं।",
                  )}
                </p>
                {allowed && (
                  <>
                    <a
                      className="apna-btn-primary"
                      href="https://indus.sarvam.ai/creator-studio"
                      target="_blank"
                      rel="noreferrer"
                    >
                      {labels.launch("Content Studio")}
                    </a>
                    <label>
                      3 · {labels.attach}
                      <input
                        type="file"
                        accept={clipTypes.join(",")}
                        onChange={(e) => void choose(e.currentTarget, true)}
                      />
                    </label>
                  </>
                )}
              </>
            )
          )}
        </>
      )}
      <div role="status">
        {phase === "sending" && t("Uploading to Sarvam…", "अपलोड हो रहा है…")}
        {phase === "working" && t("Preparing your dub…", "डब तैयार हो रहा है…")}
        {phase === "paused" && (
          <button
            className="apna-btn-primary"
            onClick={() => setPhase("working")}
          >
            {t("Check progress again", "फिर से जाँचें")}
          </button>
        )}
        {phase === "failed" &&
          t(
            "Couldn’t retrieve the dub. Check Studio before starting another paid job.",
            "डब नहीं मिला। दोबारा शुरू करने से पहले Studio में जाँचें।",
          )}
      </div>
      {ticket || phase === "sending" ? (
        <small>
          {t(
            "Closing stops tracking. It won’t cancel a paid job.",
            "बंद करने से सिर्फ़ ट्रैकिंग रुकेगी। डब का काम रद्द नहीं होगा।",
          )}
        </small>
      ) : null}
      {dub && (
        <>
          <strong>
            {t("AI dub", "एआई डब")} · {LANGUAGE_REGISTRY[target].nativeName}
          </strong>
          <Player src={dub} video={video} />
          <p>
            {t(
              "Compare names, meaning and tone before sharing. This preview clears when you close it.",
              "साझा करने से पहले नाम, अर्थ और लहजा जाँचें। बंद करने पर प्रीव्यू हट जाएगा।",
            )}
          </p>
          {ticket && (
            <a href={dub} target="_blank" rel="noreferrer">
              {t("Open export to save", "सेव करने के लिए खोलें")}
            </a>
          )}
        </>
      )}
    </div>
  );
}
export function MemoryStudio({ locale }: { locale: SupportedLocale }) {
  const [open, setOpen] = useState(false);
  const title =
    toolLabels(locale).dub;
  return (
    <>
      <button className={styles.entry} onClick={() => setOpen(true)}>
        <Languages />
        <span>
          {title}
          <small>Sarvam Content Studio · Audio & video</small>
        </span>
        <ChevronRight />
      </button>
      <BottomSheet open={open} title={title} onClose={() => setOpen(false)}>
        {open && <Editor locale={locale} />}
      </BottomSheet>
    </>
  );
}
