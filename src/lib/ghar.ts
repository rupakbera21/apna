import type {
  ActorId,
  FamilyNote,
  SupportedLocale,
  StoredEdition,
} from "./contracts";
import type { Home } from "./home-setup";
import { reviewedEdition, visibleNotes } from "./selection";

// Short fictional incoming messages. They are separate from the younger
// member's outbound notes and from the unsent reply examples in Yaadein.
const copy: Record<SupportedLocale, [string, string, string, string, string]> =
  {
    "en-IN": [
      "Rohan, give me a call before you add the spices, okay?",
      "Mili, how about a cup of tea together on Thursday?",
      "Kavin, let me hear that first line of yours, will you?",
      "Call {name}",
      "New",
    ],
    "hi-IN": [
      "रोहन बेटा, मसाला डालने से पहले ज़रा मुझे फ़ोन कर लेना, हाँ?",
      "मिली, गुरुवार को साथ में चाय पिएँ?",
      "कविन, अपनी पहली लाइन सुनाओगे मुझे?",
      "{name} को फ़ोन करें",
      "नया",
    ],
    "bn-IN": [
      "মশলা দেওয়ার আগে আমাকে ফোন করো।",
      "মিলি, বৃহস্পতিবার দুজনে মিলে চা খাবি তো?",
      "প্রথম সংলাপটা শোনাবে?",
      "{name}কে ফোন করুন",
      "নতুন",
    ],
    "ta-IN": [
      "மசாலா சேர்க்கும் முன் என்னைக் கூப்பிடு.",
      "வியாழன் சேர்ந்து தேநீர் குடிக்கலாமா?",
      "கவின் கண்ணா, உன் முதல் வசனத்தை எனக்குச் சொல்லிக் காட்டுறியா?",
      "{name}க்கு அழைப்பு",
      "புதியது",
    ],
    "te-IN": [
      "మసాలా వేసే ముందు నాకు ఫోన్ చేయి.",
      "గురువారం కలిసి టీ తాగుదామా?",
      "నీ మొదటి డైలాగ్ వినిపిస్తావా?",
      "{name}కి కాల్ చేయండి",
      "కొత్తది",
    ],
    "kn-IN": [
      "ಮಸಾಲೆ ಹಾಕುವ ಮೊದಲು ನನಗೆ ಕರೆ ಮಾಡು.",
      "ಗುರುವಾರ ಒಟ್ಟಿಗೆ ಚಹಾ ಕುಡಿಯೋಣವೇ?",
      "ನಿನ್ನ ಮೊದಲ ಸಂಭಾಷಣೆ ಹೇಳುತ್ತೀಯಾ?",
      "{name}ಗೆ ಕರೆ ಮಾಡಿ",
      "ಹೊಸದು",
    ],
    "ml-IN": [
      "മസാല ചേർക്കും മുമ്പ് എന്നെ വിളിക്കൂ.",
      "വ്യാഴാഴ്ച ഒരുമിച്ച് ചായ കുടിക്കാം?",
      "ആദ്യത്തെ ഡയലോഗ് കേൾപ്പിക്കാമോ?",
      "{name}യെ വിളിക്കുക",
      "പുതിയത്",
    ],
    "mr-IN": [
      "मसाला घालण्याआधी मला फोन कर.",
      "गुरुवारी एकत्र चहा घेऊया का?",
      "पहिला संवाद ऐकवशील का?",
      "{name} यांना फोन करा",
      "नवीन",
    ],
    "gu-IN": [
      "મસાલો નાખતાં પહેલાં મને ફોન કરજે.",
      "ગુરુવારે સાથે ચા પીશું?",
      "તારો પહેલો સંવાદ સંભળાવીશ?",
      "{name}ને ફોન કરો",
      "નવું",
    ],
    "pa-IN": [
      "ਮਸਾਲਾ ਪਾਉਣ ਤੋਂ ਪਹਿਲਾਂ ਮੈਨੂੰ ਫ਼ੋਨ ਕਰੀਂ।",
      "ਵੀਰਵਾਰ ਨੂੰ ਇਕੱਠੇ ਚਾਹ ਪੀਏ?",
      "ਪਹਿਲਾ ਡਾਇਲਾਗ ਸੁਣਾਵੇਂਗਾ?",
      "{name} ਨੂੰ ਫ਼ੋਨ ਕਰੋ",
      "ਨਵਾਂ",
    ],
    "or-IN": [
      "ମସଲା ପକାଇବା ଆଗରୁ ମୋତେ ଫୋନ୍ କରିବୁ।",
      "ଗୁରୁବାର ଏକାଠି ଚା ପିଇବା କି?",
      "ପ୍ରଥମ ସଂଳାପଟି ଶୁଣାଇବୁ କି?",
      "{name}ଙ୍କୁ ଫୋନ୍ କରନ୍ତୁ",
      "ନୂଆ",
    ],
  };
export function gharLabels(locale: SupportedLocale) {
  const [, , , call, fresh] = copy[locale];
  return { call, fresh };
}
export function greeting(home: Home, lang: SupportedLocale) {
  const c = copy[lang];
  switch (home.id) {
    case "sharma-sandbox":
      return c[0];
    case "chatterjee-sandbox":
      return c[1];
    case "iyer-sandbox":
      return c[2];
    default:
      return home.story.preparedReply.text;
  }
}
export function homeNotes(home: Home): FamilyNote[] {
  const seeds = home.createSeedNotes();
  const elder = home.members.dadi;
  const locale = elder.locale;
  const transcript = greeting(home, locale);
  const first: FamilyNote = {
    id: home.id + "-hello",
    familyId: home.id,
    authorId: "dadi",
    authorName: elder.name,
    recipientId: "rohan",
    locale,
    transcript,
    originalTranscript: transcript,
    edited: false,
    durationSec: 0,
    createdAt: seeds[0].createdAt,
    isSample: true,
    source: "sample",
    summaryLine: transcript,
  };
  if (home.id !== "sharma-sandbox") return [first, ...seeds];
  // Shared snapshots don't expose the Rohan → Dadi ticket message to others.
  const shared = (authorId: ActorId, text: string): FamilyNote => ({
    ...first,
    id: home.id + "-shared-" + authorId,
    authorId,
    authorName: home.members[authorId].name,
    recipientId: undefined,
    locale: "en-IN",
    transcript: text,
    originalTranscript: text,
    summaryLine: text,
    createdAt: seeds[2].createdAt,
  });
  return [
    first,
    ...seeds,
    shared("rohan", "I found our old family photos. Shall we look together?"),
    shared("dadi", "I saved a jar of pickle for everyone."),
  ];
}
export function incomingNotes(
  home: Home,
  notes: FamilyNote[],
  viewer: ActorId,
) {
  if (!home.memberIds.includes(viewer)) return [];
  return visibleNotes(notes, viewer, home.id).filter(
    (n) => n.authorId !== viewer && home.memberIds.includes(n.authorId),
  );
}
export function greetingEdition(
  home: Home,
  n: FamilyNote,
  lang: SupportedLocale,
): StoredEdition | undefined {
  if (
    !n.isSample ||
    n.edited ||
    n.familyId !== home.id ||
    n.id !== home.id + "-hello" ||
    n.authorId !== "dadi" ||
    n.transcript !== greeting(home, n.locale) ||
    (home.id.startsWith("local-") && lang !== n.locale)
  )
    return;
  const text = greeting(home, lang);
  return {
    ...reviewedEdition(n),
    id: "hello-" + home.id + "-" + lang,
    headline: text,
    spokenScript: text,
    deliveryTone: home.id==="sharma-sandbox" ? "caring" : home.id==="chatterjee-sandbox" || home.id==="iyer-sandbox" ? "positive" : "everyday",
    languageCode: lang,
    noteTextFallback: undefined,
  };
}
export function homeEdition(
  home: Home,
  notes: FamilyNote[],
  viewer: ActorId,
  lang: SupportedLocale,
) {
  const n = incomingNotes(home, notes, viewer)[0];
  if (!n) return home.createOpeningEdition(lang);
  return (
    greetingEdition(home, n, lang) ??
    openingMessage(home,n,lang) ?? reviewedEdition(n)
  );
}

// First-person renditions of the three fictional messages. Each row follows
// the same Rohan, Mili, Kavin order. Never substitute these for a user's note.
const openingSpeech: Record<SupportedLocale, [string, string, string]> = {
  "en-IN": [
    "Dadi, I might come home on Friday. My ticket isn’t confirmed yet. Can we make your mango pickle together?",
    "Ma, my last exam moved to Thursday. I miss our evening tea.",
    "Paati, I got a speaking part in the school play! Can I practise my first line with you?",
  ],
  "hi-IN": [
    "दादी, शायद शुक्रवार को घर आ पाऊँ। टिकट अभी पक्का नहीं हुआ है। आपके साथ आम का अचार बनाऊँ?",
    "माँ, अब मेरी आख़िरी परीक्षा गुरुवार को है। आपके साथ शाम की चाय बड़ी याद आती है।",
    "पाटी, स्कूल के नाटक में मुझे बोलने वाला रोल मिला है! अपनी पहली लाइन आपके साथ दोहरा लूँ?",
  ],
  "bn-IN": [
    "ঠাকুমা, শুক্রবার হয়তো বাড়ি আসতে পারব। টিকিট এখনও পাকা হয়নি। তোমার সঙ্গে আমের আচার বানাব?",
    "মা, আমার শেষ পরীক্ষাটা এখন বৃহস্পতিবার। তোমার সঙ্গে সন্ধেবেলা চা খাওয়াটা খুব মনে পড়ে।",
    "ঠাকুমা, স্কুলের নাটকে আমার সংলাপ আছে! প্রথম লাইনটা তোমার সঙ্গে একটু অভ্যাস করব?",
  ],
  "ta-IN": [
    "பாட்டி, வெள்ளிக்கிழமை வீட்டுக்கு வர முடியும்னு நினைக்கிறேன். டிக்கெட் இன்னும் உறுதியாகலை. உங்க கூட மாங்காய் ஊறுகாய் செய்யலாமா?",
    "அம்மா, என் கடைசிப் பரீட்சை வியாழக்கிழமைக்கு மாறிடுச்சு. உங்க கூட சாயங்காலம் டீ குடிச்சது ரொம்ப நினைவுக்கு வருது.",
    "பாட்டி, ஸ்கூல் நாடகத்துல எனக்கு வசனம் பேசுற வேஷம் கிடைச்சிருக்கு! முதல் வசனத்தை உங்ககிட்ட சொல்லிப் பார்க்கலாமா?",
  ],
  "te-IN": [
    "నానమ్మా, శుక్రవారం ఇంటికి రావచ్చేమో. టికెట్ ఇంకా ఖరారు కాలేదు. నీతో కలిసి మామిడికాయ పచ్చడి పెట్టనా?",
    "అమ్మా, నా చివరి పరీక్ష గురువారానికి మారింది. నీతో సాయంత్రం టీ తాగడం చాలా గుర్తొస్తోంది.",
    "నానమ్మా, స్కూల్ నాటకంలో నాకు డైలాగ్ ఉన్న పాత్ర వచ్చింది! మొదటి డైలాగ్ నీతో ప్రాక్టీస్ చేయనా?",
  ],
  "kn-IN": [
    "ಅಜ್ಜಿ, ಶುಕ್ರವಾರ ಮನೆಗೆ ಬರಬಹುದು. ಟಿಕೆಟ್ ಇನ್ನೂ ಖಚಿತವಾಗಿಲ್ಲ. ನಿನ್ನ ಜೊತೆ ಮಾವಿನಕಾಯಿ ಉಪ್ಪಿನಕಾಯಿ ಮಾಡೋಣವಾ?",
    "ಅಮ್ಮ, ನನ್ನ ಕೊನೆಯ ಪರೀಕ್ಷೆ ಗುರುವಾರಕ್ಕೆ ಬದಲಾಗಿದೆ. ನಿನ್ನ ಜೊತೆ ಸಂಜೆ ಚಹಾ ಕುಡಿದದ್ದು ತುಂಬಾ ನೆನಪಾಗುತ್ತೆ.",
    "ಅಜ್ಜಿ, ಶಾಲೆಯ ನಾಟಕದಲ್ಲಿ ನನಗೆ ಸಂಭಾಷಣೆ ಇರುವ ಪಾತ್ರ ಸಿಕ್ಕಿದೆ! ಮೊದಲ ಸಾಲನ್ನು ನಿನ್ನ ಜೊತೆ ಅಭ್ಯಾಸ ಮಾಡಲಾ?",
  ],
  "ml-IN": [
    "മുത്തശ്ശീ, വെള്ളിയാഴ്ച വീട്ടിൽ വരാൻ പറ്റിയേക്കും. ടിക്കറ്റ് ഇനിയും ഉറപ്പായിട്ടില്ല. നമുക്കൊരുമിച്ച് മാങ്ങാ അച്ചാർ ഉണ്ടാക്കിയാലോ?",
    "അമ്മേ, എന്റെ അവസാന പരീക്ഷ വ്യാഴാഴ്ചയിലേക്ക് മാറ്റി. അമ്മയുടെ കൂടെ വൈകുന്നേരം ചായ കുടിച്ചത് വല്ലാതെ ഓർമ്മ വരുന്നു.",
    "മുത്തശ്ശീ, സ്കൂൾ നാടകത്തിൽ എനിക്ക് സംഭാഷണമുള്ള വേഷം കിട്ടി! ആദ്യത്തെ വരി മുത്തശ്ശിയുടെ കൂടെ പരിശീലിക്കട്ടെ?",
  ],
  "mr-IN": [
    "आजी, कदाचित शुक्रवारी घरी येता येईल. तिकीट अजून पक्कं झालेलं नाही. आपण दोघं तुझं कैरीचं लोणचं करूया का?",
    "आई, माझा शेवटचा पेपर आता गुरुवारी आहे. तुझ्यासोबतच्या संध्याकाळच्या चहाची खूप आठवण येते.",
    "आजी, शाळेच्या नाटकात मला संवाद असलेली भूमिका मिळाली! पहिल्या वाक्याचा तुझ्यासोबत सराव करू का?",
  ],
  "gu-IN": [
    "દાદી, કદાચ શુક્રવારે ઘરે આવી શકું. ટિકિટ હજી પાકી નથી થઈ. આપણે સાથે કેરીનું અથાણું બનાવીએ?",
    "મા, મારી છેલ્લી પરીક્ષા હવે ગુરુવારે છે. તારી સાથે સાંજની ચા પીવાનું બહુ યાદ આવે છે.",
    "દાદી, શાળાના નાટકમાં મને સંવાદવાળો રોલ મળ્યો! તારી સાથે પહેલી લાઇનનો અભ્યાસ કરું?",
  ],
  "pa-IN": [
    "ਦਾਦੀ ਜੀ, ਸ਼ਾਇਦ ਸ਼ੁੱਕਰਵਾਰ ਨੂੰ ਘਰ ਆ ਸਕਾਂ। ਟਿਕਟ ਅਜੇ ਪੱਕੀ ਨਹੀਂ ਹੋਈ। ਆਪਾਂ ਰਲ ਕੇ ਅੰਬ ਦਾ ਅਚਾਰ ਪਾਈਏ?",
    "ਮਾਂ, ਮੇਰਾ ਆਖ਼ਰੀ ਪੇਪਰ ਹੁਣ ਵੀਰਵਾਰ ਨੂੰ ਹੈ। ਤੇਰੇ ਨਾਲ ਸ਼ਾਮ ਦੀ ਚਾਹ ਬਹੁਤ ਯਾਦ ਆਉਂਦੀ ਹੈ।",
    "ਦਾਦੀ ਜੀ, ਸਕੂਲ ਦੇ ਨਾਟਕ ਵਿੱਚ ਮੈਨੂੰ ਬੋਲਣ ਵਾਲਾ ਰੋਲ ਮਿਲਿਆ ਹੈ! ਪਹਿਲੀ ਲਾਈਨ ਦਾ ਅਭਿਆਸ ਤੁਹਾਡੇ ਨਾਲ ਕਰ ਲਵਾਂ?",
  ],
  "or-IN": [
    "ଜେଜେମା, ଶୁକ୍ରବାର ବୋଧେ ଘରକୁ ଆସିପାରିବି। ଟିକେଟ୍ ଏଯାଏଁ ପକ୍କା ହୋଇନି। ଆମେ ମିଶି ଆମ୍ବ ଆଚାର କରିବା?",
    "ମା, ମୋ ଶେଷ ପରୀକ୍ଷା ଏବେ ଗୁରୁବାର। ତୋ ସହ ସନ୍ଧ୍ୟାରେ ଚା ପିଇବା କଥା ଭାରି ମନେ ପଡ଼ୁଛି।",
    "ଜେଜେମା, ସ୍କୁଲ ନାଟକରେ ମୋତେ ସଂଳାପ ଥିବା ଭୂମିକା ମିଳିଛି! ତୁମ ସହ ପ୍ରଥମ ଧାଡ଼ିଟା ଅଭ୍ୟାସ କରିବି?",
  ],
};

export function openingMessage(home: Home, note: FamilyNote, lang: SupportedLocale) {
  if (note.id !== home.openingNoteId || note.familyId !== home.id || note.edited || !note.isSample) return;
  const index = home.id === "sharma-sandbox" ? 0 : home.id === "chatterjee-sandbox" ? 1 : home.id === "iyer-sandbox" ? 2 : null;
  if (index === null) return home.createOpeningEdition(lang);
  const seed = home.createSeedNotes().find(n => n.id === note.id);
  if (!seed || note.authorId !== seed.authorId || note.transcript !== seed.transcript) return;
  return {
    ...home.createOpeningEdition(lang),
    spokenScript: openingSpeech[lang][index],
    sourceIds: [note.id],
    sourceRevisions: [note.id],
    deliveryTone: (["tentative","caring","positive"] as const)[index],
  };
}
