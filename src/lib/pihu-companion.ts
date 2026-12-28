import { pihuDay } from "./pihu";
import type { SupportedLocale } from "./contracts";

export type Choice = "listen" | "busy" | "call" | "plan" | "guide";
export type Preference = {
  quiet: string;
  last: number;
  day: string;
  count: number;
  sound: boolean;
  learn: boolean;
  scores: [number, number, number];
};
export const emptyPref = (): Preference => ({
  quiet: "",
  last: 0,
  day: "",
  count: 0,
  sound: false,
  learn: false,
  scores: [0, 0, 0],
});
export const prefKey = (scope: string) => scope + ":perch";
export function readPref(scope: string): Preference {
  const p = emptyPref();
  try {
    const item = JSON.parse(localStorage.getItem(prefKey(scope)) || "{}");
    const day = pihuDay(new Date());
    if (item.quiet === day || localStorage.getItem(scope) === "quiet:" + day)
      p.quiet = day;
    if (item.day === day && Number.isInteger(item.count)) {
      p.day = day;
      p.count = Math.max(0, Math.min(2, item.count));
    }
    if (Number.isFinite(item.last) && item.last <= Date.now())
      p.last = item.last;
    p.learn = item.learn === true;
    p.sound = item.sound === true;
    if (
      p.learn &&
      Array.isArray(item.scores) &&
      item.scores.length === 3 &&
      item.scores.every(
        (n: unknown) => typeof n === "number" && n >= 0 && n <= 10,
      )
    )
      p.scores = item.scores;
  } catch {
    /* In-memory preferences still work. */
  }
  return p;
}
export function mayKnock(p: Preference, now: number) {
  const day = pihuDay(new Date(now));
  return (
    p.quiet !== day &&
    (p.day !== day || p.count < 2) &&
    now - p.last >= 3_600_000
  );
}
export function markKnock(p: Preference, now: number): Preference {
  const day = pihuDay(new Date(now));
  return { ...p, day, count: p.day === day ? p.count + 1 : 1, last: now };
}
export function learnChoice(p: Preference, choice: Choice): Preference {
  const index = ["listen", "busy", "call"].indexOf(
    choice === "plan" ? "call" : choice,
  );
  if (!p.learn || index < 0) return p;
  const scores: Preference["scores"] = [0, 0, 0];
  for (let i = 0; i < 3; i++)
    scores[i] = Math.min(10, p.scores[i] * 0.75 + (index === i ? 1 : 0));
  return { ...p, scores };
}
export function suggest(
  p: Preference,
  fresh: boolean,
  due: boolean,
  sender: boolean,
): Choice {
  if (due) return "plan";
  if (!sender) return "guide";
  if (fresh) return "listen";
  const [listen, busy, call] = p.scores;
  if (p.learn && Math.max(busy, listen) > Math.max(call, 1.5))
    return busy > listen ? "busy" : "listen";
  return "call";
}
type Labels = [
  float: string,
  wake: string,
  sound: string,
  learn: string,
  clear: string,
  close: string,
  quiet: string,
  fly: string,
];
const copy: Record<SupportedLocale, Labels> = {
  "en-IN": [
    "Float here",
    "Wake Pihu",
    "Speak when caught",
    "Remember my favourite actions on this device",
    "Forget choices",
    "Close",
    "Resting until tomorrow",
    "Fly on desktop",
  ],
  "hi-IN": [
    "यहाँ उड़ें",
    "पीहू को जगाएँ",
    "पकड़ने पर बोलें",
    "इस डिवाइस पर मेरी पसंद याद रखें",
    "पसंद भूलें",
    "बंद करें",
    "कल तक आराम",
    "डेस्कटॉप पर उड़ें",
  ],
  "bn-IN": [
    "এখানে উড়ো",
    "পিহুকে জাগাও",
    "ধরলে কথা বলো",
    "এই ডিভাইসে আমার পছন্দ মনে রাখো",
    "পছন্দ মুছুন",
    "বন্ধ করুন",
    "কাল পর্যন্ত বিশ্রাম",
    "ডেস্কটপে ওড়ো",
  ],
  "ta-IN": [
    "இங்கே பறக்கவும்",
    "பிஹுவை எழுப்பு",
    "பிடிக்கும்போது பேசு",
    "இந்தச் சாதனத்தில் விருப்பங்களை நினைவில் வை",
    "விருப்பங்களை மற",
    "மூடு",
    "நாளை வரை ஓய்வு",
    "டெஸ்க்டாப்பில் பறக்கவும்",
  ],
  "te-IN": [
    "ఇక్కడ ఎగురు",
    "పిహును లేపండి",
    "పట్టుకుంటే మాట్లాడు",
    "ఈ పరికరంలో నా ఇష్టాలు గుర్తుంచుకో",
    "ఇష్టాలను మర్చిపో",
    "మూసివేయి",
    "రేపటి వరకు విశ్రాంతి",
    "డెస్క్‌టాప్‌పై ఎగురు",
  ],
  "kn-IN": [
    "ಇಲ್ಲಿ ಹಾರು",
    "ಪಿಹುವನ್ನು ಎಬ್ಬಿಸಿ",
    "ಹಿಡಿದಾಗ ಮಾತನಾಡು",
    "ಈ ಸಾಧನದಲ್ಲಿ ನನ್ನ ಆಯ್ಕೆಗಳನ್ನು ನೆನಪಿಡು",
    "ಆಯ್ಕೆ ಮರೆತುಬಿಡು",
    "ಮುಚ್ಚಿ",
    "ನಾಳೆಯವರೆಗೆ ವಿಶ್ರಾಂತಿ",
    "ಡೆಸ್ಕ್‌ಟಾಪ್‌ನಲ್ಲಿ ಹಾರು",
  ],
  "ml-IN": [
    "ഇവിടെ പറക്കൂ",
    "പിഹുവിനെ ഉണർത്തൂ",
    "പിടിച്ചാൽ സംസാരിക്കൂ",
    "ഈ ഉപകരണത്തിൽ ഇഷ്ടങ്ങൾ ഓർക്കൂ",
    "ഇഷ്ടങ്ങൾ മറക്കൂ",
    "അടയ്ക്കൂ",
    "നാളെ വരെ വിശ്രമം",
    "ഡെസ്ക്ടോപ്പിൽ പറക്കൂ",
  ],
  "mr-IN": [
    "इथे उड",
    "पिहूला उठवा",
    "पकडल्यावर बोल",
    "या डिव्हाइसवर आवडी लक्षात ठेवा",
    "आवडी विसरा",
    "बंद करा",
    "उद्यापर्यंत विश्रांती",
    "डेस्कटॉपवर उड",
  ],
  "gu-IN": [
    "અહીં ઊડો",
    "પિહુને જગાડો",
    "પકડો ત્યારે બોલો",
    "આ ઉપકરણ પર મારી પસંદ યાદ રાખો",
    "પસંદ ભૂલી જાઓ",
    "બંધ કરો",
    "કાલ સુધી આરામ",
    "ડેસ્કટોપ પર ઊડો",
  ],
  "pa-IN": [
    "ਇੱਥੇ ਉੱਡੋ",
    "ਪੀਹੂ ਨੂੰ ਜਗਾਓ",
    "ਫੜਨ ਤੇ ਬੋਲੋ",
    "ਇਸ ਡਿਵਾਈਸ ਉੱਤੇ ਮੇਰੀ ਪਸੰਦ ਯਾਦ ਰੱਖੋ",
    "ਪਸੰਦ ਭੁੱਲੋ",
    "ਬੰਦ ਕਰੋ",
    "ਕੱਲ੍ਹ ਤੱਕ ਆਰਾਮ",
    "ਡੈਸਕਟਾਪ ਉੱਤੇ ਉੱਡੋ",
  ],
  "or-IN": [
    "ଏଠି ଉଡ଼",
    "ପିହୁକୁ ଜଗାନ୍ତୁ",
    "ଧରିଲେ କୁହ",
    "ଏହି ଡିଭାଇସରେ ମୋ ପସନ୍ଦ ମନେ ରଖ",
    "ପସନ୍ଦ ଭୁଲିଯାଅ",
    "ବନ୍ଦ କରନ୍ତୁ",
    "କାଲି ପର୍ଯ୍ୟନ୍ତ ବିଶ୍ରାମ",
    "ଡେସ୍କଟପରେ ଉଡ଼",
  ],
};
export const perchText = (l: SupportedLocale) => copy[l];
