import type { FamilyMember, FamilyNote, StoredEdition } from "./contracts";

export const SANDBOX_FAMILY_ID = "sharma-sandbox";
export const SANDBOX_FAMILY_NAME = "Sharma family";

export const SHARMA_MEMBERS: Record<FamilyMember["id"], FamilyMember> = {
  rohan: {
    id: "rohan",
    name: "Rohan",
    hindiName: "रोहन",
    role: "Grandson · Bengaluru",
    locale: "en-IN",
    simpleView: false,
    avatarBg: "#F3D999",
    skinTone: "#B67A51",
    shirtColor: "#1F5D4E",
    hairStyle: "short",
  },
  dadi: {
    id: "dadi",
    name: "Dadi",
    hindiName: "दादी",
    role: "Grandmother · Jaipur",
    locale: "hi-IN",
    simpleView: true,
    avatarBg: "#F1D5BD",
    skinTone: "#BA8159",
    shirtColor: "#A63B25",
    hairStyle: "bun",
  },
  anjali: {
    id: "anjali",
    name: "Anjali",
    hindiName: "अंजलि",
    role: "Sister · Delhi",
    locale: "en-IN",
    simpleView: false,
    avatarBg: "#D8E1CC",
    skinTone: "#C5895F",
    shirtColor: "#C15A38",
    hairStyle: "ponytail",
  },
  papa: {
    id: "papa",
    name: "Papa",
    hindiName: "पापा",
    role: "Father · Jaipur",
    locale: "en-IN",
    simpleView: false,
    avatarBg: "#CBE0DC",
    skinTone: "#9C6540",
    shirtColor: "#CA8D2A",
    hairStyle: "mustache",
  },
};

export const REFERENCE_ROHAN_NOTE =
  "Dadi, I might come home on Friday. My ticket isn’t confirmed yet. Can we make your mango pickle together?";

export const REFERENCE_INTERVIEW_NOTE =
  "Papa, my interview moved from Monday to Wednesday. I will tell you how it went.";

export function createInitialSampleNotes(): FamilyNote[] {
  const now = new Date();
  const anjaliTime = new Date(now);
  anjaliTime.setHours(8, 10, 0, 0);
  const papaTime = new Date(now);
  papaTime.setDate(papaTime.getDate() - 1);
  papaTime.setHours(18, 25, 0, 0);

  return [
    {
      id: "note-sample-rohan",
      familyId: SANDBOX_FAMILY_ID,
      authorId: "rohan",
      authorName: "Rohan",
      locale: "en-IN",
      transcript: REFERENCE_ROHAN_NOTE,
      originalTranscript: REFERENCE_ROHAN_NOTE,
      edited: false,
      durationSec: 12,
      createdAt: now.toISOString(),
      isSample: true,
      source: "sample",
      summaryLine: "Might visit Friday; ticket still pending.",
    },
    {
      id: "note-sample-anjali",
      familyId: SANDBOX_FAMILY_ID,
      authorId: "anjali",
      authorName: "Anjali",
      locale: "en-IN",
      transcript: "I found Dadi’s old ceramic pickle jar on the top shelf. It is clean and ready.",
      originalTranscript:
        "I found Dadi’s old ceramic pickle jar on the top shelf. It is clean and ready.",
      edited: false,
      durationSec: 9,
      createdAt: anjaliTime.toISOString(),
      isSample: true,
      source: "sample",
      summaryLine: "I found Dadi’s old pickle jar.",
    },
    {
      id: "note-sample-papa",
      familyId: SANDBOX_FAMILY_ID,
      authorId: "papa",
      authorName: "Papa",
      locale: "en-IN",
      transcript: "Brought fresh raw mangoes from the morning market for the pickle.",
      originalTranscript: "Brought fresh raw mangoes from the morning market for the pickle.",
      edited: false,
      durationSec: 8,
      createdAt: papaTime.toISOString(),
      isSample: true,
      source: "sample",
      summaryLine: "Fresh mangoes from the market.",
    },
  ];
}

export function createInitialSampleEdition(): StoredEdition {
  return {
    id: "edition-sample-01",
    familyId: SANDBOX_FAMILY_ID,
    headline: "Rohan might come home on Friday.",
    spokenScript:
      "Namaste from Ghar ki khabar. Rohan says he might come home on Friday, though his ticket isn’t confirmed yet. He wants to make Dadi’s mango pickle together. Anjali found the old pickle jar, and Papa brought fresh mangoes from the market.",
    speaker: "Rohan",
    certainty: "tentative",
    certaintyNote: "“Might” stays in the bulletin. The ticket is still pending.",
    openDetail: "When does the masala go in the mango pickle?",
    suggestedQuestion: "When does the masala go in the mango pickle?",
    sourceIds: ["note-sample-rohan", "note-sample-anjali", "note-sample-papa"],
    languageCode: "en-IN",
    sourceRevisions: ["note-sample-rohan"],
    createdAt: new Date().toISOString(),
    isLiveModel: false,
    isLiveAudio: false,
  };
}

export function formatDisplayDate(date: Date = new Date()): string {
  return date
    .toLocaleDateString("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "Asia/Kolkata",
    })
    .toUpperCase();
}

export function formatRelativeNoteTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Today";
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return date
      .toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Kolkata",
      })
      .toLowerCase();
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  if (isYesterday) return "Yesterday";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function getTimeAwareGreeting(
  name: string,
  hindiName: string,
  locale: "en-IN" | "hi-IN",
  date: Date = new Date()
): string {
  const hour = date.getHours();
  if (locale === "hi-IN") {
    if (hour >= 4 && hour < 12) return `सुप्रभात ${hindiName}`;
    if (hour >= 12 && hour < 17) return `नमस्ते ${hindiName}`;
    return `शुभ संध्या ${hindiName}`;
  }
  if (hour >= 4 && hour < 12) return `Good morning, ${name}`;
  if (hour >= 12 && hour < 17) return `Good afternoon, ${name}`;
  return `Good evening, ${name}`;
}
