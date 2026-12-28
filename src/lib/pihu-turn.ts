import type { SupportedLocale } from "./languages";

// Only labels cross the model boundary. A turn never carries a member ID or message.
export const intents = [
  "news",
  "listen",
  "call",
  "busy",
  "reply",
  "memories",
  "family",
  "plan",
  "yes",
  "cancel",
  "help",
] as const;
export type Intent = (typeof intents)[number];
export type Suggestion = Exclude<Intent, "news" | "yes" | "cancel" | "help">;
type Copy = [
  ask: string,
  record: string,
  privacy: string,
  preview: string,
  clarify: string,
  news: string,
  listen: string,
  call: string,
  busy: string,
  reply: string,
  memories: string,
  family: string,
  plan: string,
  yes: string,
  cancel: string,
];
const turns: Record<SupportedLocale, Copy> = {
  "en-IN": [
    "Ask Pihu",
    "Speak",
    "Sarvam processes a short recording (12s max).",
    "Preview",
    "Which option would you like?",
    "Who wrote to me?|who sent it|what's new|who sent a message",
    "listen|play it|read it aloud",
    "call them|call her|call him|call",
    "I'm busy|later|busy",
    "reply|reply to them",
    "memories|open memories",
    "family|show family",
    "plan a call",
    "yes|sure",
    "no|cancel|stop",
  ],
  "hi-IN": [
    "पीहू से पूछें",
    "बोलें",
    "Sarvam आवाज़ प्रोसेस करेगा (12 सेकंड तक)।",
    "पूर्वावलोकन",
    "आप क्या करना चाहेंगे?",
    "किसका संदेश है?|किसने भेजा|क्या खबर है|किसका मैसेज है",
    "सुनाओ|संदेश सुनाओ|पढ़कर सुनाओ",
    "उन्हें कॉल करो|फोन करो|कॉल करो|उनको कॉल करो",
    "अभी व्यस्त हूँ|बाद में|अभी समय नहीं है",
    "जवाब दो|जवाब लिखो",
    "यादें खोलो|मेरी यादें खोलो",
    "परिवार दिखाओ",
    "कॉल की योजना",
    "हाँ|हां|जी हाँ",
    "नहीं|रुको|बस",
  ],
  "bn-IN": [
    "পিহুকে জিজ্ঞেস করুন",
    "বলুন",
    "Sarvam অডিও প্রক্রিয়া করবে (সর্বোচ্চ ১২ সেকেন্ড)।",
    "প্রিভিউ",
    "কী করতে চান?",
    "কে বার্তা পাঠিয়েছে?|কার খবর|কে পাঠিয়েছে",
    "শোনাও|বার্তা শোনাও",
    "তাকে ফোন করো|ফোন করো|কল করো",
    "এখন ব্যস্ত|পরে",
    "উত্তর দাও|জবাব দাও",
    "স্মৃতি খোলো|স্মৃতি দেখাও",
    "পরিবার দেখাও",
    "ফোনের সময় ঠিক করি",
    "হ্যাঁ",
    "না|থামো",
  ],
  "ta-IN": [
    "பிஹுவிடம் கேளுங்கள்",
    "பேசுங்கள்",
    "Sarvam குரலைச் செயலாக்கும் (அதிகபட்சம் 12 விநாடிகள்).",
    "முன்னோட்டம்",
    "என்ன செய்ய விரும்புகிறீர்கள்?",
    "யார் செய்தி அனுப்பியது?|யார் அனுப்பினார்கள்",
    "கேட்போம்|படித்துக் காட்டு",
    "அவரை அழை|அழைக்கவும்",
    "இப்போது வேலை|பிறகு",
    "பதில் கொடு",
    "நினைவுகளைத் திற",
    "குடும்பத்தைக் காட்டு",
    "அழைப்பைத் திட்டமிடு",
    "ஆம்|சரி",
    "இல்லை|நிறுத்து",
  ],
  "te-IN": [
    "పిహును అడగండి",
    "మాట్లాడండి",
    "Sarvam మీ ఆడియోను ప్రాసెస్ చేస్తుంది (గరిష్ఠంగా 12 సెకన్లు).",
    "ప్రివ్యూ",
    "ఏం చేయాలనుకుంటున్నారు?",
    "ఎవరు సందేశం పంపారు?|ఎవరు పంపారు",
    "వినిపించు",
    "వాళ్లకు ఫోన్ చేయి|ఫోన్ చేయి",
    "ఇప్పుడు పనిలో ఉన్నాను|తర్వాత",
    "జవాబు ఇవ్వు",
    "జ్ఞాపకాలు తెరువు",
    "కుటుంబాన్ని చూపించు",
    "కాల్ ప్లాన్ చేయి",
    "అవును",
    "వద్దు|ఆపు",
  ],
  "kn-IN": [
    "ಪಿಹುವನ್ನು ಕೇಳಿ",
    "ಮಾತನಾಡಿ",
    "Sarvam ಧ್ವನಿ ಸಂಸ್ಕರಿಸುತ್ತದೆ (ಗರಿಷ್ಠ 12 ಸೆಕೆಂಡುಗಳು).",
    "ಮುನ್ನೋಟ",
    "ಏನು ಮಾಡಲು ಬಯಸುತ್ತೀರಿ?",
    "ಯಾರು ಸಂದೇಶ ಕಳುಹಿಸಿದರು?|ಯಾರು ಕಳುಹಿಸಿದರು",
    "ಕೇಳಿಸು",
    "ಅವರಿಗೆ ಕರೆ ಮಾಡು|ಕರೆ ಮಾಡು",
    "ಈಗ ಕೆಲಸದಲ್ಲಿದ್ದೇನೆ|ನಂತರ",
    "ಉತ್ತರ ಕೊಡು",
    "ನೆನಪುಗಳನ್ನು ತೆರೆ",
    "ಕುಟುಂಬವನ್ನು ತೋರಿಸು",
    "ಕರೆ ಯೋಜಿಸು",
    "ಹೌದು",
    "ಬೇಡ|ನಿಲ್ಲಿಸು",
  ],
  "ml-IN": [
    "പിഹുവിനോട് ചോദിക്കൂ",
    "സംസാരിക്കൂ",
    "Sarvam ശബ്ദം പ്രോസസ് ചെയ്യും (പരമാവധി 12 സെക്കൻഡ്).",
    "പ്രിവ്യൂ",
    "എന്താണ് ചെയ്യേണ്ടത്?",
    "ആരാണ് സന്ദേശം അയച്ചത്?|ആരാണ് അയച്ചത്",
    "കേൾപ്പിക്കൂ",
    "അവരെ വിളിക്കൂ|വിളിക്കൂ",
    "ഇപ്പോൾ തിരക്കാണ്|പിന്നീട്",
    "മറുപടി നൽകൂ",
    "ഓർമ്മകൾ തുറക്കൂ",
    "കുടുംബം കാണിക്കൂ",
    "കോൾ പ്ലാൻ ചെയ്യൂ",
    "അതെ",
    "വേണ്ട|നിർത്തൂ",
  ],
  "mr-IN": [
    "पिहूला विचारा",
    "बोला",
    "Sarvam आवाजावर प्रक्रिया करेल (जास्तीत जास्त १२ सेकंद).",
    "पूर्वावलोकन",
    "काय करायचं आहे?",
    "कोणाचा संदेश आहे?|कोणी पाठवला",
    "ऐकव|वाचून दाखव",
    "त्यांना फोन कर|फोन कर",
    "आत्ता कामात आहे|नंतर",
    "उत्तर दे",
    "आठवणी उघड",
    "कुटुंब दाखव",
    "कॉल ठरव",
    "हो",
    "नको|थांब",
  ],
  "gu-IN": [
    "પિહુને પૂછો",
    "બોલો",
    "Sarvam અવાજ પર પ્રક્રિયા કરશે (વધુમાં વધુ ૧૨ સેકન્ડ).",
    "પૂર્વાવલોકન",
    "શું કરવા માંગો છો?",
    "કોનો સંદેશ છે?|કોણે મોકલ્યો",
    "સંભળાવ",
    "તેમને ફોન કર|ફોન કર",
    "હમણાં વ્યસ્ત છું|પછી",
    "જવાબ આપ",
    "યાદો ખોલ",
    "પરિવાર બતાવ",
    "કૉલ નક્કી કર",
    "હા",
    "ના|રોકો",
  ],
  "pa-IN": [
    "ਪਿਹੂ ਨੂੰ ਪੁੱਛੋ",
    "ਬੋਲੋ",
    "Sarvam ਆਵਾਜ਼ ਨੂੰ ਪ੍ਰੋਸੈਸ ਕਰੇਗਾ (ਵੱਧ ਤੋਂ ਵੱਧ 12 ਸਕਿੰਟ)।",
    "ਝਲਕ",
    "ਕੀ ਕਰਨਾ ਚਾਹੋਗੇ?",
    "ਕਿਸ ਦਾ ਸੁਨੇਹਾ ਹੈ?|ਕਿਸ ਨੇ ਭੇਜਿਆ",
    "ਸੁਣਾਓ",
    "ਉਹਨਾਂ ਨੂੰ ਫ਼ੋਨ ਕਰੋ|ਫੋਨ ਕਰੋ",
    "ਹੁਣ ਰੁੱਝਿਆ ਹਾਂ|ਬਾਅਦ ਵਿੱਚ",
    "ਜਵਾਬ ਦਿਓ",
    "ਯਾਦਾਂ ਖੋਲ੍ਹੋ",
    "ਪਰਿਵਾਰ ਦਿਖਾਓ",
    "ਕਾਲ ਦਾ ਸਮਾਂ ਰੱਖੋ",
    "ਹਾਂ",
    "ਨਹੀਂ|ਰੁਕੋ",
  ],
  "or-IN": [
    "ପିହୁକୁ ପଚାରନ୍ତୁ",
    "କୁହନ୍ତୁ",
    "Sarvam ସ୍ୱର ପ୍ରକ୍ରିୟାକରଣ କରିବ (ସର୍ବାଧିକ ୧୨ ସେକେଣ୍ଡ)।",
    "ପୂର୍ବଦୃଶ୍ୟ",
    "କଣ କରିବାକୁ ଚାହାନ୍ତି?",
    "କାହାର ସନ୍ଦେଶ ଅଛି?|କିଏ ପଠାଇଛି",
    "ଶୁଣାଅ",
    "ତାଙ୍କୁ ଫୋନ କର|ଫୋନ କର",
    "ଏବେ ବ୍ୟସ୍ତ ଅଛି|ପରେ",
    "ଉତ୍ତର ଦିଅ",
    "ସ୍ମୃତି ଖୋଲ",
    "ପରିବାର ଦେଖାଅ",
    "କଲ୍ ସମୟ ରଖ",
    "ହଁ",
    "ନା|ବନ୍ଦ କର",
  ],
};
export function turnCopy(locale: SupportedLocale) {
  const [ask, record, privacy, preview, clarify, ...examples] = turns[locale];
  return {
    ask,
    record,
    privacy,
    preview,
    clarify,
    examples: examples.map((x) => x.split("|")[0]),
  };
}
function clean(s: string) {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/’/g, "'")
    .trim()
    .replace(/[?!.।]+$/u, "")
    .trim()
    .replace(/\s+/g, " ");
}
export function matchTurn(input: string, locale: SupportedLocale): Intent {
  const key = clean(input);
  if (!key || input.length > 240) return "help";
  for (const lang of [locale, "en-IN", "hi-IN"] as const) {
    const i = turns[lang]
      .slice(5)
      .findIndex((row) => row.split("|").some((s) => clean(s) === key));
    if (i >= 0) return intents[i];
  }
  return "help";
}
export function suggest(
  intent: Intent,
  previous: Suggestion | null,
  hasSender: boolean,
): Suggestion | null {
  const next =
    intent === "yes" ? previous : intent === "news" ? "listen" : intent;
  if (!next || next === "help" || next === "cancel") return null;
  return hasSender ||
    next === "memories" ||
    next === "family" ||
    next === "plan"
    ? next
    : null;
}

// Familiar for younger profiles, respectful and unhurried in Simple View.
const welcomes: Record<SupportedLocale, [string, string]> = {
  "en-IN": [
    "What shall we do together?",
    "Take your time. What would you like to do?",
  ],
  "hi-IN": ["चलो, घर की खबर सुनें?", "आराम से बताइए, क्या करना चाहेंगे?"],
  "bn-IN": ["চলো, বাড়ির খবর শুনি?", "ধীরে সুস্থে বলুন, কী করতে চান?"],
  "ta-IN": [
    "வீட்டுச் செய்தி கேட்கலாமா?",
    "நிதானமாகச் சொல்லுங்கள். என்ன செய்ய விரும்புகிறீர்கள்?",
  ],
  "te-IN": [
    "ఇంటి కబుర్లు విందామా?",
    "నెమ్మదిగా చెప్పండి. ఏం చేయాలనుకుంటున్నారు?",
  ],
  "kn-IN": ["ಮನೆಯ ಸುದ್ದಿ ಕೇಳೋಣವೇ?", "ನಿಧಾನವಾಗಿ ಹೇಳಿ. ಏನು ಮಾಡಲು ಬಯಸುತ್ತೀರಿ?"],
  "ml-IN": [
    "വീട്ടിലെ വിശേഷങ്ങൾ കേട്ടാലോ?",
    "സാവധാനം പറയൂ. എന്താണ് ചെയ്യേണ്ടത്?",
  ],
  "mr-IN": ["घरची बातमी ऐकूया का?", "सावकाश सांगा, आपल्याला काय करायचं आहे?"],
  "gu-IN": ["ઘરના સમાચાર સાંભળીએ?", "આરામથી કહો, આપ શું કરવા માંગો છો?"],
  "pa-IN": ["ਘਰ ਦੀ ਖ਼ਬਰ ਸੁਣੀਏ?", "ਆਰਾਮ ਨਾਲ ਦੱਸੋ ਜੀ, ਕੀ ਕਰਨਾ ਚਾਹੋਗੇ?"],
  "or-IN": ["ଘର ଖବର ଶୁଣିବା କି?", "ଧୀରେ କୁହନ୍ତୁ, କଣ କରିବାକୁ ଚାହାନ୍ତି?"],
};
export const welcome = (locale: SupportedLocale, senior: boolean) =>
  welcomes[locale][senior ? 1 : 0];
