import { pihuDay } from "./pihu";
import type { SupportedLocale } from "./contracts";

export type Choice = "listen" | "busy" | "call" | "plan" | "guide";
type Scores = [number, number, number];
const slot = (now: number) => Math.floor(new Date(now).getHours() / 6);
const valid = (s: unknown): s is Scores =>
  Array.isArray(s) &&
  s.length === 3 &&
  s.every((n) => typeof n === "number" && n >= 0 && n <= 10);
export type Preference = {
  quiet: string;
  last: number;
  day: string;
  count: number;
  sound: boolean;
  learn: boolean;
  scores: Scores;
  periods: Scores[];
  ignored: boolean;
};
export const emptyPref = (): Preference => ({
  quiet: "",
  last: 0,
  day: "",
  count: 0,
  sound: false,
  learn: false,
  scores: [0, 0, 0],
  periods: [],
  ignored: false,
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
    if (p.learn && valid(item.scores)) p.scores = item.scores;
    if (
      p.learn &&
      Array.isArray(item.periods) &&
      item.periods.length === 4 &&
      item.periods.every(valid)
    )
      p.periods = item.periods;
    p.ignored = p.learn && item.ignored === true;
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
    now - p.last >= (p.learn && p.ignored ? 4 : 1) * 3_600_000
  );
}
export function markKnock(p: Preference, now: number): Preference {
  const day = pihuDay(new Date(now));
  return {
    ...p,
    day,
    ignored: p.learn,
    count: p.day === day ? p.count + 1 : 1,
    last: now,
  };
}
export function learnChoice(
  p: Preference,
  choice: Choice,
  now = Date.now(),
): Preference {
  const index = ["listen", "busy", "call"].indexOf(
    choice === "plan" ? "call" : choice,
  );
  if (!p.learn || index < 0) return p;
  const increment = (current: Scores): Scores => {
    const next: Scores = [0, 0, 0];
    for (let i = 0; i < 3; i++)
      next[i] = Math.min(10, current[i] * 0.75 + (index === i ? 1 : 0));
    return next;
  };
  const periods = Array.from(
    { length: 4 },
    (_, i): Scores => p.periods[i] ?? [0, 0, 0],
  );
  periods[slot(now)] = increment(periods[slot(now)]);
  return { ...p, scores: increment(p.scores), periods, ignored: false };
}
export function suggest(
  p: Preference,
  fresh: boolean,
  due: boolean,
  sender: boolean,
  now = Date.now(),
): Choice {
  if (due) return "plan";
  if (!sender) return "guide";
  const local = p.periods[slot(now)];
  const scores = local && Math.max(...local) > 1.5 ? local : p.scores;
  if (p.learn && Math.max(...scores) > 1.5) {
    const [listen, busy, call] = scores;
    if (busy > Math.max(listen, call)) return "busy";
    if (listen > Math.max(busy, call)) return "listen";
    if (call > Math.max(busy, listen)) return "call";
  }
  return fresh ? "listen" : "call";
}

export function knockDelay(p: Preference, due: boolean, now = Date.now()) {
  if (due) return 18000;
  if (!p.learn) return 45000;
  const local = p.periods[slot(now)] ?? [0, 0, 0];
  if (local[1] > 1.5 && local[1] > Math.max(local[0], local[2])) return 180000;
  return Math.max(...local) > 1.5 ? 30000 : 60000;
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

export function learningHint(locale: SupportedLocale) {
  return {
    "en-IN": "Pihu remembers which you choose most at different times of day on this device — listen, draft a busy reply or call. She suggests it first for this profile. This setting saves no messages or audio. Turn it off to forget.",
    "hi-IN": "पिहू इसी डिवाइस पर समय के हिसाब से आपकी पसंद याद रखती है — सुनना, व्यस्त होने का जवाब लिखना या कॉल। वही सुझाव पहले दिखेगा। संदेश या आवाज़ सेव नहीं होते। बंद करने पर पसंद मिट जाएगी।",
    "bn-IN": "দিনের কোন সময় শুনতে, ব্যস্ততার উত্তর লিখতে বা ফোন করতে পছন্দ করেন, পিহু এই ডিভাইসে তা মনে রেখে আগে দেখাবে। বার্তা বা অডিও রাখবে না। বন্ধ করলে পছন্দ মুছে যাবে।",
    "ta-IN": "கேட்பது, வேலையில் இருப்பதாகப் பதில் எழுதுவது, அழைப்பது ஆகியவற்றில் நேரத்துக்கு ஏற்ப உங்கள் விருப்பத்தை இந்தச் சாதனத்தில் பிஹு நினைவில் வைத்து முதலில் காட்டும். செய்தி, ஒலி சேமிக்கப்படாது. அணைத்தால் விருப்பம் அழியும்.",
    "te-IN": "వినడం, బిజీగా ఉన్నట్లు జవాబు రాయడం లేదా కాల్ చేయడం ఏ సమయంలో ఇష్టమో ఈ పరికరంలో పిహు గుర్తుంచుకుని ముందుగా సూచిస్తుంది. సందేశాలు, ఆడియో దాచదు. ఆపితే ఎంపికలు తొలగుతాయి.",
    "kn-IN": "ಕೇಳುವುದು, ಕಾರ್ಯನಿರತರೆಂದು ಉತ್ತರ ಬರೆಯುವುದು ಅಥವಾ ಕರೆ ಮಾಡುವುದು ಯಾವ ಸಮಯದಲ್ಲಿ ಇಷ್ಟವೋ ಪಿಹು ಈ ಸಾಧನದಲ್ಲಿ ನೆನಪಿಟ್ಟು ಮೊದಲು ಸೂಚಿಸುತ್ತದೆ. ಸಂದೇಶ ಅಥವಾ ಧ್ವನಿ ಉಳಿಸುವುದಿಲ್ಲ. ಆಫ್ ಮಾಡಿದರೆ ಆಯ್ಕೆ ಅಳಿಯುತ್ತದೆ.",
    "ml-IN": "കേൾക്കുക, തിരക്കാണെന്ന് മറുപടി എഴുതുക, വിളിക്കുക എന്നിവയിൽ ഓരോ നേരത്തെയും ഇഷ്ടം ഈ ഉപകരണത്തിൽ പിഹു ഓർത്ത് ആദ്യം നിർദേശിക്കും. സന്ദേശമോ ശബ്ദമോ സൂക്ഷിക്കില്ല. ഓഫാക്കിയാൽ ഇഷ്ടം മായും.",
    "mr-IN": "ऐकणे, व्यस्त असल्याचे उत्तर लिहिणे किंवा फोन करणे यापैकी वेळेनुसार तुमची आवड पिहू या डिव्हाइसवर लक्षात ठेवून आधी सुचवेल. संदेश किंवा आवाज साठवणार नाही. बंद केल्यावर आवड पुसली जाईल.",
    "gu-IN": "સાંભળવું, વ્યસ્ત હોવાનો જવાબ લખવો કે ફોન કરવો એમાં સમય પ્રમાણે તમારી પસંદ પીહુ આ ઉપકરણ પર યાદ રાખીને પહેલાં સૂચવશે. સંદેશ કે અવાજ સાચવશે નહીં. બંધ કરતાં પસંદ ભૂલી જશે.",
    "pa-IN": "ਸੁਣਨਾ, ਰੁੱਝੇ ਹੋਣ ਦਾ ਜਵਾਬ ਲਿਖਣਾ ਜਾਂ ਫ਼ੋਨ ਕਰਨਾ — ਪੀਹੂ ਸਮੇਂ ਮੁਤਾਬਕ ਤੁਹਾਡੀ ਪਸੰਦ ਇਸ ਡਿਵਾਈਸ ਉੱਤੇ ਯਾਦ ਰੱਖ ਕੇ ਪਹਿਲਾਂ ਸੁਝਾਏਗੀ। ਸੁਨੇਹੇ ਜਾਂ ਆਵਾਜ਼ ਨਹੀਂ ਰੱਖੇਗੀ। ਬੰਦ ਕਰਨ ਨਾਲ ਪਸੰਦ ਮਿਟ ਜਾਵੇਗੀ।",
    "or-IN": "ଶୁଣିବା, ବ୍ୟସ୍ତ ଥିବାର ଉତ୍ତର ଲେଖିବା ବା ଫୋନ୍ କରିବା ମଧ୍ୟରୁ ସମୟ ଅନୁସାରେ ଆପଣଙ୍କ ପସନ୍ଦ ପିହୁ ଏହି ଡିଭାଇସରେ ମନେ ରଖି ପ୍ରଥମେ ଦେଖାଇବ। ବାର୍ତ୍ତା ବା ସ୍ୱର ରଖିବ ନାହିଁ। ବନ୍ଦ କଲେ ପସନ୍ଦ ଲିଭିଯିବ।",
  }[locale];
}
