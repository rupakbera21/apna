import type { ActorId, FamilyMember, FamilyNote, StoredEdition, SupportedLocale } from "./contracts";
import {
  SANDBOX_FAMILY_ID,
  SANDBOX_FAMILY_NAME,
  SHARMA_MEMBERS,
  createInitialSampleNotes,
  createLocalizedSampleEdition,
} from "./sample-data";
import type { YaadeinMemory } from "./yaadein-contracts";
import { createSamplePickleMemory } from "./yaadein-selectors";

export type DemoFamilyId = "sharma-sandbox" | "chatterjee-sandbox" | "iyer-sandbox";

export const DEMO_FAMILY_IDS: readonly DemoFamilyId[] = [
  "sharma-sandbox",
  "chatterjee-sandbox",
  "iyer-sandbox",
] as const;

export const DEFAULT_DEMO_FAMILY_ID: DemoFamilyId = "sharma-sandbox";

export interface PreparedReplyExample {
  id: string;
  authorId: ActorId;
  authorName: string;
  recipientId: ActorId;
  locale: SupportedLocale;
  text: string;
  label: string;
}

export interface DemoStoryMeta {
  objectKind: "pickle" | "tea" | "programme";
  titleByLocale: Partial<Record<SupportedLocale, string>> & { "en-IN": string };
  questionByLocale: Partial<Record<SupportedLocale, string>> & { "en-IN": string };
  sourceActionByLocale: Partial<Record<SupportedLocale, string>> & { "en-IN": string };
  askActionByLocale: Partial<Record<SupportedLocale, string>> & { "en-IN": string };
  hook: string;
  targetContactId: ActorId;
  featuredMemoryId: string;
  /** Exact unanswered question carried into Calls / Adhuri baat. */
  callsQuestion: string;
  /** Optional clearly labelled prepared reply (never auto-sent). */
  preparedReply: PreparedReplyExample;
}

export interface DemoFamilyConfig {
  id: DemoFamilyId;
  name: string;
  nameByLocale: Partial<Record<SupportedLocale, string>> & { "en-IN": string };
  cities: string;
  nativeLanguagesLabel: string;
  primaryIndicLocale: SupportedLocale;
  defaultViewer: ActorId;
  memberIds: readonly ActorId[];
  members: Record<ActorId, FamilyMember>;
  memberAliases: Partial<Record<ActorId, readonly string[]>>;
  sceneClass: "apna-scene-sharma" | "apna-scene-chatterjee" | "apna-scene-iyer";
  /** Theme tokens scoped to the active shell (never leaks across families). */
  themeVars: {
    "--primary": string;
    "--primary-dark": string;
    "--sunlight": string;
    "--sunlight-soft": string;
    "--paper": string;
    "--paper-elevated": string;
  };
  openingNoteId: string;
  story: DemoStoryMeta;
  createSeedNotes: () => FamilyNote[];
  createSeedMemories: () => YaadeinMemory[];
  createOpeningEdition: (locale: SupportedLocale) => StoredEdition;
}

// ── Chatterjee Family (Kolkata ↔ Delhi · Bengali & English) ─────────────────

const CHATTERJEE_FAMILY_ID: DemoFamilyId = "chatterjee-sandbox";
const CHATTERJEE_NOTE_ID = "note-chatterjee-mili-01";
const CHATTERJEE_MEMORY_ID = "mem-chatterjee-tea";

const CHATTERJEE_MEMBERS: Record<ActorId, FamilyMember> = {
  rohan: {
    id: "rohan",
    name: "Mili",
    portrait: "mili",
    hindiName: "মিলি",
    role: "Daughter · Delhi",
    locale: "bn-IN",
    simpleView: false,
    avatarBg: "#F3D7CE",
    skinTone: "#C68B63",
    shirtColor: "#2C4F6E",
    hairStyle: "ponytail",
  },
  dadi: {
    id: "dadi",
    name: "Ma",
    portrait: "ma",
    hindiName: "মা",
    role: "Mother · Kolkata",
    locale: "bn-IN",
    simpleView: true,
    avatarBg: "#DCE6EE",
    skinTone: "#C1865E",
    shirtColor: "#9E3B33",
    hairStyle: "bun",
  },
  // Unused slots keep Record<ActorId, FamilyMember> complete for strict type safety;
  // memberIds restricts UI rendering and routing strictly to ["rohan", "dadi"].
  anjali: {
    id: "anjali",
    name: "Mili",
    portrait: "mili",
    hindiName: "মিলি",
    role: "Daughter · Delhi",
    locale: "bn-IN",
    simpleView: false,
    avatarBg: "#F3D7CE",
    skinTone: "#C68B63",
    shirtColor: "#2C4F6E",
    hairStyle: "ponytail",
  },
  papa: {
    id: "papa",
    name: "Ma",
    portrait: "ma",
    hindiName: "মা",
    role: "Mother · Kolkata",
    locale: "bn-IN",
    simpleView: true,
    avatarBg: "#DCE6EE",
    skinTone: "#C1865E",
    shirtColor: "#9E3B33",
    hairStyle: "bun",
  },
};

const CHATTERJEE_OPENING_TEXT =
  "Ma, my last exam moved to Thursday. I miss our evening tea.";

const CHATTERJEE_BULLETIN_BY_LOCALE: Partial<Record<SupportedLocale, { headline: string; spokenScript: string; certaintyNote: string }>> & { "en-IN": { headline: string; spokenScript: string; certaintyNote: string } } = {
  "en-IN": {
    headline: "Mili’s last exam moved to Thursday.",
    spokenScript:
      "Chatterjee family update. Mili says her last exam moved to Thursday, and she misses evening tea with Ma on the Kolkata balcony.",
    certaintyNote: "Thursday is stated as the new exam day. No exam time or call time is confirmed.",
  },
  "bn-IN": {
    headline: "মিলির শেষ পরীক্ষা বৃহস্পতিবারে পিছিয়ে গেছে।",
    spokenScript:
      "চ্যাটার্জি বাড়ির খবর। মিলি জানিয়েছে তার শেষ পরীক্ষা বৃহস্পতিবারে সরে গেছে। কলকাতার বারান্দায় মায়ের সঙ্গে বিকেলের চায়ের কথা তার খুব মনে পড়ছে।",
    certaintyNote: "বৃহস্পতিবার পরীক্ষার দিন হিসেবে বলা হয়েছে। পরীক্ষার বা ফোনের সময় ঠিক হয়নি।",
  },
  "hi-IN": {
    headline: "मिली की आख़िरी परीक्षा गुरुवार को हो गई है।",
    spokenScript:
      "चटर्जी परिवार की ख़बर। मिली ने बताया है कि उसकी आख़िरी परीक्षा गुरुवार को खिसक गई है। उसे माँ के साथ शाम की चाय की याद आ रही है।",
    certaintyNote: "गुरुवार नई तारीख है। कोई समय तय नहीं किया गया है।",
  },
  "ta-IN": {
    headline: "மிலியின் கடைசி தேர்வு வியாழக்கிழமைக்கு மாற்றப்பட்டுள்ளது.",
    spokenScript:
      "சாட்டர்ஜி குடும்ப செய்தி. மிலியின் கடைசி தேர்வு வியாழக்கிழமைக்கு மாறியுள்ளதாகவும், அம்மாவுடன் மாலை தேநீர் அருந்துவதை மிஸ் செய்வதாகவும் கூறினார்.",
    certaintyNote: "தேர்வு நேரம் இன்னும் உறுதி செய்யப்படவில்லை.",
  },
  "te-IN": {
    headline: "మిలి చివరి పరీక్ష గురువారానికి మారింది.",
    spokenScript:
      "చటర్జీ కుటుంబ వార్త. తన చివరి పరీక్ష గురువారానికి మారిందని, అమ్మతో సాయంత్రం టీని మిస్ అవుతున్నానని మిలి చెప్పింది.",
    certaintyNote: "పరీక్ష లేదా కాల్ సమయం ఇంకా నిర్ణయించబడలేదు.",
  },
  "kn-IN": {
    headline: "ಮಿಲಿಯ ಕೊನೆಯ ಪರೀಕ್ಷೆ ಗುರುವಾರಕ್ಕೆ ಬದಲಾಗಿದೆ.",
    spokenScript:
      "ಚಟರ್ಜಿ ಕುಟುಂಬದ ಸುದ್ದಿ. ತನ್ನ ಕೊನೆಯ ಪರೀಕ್ಷೆ ಗುರುವಾರಕ್ಕೆ ಮುಂದೂಡಲ್ಪಟ್ಟಿದೆ ಮತ್ತು ಅಮ್ಮನೊಂದಿಗೆ ಸಂಜೆಯ ಚಹಾ ಮಿಸ್ ಮಾಡುತ್ತಿದ್ದೇನೆ ಎಂದು ಮಿಲಿ ಹೇಳಿದ್ದಾಳೆ.",
    certaintyNote: "ಪರೀಕ್ಷೆ ಅಥವಾ ಕರೆ ಸಮಯ ಇನ್ನೂ ಖಚಿತವಾಗಿಲ್ಲ.",
  },
  "ml-IN": {
    headline: "മിലിയുടെ അവസാന പരീക്ഷ വ്യാഴാഴ്ചത്തേക്ക് മാറ്റി.",
    spokenScript:
      "ചാറ്റർജി കുടുംബ വാർത്ത. അവസാന പരീക്ഷ വ്യാഴാഴ്ചത്തേക്ക് മാറിയെന്നും അമ്മയോടൊപ്പമുള്ള വൈകുന്നേരത്തെ ചായ മിസ് ചെയ്യുന്നെന്നും മിലി പറഞ്ഞു.",
    certaintyNote: "സമയം ഇതുവരെ നിശ്ചയിച്ചിട്ടില്ല.",
  },
  "mr-IN": {
    headline: "मिलीची शेवटची परीक्षा गुरुवारी गेली आहे.",
    spokenScript:
      "चॅटर्जी कुटुंबाची बातमी. मिलीने सांगितले आहे की तिची शेवटची परीक्षा गुरुवारी पुढे ढकलली आहे आणि तिला आईसोबतच्या संध्याकाळच्या चहाची आठवण येत आहे.",
    certaintyNote: "वेळ अद्याप निश्चित झालेली नाही.",
  },
  "gu-IN": {
    headline: "મિલીની છેલ્લી પરીક્ષા ગુરુવારે ખસી છે.",
    spokenScript:
      "ચેટર્જી પરિવારના સમાચાર. મિલીએ જણાવ્યું કે તેની છેલ્લી પરીક્ષા ગુરુવારે ખસી ગઈ છે અને તેને માતા સાથેની સાંજની ચા યાદ આવે છે.",
    certaintyNote: "કોઈ સમય હજી નક્કી નથી.",
  },
  "pa-IN": {
    headline: "ਮਿਲੀ ਦਾ ਆਖਰੀ ਇਮਤਿਹਾਨ ਵੀਰਵਾਰ ਨੂੰ ਹੋ ਗਿਆ ਹੈ।",
    spokenScript:
      "ਚੈਟਰਜੀ ਪਰਿਵਾਰ ਦੀ ਖ਼ਬਰ। ਮਿਲੀ ਨੇ ਦੱਸਿਆ ਕਿ ਉਸਦਾ ਆਖਰੀ ਇਮਤਿਹਾਨ ਵੀਰਵਾਰ ਨੂੰ ਖਿਸਕ ਗਿਆ ਹੈ ਅਤੇ ਉਹ ਮਾਂ ਨਾਲ ਸ਼ਾਮ ਦੀ ਚਾਹ ਯਾਦ ਕਰ ਰਹੀ ਹੈ।",
    certaintyNote: "ਕੋਈ ਸਮਾਂ ਅਜੇ ਤੈਅ ਨਹੀਂ ਹੋਇਆ।",
  },
  "or-IN": {
    headline: "ମିଲିର ଶେଷ ପରୀକ୍ଷା ଗୁରୁବାରକୁ ଘୁଞ୍ଚିଛି।",
    spokenScript:
      "ଚାଟାର୍ଜୀ ପରିବାର ଖବର। ମିଲି କହିଛି ତାର ଶେଷ ପରୀକ୍ଷା ଗୁରୁବାରକୁ ଘୁଞ୍ଚିଛି ଏବଂ ମାଆଙ୍କ ସହ ସନ୍ଧ୍ୟା ଚାଆ ମନେ ପଡ଼ୁଛି।",
    certaintyNote: "କୌଣସି ସମୟ ଏପର୍ଯ୍ୟନ୍ତ ନିଶ୍ଚିତ ହୋଇନାହିଁ।",
  },
};

function createChatterjeeNotes(): FamilyNote[] {
  const now = new Date();
  return [
    {
      id: CHATTERJEE_NOTE_ID,
      familyId: CHATTERJEE_FAMILY_ID,
      authorId: "rohan",
      recipientId: "dadi",
      authorName: "Mili",
      locale: "en-IN",
      transcript: CHATTERJEE_OPENING_TEXT,
      originalTranscript: CHATTERJEE_OPENING_TEXT,
      edited: false,
      durationSec: 0,
      createdAt: now.toISOString(),
      isSample: true,
      source: "sample",
      summaryLine: "Last exam moved to Thursday; misses evening tea.",
    },
  ];
}

function createChatterjeeMemories(): YaadeinMemory[] {
  return [
    {
      id: CHATTERJEE_MEMORY_ID,
      imageUrl: "/samples/balcony.webp",
      familyId: CHATTERJEE_FAMILY_ID,
      kind: "photo",
      provenance: "sample",
      title: "Balcony evening tea",
      approvedText:
        "Two cups of tea beside the rain-streaked Kolkata balcony. Mili says her last exam moved to Thursday and she misses sitting here with Ma. Prepared fictional exchange — Ma says: “বৃহস্পতিবার পরীক্ষা শেষ হলে ফোন করিস। একসঙ্গে চা খাব।”",
      textChecked: true,
      pageLocale: "bn-IN",
      locale: "bn-IN",
      confirmedDate: "2026-07-12",
      confirmedPlace: "Kolkata",
      storytellerId: "dadi",
      storytellerName: "Ma",
      storytellerAvatar: "dadi",
      recipientId: "rohan",
      recipientName: "Mili",
      groundedQuestion: "মা, বৃহস্পতিবার কটা নাগাদ চা খাব?",
      resurfaceEnabled: true,
      hiddenForDate: null,
      savedAt: "2026-07-12T17:00:00.000Z",
      isSample: true,
      consentOwnerId: "dadi",
      consentAt: "2026-07-12T17:00:00.000Z",
    },
  ];
}

function createChatterjeeEdition(locale: SupportedLocale): StoredEdition {
  const copy = CHATTERJEE_BULLETIN_BY_LOCALE[locale] ?? CHATTERJEE_BULLETIN_BY_LOCALE["en-IN"];
  return {
    id: `edition-chatterjee-${locale}`,
    familyId: CHATTERJEE_FAMILY_ID,
    headline: copy.headline,
    spokenScript: copy.spokenScript,
    speaker: "Mili",
    speakerId: "rohan",
    certainty: "confirmed",
    certaintyNote: copy.certaintyNote,
    openDetail: "মা, বৃহস্পতিবার কটা নাগাদ চা খাব?",
    suggestedQuestion: "মা, বৃহস্পতিবার কটা নাগাদ চা খাব?",
    sourceIds: [CHATTERJEE_NOTE_ID],
    languageCode: locale,
    sourceRevisions: [CHATTERJEE_NOTE_ID],
    createdAt: new Date().toISOString(),
    isLiveModel: false,
    isLiveAudio: false,
  };
}

// ── Iyer Family (Chennai ↔ Hyderabad · Tamil & English) ─────────────────────

const IYER_FAMILY_ID: DemoFamilyId = "iyer-sandbox";
const IYER_NOTE_ID = "note-iyer-kavin-01";
const IYER_MEMORY_ID = "mem-iyer-play";

const IYER_MEMBERS: Record<ActorId, FamilyMember> = {
  rohan: {
    id: "rohan",
    name: "Kavin",
    portrait: "kavin",
    hindiName: "கவின்",
    role: "Grandson · Hyderabad",
    locale: "ta-IN",
    simpleView: false,
    avatarBg: "#E6EED8",
    skinTone: "#B67A51",
    shirtColor: "#21614E",
    hairStyle: "short",
  },
  dadi: {
    id: "dadi",
    name: "Paati",
    portrait: "paati",
    hindiName: "பாட்டி",
    role: "Grandmother · Chennai",
    locale: "ta-IN",
    simpleView: true,
    avatarBg: "#F3E6C8",
    skinTone: "#BE835B",
    shirtColor: "#7F5B23",
    hairStyle: "bun",
  },
  anjali: {
    id: "anjali",
    name: "Kavin",
    portrait: "kavin",
    hindiName: "கவின்",
    role: "Grandson · Hyderabad",
    locale: "ta-IN",
    simpleView: false,
    avatarBg: "#E6EED8",
    skinTone: "#B67A51",
    shirtColor: "#21614E",
    hairStyle: "short",
  },
  papa: {
    id: "papa",
    name: "Paati",
    portrait: "paati",
    hindiName: "பாட்டி",
    role: "Grandmother · Chennai",
    locale: "ta-IN",
    simpleView: true,
    avatarBg: "#F3E6C8",
    skinTone: "#BE835B",
    shirtColor: "#7F5B23",
    hairStyle: "bun",
  },
};

const IYER_OPENING_TEXT =
  "Paati, I got a speaking part in the school play. Can I practise my first line with you?";

const IYER_BULLETIN_BY_LOCALE: Partial<Record<SupportedLocale, { headline: string; spokenScript: string; certaintyNote: string }>> & { "en-IN": { headline: string; spokenScript: string; certaintyNote: string } } = {
  "en-IN": {
    headline: "Kavin wants to practise his first play line with Paati.",
    spokenScript:
      "Iyer family update. Kavin says he got a speaking part in the school play and wants to practise his first line with Paati.",
    certaintyNote: "Only the rehearsal request is in the note. No performance date or time is invented.",
  },
  "ta-IN": {
    headline: "பள்ளி நாடகத்தில் கவின் பேசும் வேடம் பெற்றுள்ளார்.",
    spokenScript:
      "ஐயர் குடும்ப செய்தி. பள்ளி நாடகத்தில் பேசும் வேடம் கிடைத்துள்ளதாகக் கவின் கூறுகிறார். தனது முதல் வசனத்தை பாட்டியுடன் பயிற்சி செய்ய விரும்புகிறார்.",
    certaintyNote: "நாடக நேரம் அல்லது தேதி குறிப்பிடப்படவில்லை.",
  },
  "hi-IN": {
    headline: "कविन को स्कूल के नाटक में बोलने वाली भूमिका मिली है।",
    spokenScript:
      "अय्यर परिवार की ख़बर। कविन ने बताया है कि उसे स्कूल के नाटक में एक भूमिका मिली है। वह अपनी पहली पंक्ति पाटी के साथ अभ्यास करना चाहता है।",
    certaintyNote: "नाटक की तारीख या समय नहीं दिया गया है।",
  },
  "bn-IN": {
    headline: "স্কুলের নাটকে কবিন বলার মতো একটি চরিত্র পেয়েছে।",
    spokenScript:
      "আইয়ার বাড়ির খবর। কবিন জানিয়েছে সে স্কুলের নাটকে একটি চরিত্র পেয়েছে এবং তার প্রথম সংলাপ পাটির সঙ্গে অনুশীলন করতে চায়।",
    certaintyNote: "নাটকের কোনো তারিখ বা সময় দেওয়া নেই।",
  },
  "te-IN": {
    headline: "పాఠశాల నాటకంలో కవిన్‌కు మాట్లాడే పాత్ర లభించింది.",
    spokenScript:
      "అయ్యర్ కుటుంబ వార్త. పాఠశాల నాటకంలో తనకు మాట్లాడే పాత్ర వచ్చిందని, తన మొదటి సంభాషణను పాటీతో ప్రాక్టీస్ చేయాలనుకుంటున్నానని కవిన్ చెప్పాడు.",
    certaintyNote: "ప్రదర్శన తేదీ లేదా సమయం పేర్కొనబడలేదు.",
  },
  "kn-IN": {
    headline: "ಶಾಲಾ ನಾಟಕದಲ್ಲಿ ಕವಿನ್‌ಗೆ ಮಾತನಾಡುವ ಪಾತ್ರ ಸಿಕ್ಕಿದೆ.",
    spokenScript:
      "ಅಯ್ಯರ್ ಕುಟುಂಬದ ಸುದ್ದಿ. ಶಾಲಾ ನಾಟಕದಲ್ಲಿ ಮಾತನಾಡುವ ಪಾತ್ರ ಸಿಕ್ಕಿದ್ದು, ತನ್ನ ಮೊದಲ ಸಂಭಾಷಣೆಯನ್ನು ಪಾಟಿಯೊಂದಿಗೆ ಅಭ್ಯಾಸ ಮಾಡಲು ಕವಿನ್ ಬಯಸುತ್ತಾನೆ.",
    certaintyNote: "ಪ್ರದರ್ಶನದ ದಿನಾಂಕ ಅಥವಾ ಸಮಯ ನೀಡಿಲ್ಲ.",
  },
  "ml-IN": {
    headline: "സ്കൂൾ നാടകത്തിൽ കവിന് സംസാരിക്കുന്ന വേഷം ലഭിച്ചു.",
    spokenScript:
      "അയ്യർ കുടുംബ വാർത്ത. സ്കൂൾ നാടകത്തിൽ ഒരു വേഷം ലഭിച്ചെന്നും ആദ്യത്തെ സംഭാഷണം പാട്ടിയോടൊപ്പം പരിശീലിക്കാൻ ആഗ്രഹിക്കുന്നെന്നും കവിൻ പറഞ്ഞു.",
    certaintyNote: "അവതരണ തീയതിയോ സമയമോ നൽകിയിട്ടില്ല.",
  },
  "mr-IN": {
    headline: "कविनला शाळेच्या नाटकात बोलायची भूमिका मिळाली आहे.",
    spokenScript:
      "अय्यर कुटुंबाची बातमी. कविनने सांगितले आहे की त्याला शाळेच्या नाटकात भूमिका मिळाली असून त्याला पहिली ओळ पाटीसोबत सराव करायची आहे.",
    certaintyNote: "नाटकाची वेळ किंवा तारीख दिलेली नाही.",
  },
  "gu-IN": {
    headline: "કવિનને શાળાના નાટકમાં બોલવાની ભૂમિકા મળી છે.",
    spokenScript:
      "અય્યર પરિવારના સમાચાર. કવિને જણાવ્યું કે તેને શાળાના નાટકમાં ભૂમિકા મળી છે અને તે પોતાની પહેલી લીટી પાટી સાથે પ્રેક્ટિસ કરવા માંગે છે.",
    certaintyNote: "નાટકની તારીખ કે સમય આપ્યો નથી.",
  },
  "pa-IN": {
    headline: "ਕਵਿਨ ਨੂੰ ਸਕੂਲ ਦੇ ਨਾਟਕ ਵਿੱਚ ਬੋਲਣ ਵਾਲਾ ਰੋਲ ਮਿਲਿਆ ਹੈ।",
    spokenScript:
      "ਅਈਅਰ ਪਰਿਵਾਰ ਦੀ ਖ਼ਬਰ। ਕਵਿਨ ਨੇ ਦੱਸਿਆ ਕਿ ਉਸਨੂੰ ਸਕੂਲ ਦੇ ਨਾਟਕ ਵਿੱਚ ਰੋਲ ਮਿਲਿਆ ਹੈ ਅਤੇ ਉਹ ਆਪਣੀ ਪਹਿਲੀ ਲਾਈਨ ਪਾਟੀ ਨਾਲ ਅਭਿਆਸ ਕਰਨਾ ਚਾਹੁੰਦਾ ਹੈ।",
    certaintyNote: "ਨਾਟਕ ਦੀ ਤਾਰੀਖ਼ ਜਾਂ ਸਮਾਂ ਨਹੀਂ ਦਿੱਤਾ ਗਿਆ।",
  },
  "or-IN": {
    headline: "ସ୍କୁଲ ନାଟਕରେ କବିନକୁ କଥାବାର୍ତ୍ତା କରିବାର ଚରିତ୍ର ମିଳିଛି।",
    spokenScript:
      "ଆୟର ପରିବାର ଖବର। କବିନ କହିଛି ତାକୁ ସ୍କୁଲ ନାଟକରେ ଏକ ଚରିତ୍ର ମିଳିଛି ଏବଂ ସେ ନିଜର ପ୍ରଥମ ଧାଡ଼ି ପାଟିଙ୍କ ସହ ଅଭ୍ୟାସ କରିବାକୁ ଚାହୁଁଛି।",
    certaintyNote: "ନାଟକର ତାରିଖ ବା ସମୟ ଦିଆଯାଇନାହିଁ।",
  },
};

function createIyerNotes(): FamilyNote[] {
  const now = new Date();
  return [
    {
      id: IYER_NOTE_ID,
      familyId: IYER_FAMILY_ID,
      authorId: "rohan",
      recipientId: "dadi",
      authorName: "Kavin",
      locale: "en-IN",
      transcript: IYER_OPENING_TEXT,
      originalTranscript: IYER_OPENING_TEXT,
      edited: false,
      durationSec: 0,
      createdAt: now.toISOString(),
      isSample: true,
      source: "sample",
      summaryLine: "Got a speaking part; wants to practise first line.",
    },
  ];
}

function createIyerMemories(): YaadeinMemory[] {
  return [
    {
      id: IYER_MEMORY_ID,
      imageUrl: "/samples/play.webp",
      familyId: IYER_FAMILY_ID,
      kind: "photo",
      provenance: "sample",
      title: "School play programme",
      approvedText:
        "Folded theatre programme with a handwritten first line (fictional sample). Kavin got a speaking part and wants to practise his first line with Paati. Prepared fictional response — Paati says: “முதல் வசனத்தை எனக்குச் சொல்லிக் காட்டுவாயா?”",
      textChecked: true,
      pageLocale: "ta-IN",
      locale: "ta-IN",
      confirmedDate: null,
      confirmedPlace: "Hyderabad",
      storytellerId: "rohan",
      storytellerName: "Kavin",
      storytellerAvatar: "rohan",
      recipientId: "dadi",
      recipientName: "Paati",
      groundedQuestion: "பாட்டி, முதல் வசனத்தை உங்களிடம் சொல்லிப் பார்க்கலாமா?",
      resurfaceEnabled: false,
      hiddenForDate: null,
      savedAt: "2026-08-01T10:00:00.000Z",
      isSample: true,
      consentOwnerId: "rohan",
      consentAt: "2026-08-01T10:00:00.000Z",
    },
  ];
}

function createIyerEdition(locale: SupportedLocale): StoredEdition {
  const copy = IYER_BULLETIN_BY_LOCALE[locale] ?? IYER_BULLETIN_BY_LOCALE["en-IN"];
  return {
    id: `edition-iyer-${locale}`,
    familyId: IYER_FAMILY_ID,
    headline: copy.headline,
    spokenScript: copy.spokenScript,
    speaker: "Kavin",
    speakerId: "rohan",
    certainty: "question",
    certaintyNote: copy.certaintyNote,
    openDetail: "பாட்டி, முதல் வசனத்தை உங்களிடம் சொல்லிப் பார்க்கலாமா?",
    suggestedQuestion: "பாட்டி, முதல் வசனத்தை உங்களிடம் சொல்லிப் பார்க்கலாமா?",
    sourceIds: [IYER_NOTE_ID],
    languageCode: locale,
    sourceRevisions: [IYER_NOTE_ID],
    createdAt: new Date().toISOString(),
    isLiveModel: false,
    isLiveAudio: false,
  };
}

// ── Immutable Registry ──────────────────────────────────────────────────────

export const DEMO_FAMILIES: Record<DemoFamilyId, DemoFamilyConfig> = {
  "sharma-sandbox": {
    id: SANDBOX_FAMILY_ID,
    name: SANDBOX_FAMILY_NAME,
    nameByLocale: {
      "en-IN": "Sharma family",
      "hi-IN": "शर्मा परिवार",
      "bn-IN": "শর্মা পরিবার",
      "ta-IN": "சர்மா குடும்பம்",
      "te-IN": "శర్మ కుటుంబం",
      "kn-IN": "ಶರ್ಮಾ ಕುಟುಂಬ",
      "ml-IN": "ശർമ്മ കുടുംബം",
      "mr-IN": "शर्मा कुटुंब",
      "gu-IN": "શર્મા પરિવાર",
      "pa-IN": "ਸ਼ਰਮਾ ਪਰਿਵਾਰ",
      "or-IN": "ଶର୍ମା ପରିବାର",
    },
    cities: "Jaipur ↔ Bengaluru",
    nativeLanguagesLabel: "हिन्दी · English",
    primaryIndicLocale: "hi-IN",
    defaultViewer: "rohan",
    memberIds: ["rohan", "dadi", "anjali", "papa"],
    members: SHARMA_MEMBERS,
    memberAliases: {
      rohan: ["rohan", "रोहन"],
      dadi: ["dadi", "grandma", "grandmother", "दादी"],
      anjali: ["anjali", "अंजलि", "अंजली"],
      papa: ["papa", "dad", "father", "पापा"],
    },
    sceneClass: "apna-scene-sharma",
    themeVars: {
      "--primary": "#165846",
      "--primary-dark": "#0e3d30",
      "--sunlight": "#ffdb94",
      "--sunlight-soft": "#fff2d6",
      "--paper": "#fffaf1",
      "--paper-elevated": "#ffffff",
    },
    openingNoteId: "note-sample-rohan",
    story: {
      objectKind: "pickle",
      titleByLocale: {
        "en-IN": "Dadi’s mango pickle",
        "hi-IN": "दादी का आम का अचार",
        "bn-IN": "ঠাম্মার আমের আচার",
        "ta-IN": "பாட்டியின் மாங்காய் ஊறுகாய்",
      },
      questionByLocale: {
        "en-IN": "When does the masala go in?",
        "hi-IN": "दादी, मसाला कब डालना है?",
      },
      sourceActionByLocale: {
        "en-IN": "See recipe",
        "hi-IN": "रेसिपी देखें",
      },
      askActionByLocale: {
        "en-IN": "Ask Dadi",
        "hi-IN": "दादी से पूछें",
      },
      hook: "When does the masala go in?",
      targetContactId: "dadi",
      featuredMemoryId: createSamplePickleMemory().id,
      callsQuestion: "दादी, मसाला कब डालना है?",
      preparedReply: {
        id: "reply-sharma-dadi-prepared",
        authorId: "dadi",
        authorName: "Dadi",
        recipientId: "rohan",
        locale: "hi-IN",
        text: "तेल डालने से पहले आम बिल्कुल सूखे होने चाहिए। मसाला कब डालना है, वो अगली बार बताऊँगी।",
        label: "Prepared sample reply · not sent",
      },
    },
    createSeedNotes: createInitialSampleNotes,
    createSeedMemories: () => [createSamplePickleMemory()],
    createOpeningEdition: createLocalizedSampleEdition,
  },

  "chatterjee-sandbox": {
    id: CHATTERJEE_FAMILY_ID,
    name: "Chatterjee family",
    nameByLocale: {
      "en-IN": "Chatterjee family",
      "bn-IN": "চ্যাটার্জি পরিবার",
      "hi-IN": "चटर्जी परिवार",
      "ta-IN": "சாட்டர்ஜி குடும்பம்",
    },
    cities: "Kolkata ↔ Delhi",
    nativeLanguagesLabel: "বাংলা · English",
    primaryIndicLocale: "bn-IN",
    defaultViewer: "rohan",
    memberIds: ["rohan", "dadi"],
    members: CHATTERJEE_MEMBERS,
    memberAliases: {
      rohan: ["mili", "মিলি", "मिली"],
      dadi: ["ma", "maa", "mother", "মা", "माँ"],
    },
    sceneClass: "apna-scene-chatterjee",
    themeVars: {
      "--primary": "#284B63",
      "--primary-dark": "#1B3446",
      "--sunlight": "#F2CFC2",
      "--sunlight-soft": "#FBF0EC",
      "--paper": "#FCF9F4",
      "--paper-elevated": "#FFFFFF",
    },
    openingNoteId: CHATTERJEE_NOTE_ID,
    story: {
      objectKind: "tea",
      titleByLocale: {
        "en-IN": "Balcony evening tea",
        "bn-IN": "বারান্দার বিকেলের চা",
        "hi-IN": "बालकनी की शाम की चाय",
      },
      questionByLocale: {
        "en-IN": "What time shall we have tea on Thursday?",
        "bn-IN": "মা, বৃহস্পতিবার কটা নাগাদ চা খাব?",
      },
      sourceActionByLocale: {
        "en-IN": "See memory",
        "bn-IN": "স্মৃতি দেখুন",
        "hi-IN": "याद देखें",
      },
      askActionByLocale: {
        "en-IN": "Ask Ma",
        "bn-IN": "মাকে জিজ্ঞেস করো",
        "hi-IN": "माँ से पूछें",
      },
      hook: "Tea after Thursday’s exam",
      targetContactId: "dadi",
      featuredMemoryId: CHATTERJEE_MEMORY_ID,
      callsQuestion: "মা, বৃহস্পতিবার কটা নাগাদ চা খাব?",
      preparedReply: {
        id: "reply-chatterjee-ma-prepared",
        authorId: "dadi",
        authorName: "Ma",
        recipientId: "rohan",
        locale: "bn-IN",
        text: "বৃহস্পতিবার পরীক্ষা শেষ হলে ফোন করিস। একসঙ্গে চা খাব।",
        label: "Prepared sample reply · not sent",
      },
    },
    createSeedNotes: createChatterjeeNotes,
    createSeedMemories: createChatterjeeMemories,
    createOpeningEdition: createChatterjeeEdition,
  },

  "iyer-sandbox": {
    id: IYER_FAMILY_ID,
    name: "Iyer family",
    nameByLocale: {
      "en-IN": "Iyer family",
      "ta-IN": "ஐயர் குடும்பம்",
      "hi-IN": "अय्यर परिवार",
      "bn-IN": "আইয়ার পরিবার",
    },
    cities: "Chennai ↔ Hyderabad",
    nativeLanguagesLabel: "தமிழ் · English",
    primaryIndicLocale: "ta-IN",
    defaultViewer: "rohan",
    memberIds: ["rohan", "dadi"],
    members: IYER_MEMBERS,
    memberAliases: {
      rohan: ["kavin", "கவின்", "कविन"],
      dadi: ["paati", "pati", "grandma", "பாட்டி", "पाटी"],
    },
    sceneClass: "apna-scene-iyer",
    themeVars: {
      "--primary": "#59395C",
      "--primary-dark": "#382443",
      "--sunlight": "#FFDA93",
      "--sunlight-soft": "#FBEAD8",
      "--paper": "#FFFAF2",
      "--paper-elevated": "#FFFFFF",
    },
    openingNoteId: IYER_NOTE_ID,
    story: {
      objectKind: "programme",
      titleByLocale: {
        "en-IN": "School play programme",
        "ta-IN": "பள்ளி நாடகக் குறிப்பேடு",
        "hi-IN": "स्कूल नाटक का कार्यक्रम",
      },
      questionByLocale: {
        "en-IN": "Can I practise my first line with you?",
        "ta-IN": "பாட்டி, முதல் வசனத்தை உங்களிடம் சொல்லிப் பார்க்கலாமா?",
      },
      sourceActionByLocale: {
        "en-IN": "See programme",
        "ta-IN": "குறிப்பேட்டைப் பார்",
        "hi-IN": "कार्यक्रम देखें",
      },
      askActionByLocale: {
        "en-IN": "Ask Paati",
        "ta-IN": "பாட்டியிடம் கேள்",
        "hi-IN": "पाटी से पूछें",
      },
      hook: "Practise the first line",
      targetContactId: "dadi",
      featuredMemoryId: IYER_MEMORY_ID,
      callsQuestion: "பாட்டி, முதல் வசனத்தை உங்களிடம் சொல்லிப் பார்க்கலாமா?",
      preparedReply: {
        id: "reply-iyer-paati-prepared",
        authorId: "dadi",
        authorName: "Paati",
        recipientId: "rohan",
        locale: "ta-IN",
        text: "முதல் வசனத்தை எனக்குச் சொல்லிக் காட்டுவாயா?",
        label: "Prepared sample reply · not sent",
      },
    },
    createSeedNotes: createIyerNotes,
    createSeedMemories: createIyerMemories,
    createOpeningEdition: createIyerEdition,
  },
};

export const DEMO_FAMILY_LIST: readonly DemoFamilyConfig[] = DEMO_FAMILY_IDS.map(
  (id) => DEMO_FAMILIES[id]
);

export function isDemoFamilyId(raw: unknown): raw is DemoFamilyId {
  return typeof raw === "string" && (DEMO_FAMILY_IDS as readonly string[]).includes(raw);
}

export function getDemoFamily(id: DemoFamilyId): DemoFamilyConfig {
  return DEMO_FAMILIES[id] ?? DEMO_FAMILIES[DEFAULT_DEMO_FAMILY_ID];
}

export function getDemoFamilyName(id: DemoFamilyId, locale: SupportedLocale): string {
  const fam = getDemoFamily(id);
  return fam.nameByLocale[locale] ?? fam.name;
}

/**
 * Server-controlled availability gate for fictional demo households.
 * Defaults ON (`true`) for backward compatibility unless explicitly `"false"`.
 */
export function isDemoFamiliesEnabled(): boolean {
  return process.env.APNA_DEMO_FAMILIES_ENABLED !== "false";
}

/**
 * Validates referential integrity across all registered demo families:
 * unique IDs, member slot validity, note sender/recipient/family consistency,
 * and featured memory ownership.
 */
export function validateDemoRegistry(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const seenNoteIds = new Set<string>();
  const seenMemIds = new Set<string>();

  for (const fam of DEMO_FAMILY_LIST) {
    if (!fam.memberIds.includes(fam.defaultViewer)) {
      errors.push(`${fam.id}: defaultViewer not in memberIds`);
    }
    if (!fam.memberIds.includes(fam.story.targetContactId)) {
      errors.push(`${fam.id}: targetContactId not in memberIds`);
    }
    const notes = fam.createSeedNotes();
    for (const n of notes) {
      if (n.familyId !== fam.id) errors.push(`${fam.id}: note ${n.id} family mismatch`);
      if (seenNoteIds.has(n.id)) errors.push(`${fam.id}: duplicate note id ${n.id}`);
      seenNoteIds.add(n.id);
      if (!fam.memberIds.includes(n.authorId)) {
        errors.push(`${fam.id}: note ${n.id} author ${n.authorId} invalid`);
      }
      if (n.recipientId && !fam.memberIds.includes(n.recipientId)) {
        errors.push(`${fam.id}: note ${n.id} recipient ${n.recipientId} invalid`);
      }
    }
    const mems = fam.createSeedMemories();
    for (const m of mems) {
      if (m.familyId !== fam.id) errors.push(`${fam.id}: memory ${m.id} family mismatch`);
      if (seenMemIds.has(m.id)) errors.push(`${fam.id}: duplicate memory id ${m.id}`);
      seenMemIds.add(m.id);
    }
    if (!mems.some((m) => m.id === fam.story.featuredMemoryId)) {
      errors.push(`${fam.id}: featuredMemoryId ${fam.story.featuredMemoryId} missing`);
    }
  }
  return { ok: errors.length === 0, errors };
}
