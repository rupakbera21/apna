import type { ActorId, FamilyNote } from "./contracts";
import type { Home } from "./home-setup";
import type { CallReminder } from "./assistant-contracts";
import { incomingNotes } from "./ghar";
import {
  hasTentativeLanguage,
  hasNegationOrCancellation,
  selectViewerReminders,
} from "./assistant-selectors";

export const day = 86400000;
const ist = 19800000;
export function weekStart(now: number) {
  return Math.floor((now + ist) / day) * day - ist - 6 * day;
}
export function category(text: string): "check" | "event" | "question" | "news" {
  if (
    hasTentativeLanguage(text) ||
    hasNegationOrCancellation(text) ||
    /হয়তো|হয়তো|নিশ্চিত নয়|হলে|ஒருவேளை|இருக்கலாம்|(?:may|might|possibly|perhaps|not sure|cancelled|postponed)\b/i.test(
      text,
    )
  )
    return "check";
  if (
    /\b(birthday|wedding|anniversary|recital|school play|festival|graduation|sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b|जन्मदिन|शादी|सालगिरह|गुरुवार|शुक्रवार|বৃহস্পতিবার|জন্মদিন|নাটক|বিয়ে|பிறந்தநாள்|நாடகம்|திருமணம்|வியாழன்|જન્મદિવસ|ವರ್ಷೋತ್ಸವ|ಹುಟ್ಟುಹಬ್ಬ|పుట్టినరోజు|ജന്മദിനം|वाढदिवस|ਜਨਮਦਿਨ|ଜନ୍ମଦିନ/i.test(
      text,
    )
  )
    return "event";
  if (
    /[?？]|\b(call me|give me a call|can you|please call)\b|फोन कर|फ़ोन कर|ফোন কর|அழைப்பு|கூப்பிடு/i.test(
      text,
    )
  )
    return "question";
  return "news";
}
export function weekly(
  home: Home,
  viewer: ActorId,
  notes: FamilyNote[],
  reminders: CallReminder[],
  now: number,
  blocked: string | null,
) {
  const start = weekStart(now);
  const belongs = (id: ActorId) => home.memberIds.includes(id) && id !== viewer;
  const valid = (n: FamilyNote) =>
    n.familyId === home.id &&
    Date.parse(n.createdAt) >= start &&
    Date.parse(n.createdAt) <= now &&
    n.id !== blocked;
  const answered = new Set(
    notes
      .filter(
        (n) =>
          valid(n) && n.authorId === viewer && n.parentNoteId && n.recipientId,
      )
      .map((n) => JSON.stringify([n.parentNoteId, n.recipientId])),
  );
  const plans = home.memberIds.includes(viewer)
    ? selectViewerReminders(
        reminders.filter(
          (r) =>
            r.familyId === home.id &&
            belongs(r.contactId) &&
            r.sourceId !== blocked &&
            Number.isFinite(Date.parse(r.dueAtIso)),
        ),
        viewer,
        new Date(now),
      ).active
    : [];
  const items = incomingNotes(home, notes, viewer)
    .filter((n) => valid(n) && n.transcript.trim())
    .map((note) => {
      const kind = category(note.transcript);
      const replied = answered.has(JSON.stringify([note.id, note.authorId]));
      const pending = kind !== "news" && !replied;
      return {
        note,
        kind,
        replied,
        pending,
        plan: plans.find((r) => r.contactId === note.authorId),
      };
    })
    .sort(
      (a, b) =>
        Number(b.pending) - Number(a.pending) ||
        Date.parse(b.note.createdAt) - Date.parse(a.note.createdAt),
    );
  return { items, plans, start };
}
export type Week = ReturnType<typeof weekly>;
export function coworkDraft(week: Week, now: number, language: string) {
  const rows = week.items
    .filter((i) => i.pending)
    .slice(0, 12)
    .map(({ kind, note, plan }, index) => ({
      ref: "N" + (index + 1),
      topic: kind,
      daysAgo: Math.floor((now - Date.parse(note.createdAt)) / day),
      reminder: plan
        ? Date.parse(plan.dueAtIso) <= now
          ? "due"
          : "planned"
        : "none",
    }));
  return {
    rows,
    text: [
      "Help me plan a gentle family check-in this week. Write a short private briefing in " +
        language +
        ". Use only these anonymous categories. Keep references like N1. Group follow-ups, mention uncertainty, never assume an event is confirmed, and avoid duplicate reminders. Do not call, send, schedule, use tools or invent details.",
      JSON.stringify(rows),
      "End with one line containing only the single reference to review first, such as N1.",
    ].join("\n\n"),
  };
}
