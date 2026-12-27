import type { Portrait } from "@/components/FamilyAvatar";
import type { FamilyNote, SupportedLocale } from "./contracts";
import {
  DEMO_FAMILIES,
  type DemoFamilyConfig,
  type DemoFamilyId,
} from "./demo-families";
import { getLanguageMeta } from "./languages";

export type HomeId = DemoFamilyId | `local-${string}`;
export type Home = Omit<DemoFamilyConfig, "id"> & { id: HomeId };
export interface HomeInput {
  name: string;
  me: string;
  other: string;
  language: SupportedLocale;
  receiver: SupportedLocale;
  selfPortrait: Portrait;
  otherPortrait: Portrait;
  simple: boolean;
  palette: SupportedLocale;
}
export const themes: Record<
  SupportedLocale,
  [string, string, string, string, DemoFamilyConfig["sceneClass"]]
> = {
  "hi-IN": ["Marigold", "#165846", "#ffdb94", "#fffaf1", "apna-scene-sharma"],
  "bn-IN": [
    "Monsoon",
    "#254965",
    "#ffcbb2",
    "#fff9f3",
    "apna-scene-chatterjee",
  ],
  "ta-IN": ["Jasmine", "#59395c", "#ffda93", "#fffaf2", "apna-scene-iyer"],
  "te-IN": ["Tamarind", "#843f32", "#ffdfab", "#fff7eb", "apna-scene-sharma"],
  "kn-IN": ["Sandalwood", "#51412b", "#ffda94", "#fffaf0", "apna-scene-iyer"],
  "ml-IN": [
    "Backwaters",
    "#0d5053",
    "#b9e9c9",
    "#f7fcf9",
    "apna-scene-chatterjee",
  ],
  "mr-IN": [
    "Bougainvillea",
    "#722f4b",
    "#ffdbbd",
    "#fff8f6",
    "apna-scene-sharma",
  ],
  "gu-IN": ["Indigo", "#383d70", "#ffc79e", "#faf9ff", "apna-scene-sharma"],
  "pa-IN": [
    "Mustard fields",
    "#435126",
    "#ffe58d",
    "#fffdf1",
    "apna-scene-iyer",
  ],
  "or-IN": ["Lagoon", "#295873", "#ffddb9", "#f8fcfc", "apna-scene-chatterjee"],
  "en-IN": ["Dusk", "#364958", "#ffdda8", "#fffbf6", "apna-scene-iyer"],
};
const tea: Record<SupportedLocale, string> = {
  "hi-IN": "आज चाय पर कब बात करें?",
  "bn-IN": "আজ চা খেতে খেতে কখন কথা বলব?",
  "ta-IN": "இன்று தேநீர் அருந்தும்போது எப்போது பேசலாம்?",
  "te-IN": "ఈ రోజు టీ తాగుతూ ఎప్పుడు మాట్లాడుకుందాం?",
  "kn-IN": "ಇಂದು ಚಹಾ ಕುಡಿಯುತ್ತಾ ಯಾವಾಗ ಮಾತಾಡೋಣ?",
  "ml-IN": "ഇന്ന് ചായ കുടിച്ചുകൊണ്ട് എപ്പോൾ സംസാരിക്കാം?",
  "mr-IN": "आज चहा घेताना कधी बोलूया?",
  "gu-IN": "આજે ચા પીતાં ક્યારે વાત કરીએ?",
  "pa-IN": "ਅੱਜ ਚਾਹ ਪੀਂਦਿਆਂ ਕਦੋਂ ਗੱਲ ਕਰੀਏ?",
  "or-IN": "ଆଜି ଚା ପିଇବା ବେଳେ କେତେବେଳେ କଥା ହେବା?",
  "en-IN": "When can we talk over tea today?",
};

export function makeHome(input: HomeInput, uuid: string): Home {
  const { language, receiver, palette, selfPortrait, otherPortrait, simple } =
    input;
  const [name, me, other] = [input.name, input.me, input.other].map((t) =>
    t.trim().normalize(),
  );
  if (
    !name ||
    !me ||
    !other ||
    me.toLowerCase() === other.toLowerCase() ||
    selfPortrait === otherPortrait
  )
    throw Error("Choose two distinct people");
  const base = DEMO_FAMILIES["chatterjee-sandbox"];
  const id: HomeId = `local-${uuid}`,
    noteId = id + "-note",
    memoryId = id + "-tea";
  const [theme, primary, sun, paper, sceneClass] = themes[palette];
  const meProfile = {
    ...base.members.rohan,
    name: me,
    hindiName: me,
    role: "Member",
    portrait: selfPortrait,
    locale: language,
  };
  const otherProfile = {
    ...base.members.dadi,
    name: other,
    hindiName: other,
    role: "Member",
    portrait: otherPortrait,
    locale: receiver,
    simpleView: simple,
  };
  const q = tea[language],
    date = new Date().toISOString();
  const note: FamilyNote = {
    id: noteId,
    familyId: id,
    authorId: "rohan",
    authorName: me,
    recipientId: "dadi",
    locale: language,
    transcript: q,
    originalTranscript: q,
    edited: false,
    durationSec: 0,
    createdAt: date,
    isSample: true,
    source: "sample",
    summaryLine: q,
  };
  return {
    ...base,
    id,
    name,
    nameByLocale: { "en-IN": name },
    cities: theme,
    nativeLanguagesLabel: [
      ...new Set(
        [language, receiver].map((l) => getLanguageMeta(l).nativeName),
      ),
    ].join(" · "),
    primaryIndicLocale: language,
    sceneClass,
    openingNoteId: noteId,
    members: {
      rohan: meProfile,
      dadi: otherProfile,
      anjali: meProfile,
      papa: otherProfile,
    },
    memberAliases: { rohan: [me], dadi: [other] },
    themeVars: {
      "--primary": primary,
      "--primary-dark": primary,
      "--paper": paper,
      "--paper-elevated": "#fff",
      "--sunlight": sun,
      "--sunlight-soft": paper,
    },
    story: {
      ...base.story,
      featuredMemoryId: memoryId,
      hook: q,
      titleByLocale: { "en-IN": "Our tea break" },
      questionByLocale: { "en-IN": q },
      sourceActionByLocale: { "en-IN": "View story" },
      askActionByLocale: { "en-IN": "Ask " + other },
      callsQuestion: q,
      preparedReply: {
        id: id + "-reply",
        authorId: "dadi",
        authorName: other,
        recipientId: "rohan",
        locale: receiver,
        text: tea[receiver],
        label: "Example",
      },
    },
    createSeedNotes: () => [{ ...note }],
    createSeedMemories: () => [
      {
        id: memoryId,
        familyId: id,
        kind: "voice",
        provenance: "sample",
        title: "Our tea break",
        approvedText: q,
        pageLocale: language,
        confirmedDate: null,
        textChecked: true,
        locale: language,
        storytellerId: "rohan",
        storytellerName: me,
        storytellerAvatar: "rohan",
        recipientId: "dadi",
        recipientName: other,
        groundedQuestion: q,
        resurfaceEnabled: false,
        savedAt: date,
        isSample: true,
        consentOwnerId: "rohan",
        consentAt: date,
      },
    ],
    createOpeningEdition: (l) => ({
      id: "edition-sample-" + id + l,
      familyId: id,
      headline: tea[l],
      spokenScript: tea[l],
      speaker: me,
      speakerId: "rohan",
      certainty: "question",
      sourceIds: [noteId],
      sourceRevisions: [noteId],
      languageCode: l,
      createdAt: date,
      isLiveModel: false,
      isLiveAudio: false,
    }),
  };
}
