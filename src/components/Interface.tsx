"use client";
import { familyText } from "@/lib/i18n/family";
import React, { useEffect, useState } from "react";
import { Moon, Sun, WifiOff, Compass } from "lucide-react";
import type { SupportedLocale } from "@/lib/languages";
export const labels: Record<SupportedLocale, [string, string]> = {
  "en-IN": [
    "For your next call",
    "You've reached the end. Replay whenever you like.",
  ],
  "hi-IN": ["अगली बार पूछें", "संदेश पूरा हुआ। फिर से सुन सकते हैं।"],
  "bn-IN": ["পরের ফোনে জিজ্ঞেস করুন", "শোনা শেষ। চাইলে আবার শুনুন।"],
  "ta-IN": ["அடுத்த அழைப்பில் கேட்க", "முடிந்தது. மீண்டும் கேட்கலாம்."],
  "te-IN": ["తర్వాతి కాల్‌లో అడగండి", "పూర్తయింది. మళ్లీ వినవచ్చు."],
  "kn-IN": ["ಮುಂದಿನ ಕರೆಯಲ್ಲಿ ಕೇಳಿ", "ಮುಗಿದಿದೆ. ಮತ್ತೆ ಕೇಳಬಹುದು."],
  "ml-IN": ["അടുത്ത വിളിയിൽ ചോദിക്കാം", "കേട്ടു കഴിഞ്ഞു. വീണ്ടും കേൾക്കാം."],
  "mr-IN": ["पुढच्या कॉलवर विचारा", "संपले. पुन्हा ऐकू शकता."],
  "gu-IN": ["આગલા કૉલમાં પૂછો", "પૂરું થયું. ફરી સાંભળી શકો છો."],
  "pa-IN": ["ਅਗਲੀ ਕਾਲ ਉੱਤੇ ਪੁੱਛੋ", "ਸੁਣ ਲਿਆ। ਦੁਬਾਰਾ ਸੁਣ ਸਕਦੇ ਹੋ।"],
  "or-IN": ["ପରବର୍ତ୍ତୀ କଲ୍‌ରେ ପଚାରନ୍ତୁ", "ସରିଲା। ପୁଣି ଶୁଣିପାରିବେ।"],
};
export function DisplayOptions({
  intro,
  locale = "en-IN",
}: {
  locale?: SupportedLocale;
  intro?: () => void;
}) {
  const words = familyText[locale];
  const [night, set] = useState(
    () =>
      typeof document !== "undefined" &&
      document.documentElement.hasAttribute("data-night"),
  );
  function toggle() {
    document.documentElement.toggleAttribute("data-night", !night);
    try {
      localStorage.setItem("apna.night", night ? "no" : "yes");
    } catch {}
    set(!night);
  }
  return (
    <div className="display-options">
      {intro && (
        <button onClick={intro}>
          <Compass size={17} /> {words.replay}
        </button>
      )}
      <button aria-pressed={night} onClick={toggle}>
        {night ? <Sun size={17} /> : <Moon size={17} />}
        {night ? words.day : words.night}
      </button>
    </div>
  );
}
export const hello: Partial<Record<SupportedLocale, string>> = {
  "te-IN": "నమస్కారం",
  "kn-IN": "ನಮಸ್ಕಾರ",
  "ml-IN": "നമസ്കാരം",
  "mr-IN": "नमस्कार",
  "gu-IN": "નમસ્તે",
  "pa-IN": "ਸਤ ਸ੍ਰੀ ਅਕਾਲ",
  "or-IN": "ନମସ୍କାର",
};
export function Offline() {
  useEffect(() => {
    try {
      document.documentElement.toggleAttribute(
        "data-night",
        localStorage.getItem("apna.night") === "yes",
      );
    } catch {}
  }, []);
  const [offline, set] = useState(false);
  useEffect(() => {
    function check() {
      set(!navigator.onLine);
    }
    check();
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    return () => {
      window.removeEventListener("online", check);
      window.removeEventListener("offline", check);
    };
  }, []);
  return offline ? (
    <div className="no-signal" role="status">
      <WifiOff size={16} /> Offline · Voice services need internet
    </div>
  ) : null;
}
