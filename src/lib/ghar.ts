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
function greeting(home: Home, lang: SupportedLocale) {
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
    (n.id === home.openingNoteId && !n.edited
      ? home.createOpeningEdition(lang)
      : reviewedEdition(n))
  );
}
