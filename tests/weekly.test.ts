import { it, expect } from "vitest";
import { weekly, category, weekStart, coworkDraft } from "@/lib/weekly";
import { getDemoFamily } from "@/lib/demo-families";
import { homeNotes } from "@/lib/ghar";
import type { CallReminder } from "@/lib/assistant-contracts";
const home = getDemoFamily("sharma-sandbox");
const now = Date.parse("2026-12-28T10:00:00Z");
const note = {
  ...homeNotes(home)[0],
  createdAt: new Date(now).toISOString(),
  transcript: "Can you call me? SECRET_CANARY",
};
const week = (
  notes = [note],
  blocked: string | null = null,
  plans: CallReminder[] = [],
) => weekly(home, "rohan", notes, plans, now, blocked);
it("uses seven calendar days in India and excludes future notes", () => {
  const start = weekStart(now);
  expect(new Date(start).toISOString()).toBe("2026-12-21T18:30:00.000Z");
  expect(
    week(
      [start - 1, start, now + 1].map((t) => ({
        ...note,
        createdAt: new Date(t).toISOString(),
      })),
    ).items,
  ).toHaveLength(1);
});
it("excludes self, foreign, suppressed and other recipients", () => {
  expect(
    week([
      { ...note, authorId: "rohan" },
      { ...note, familyId: "iyer-sandbox" },
      { ...note, recipientId: "papa" },
    ]).items,
  ).toHaveLength(0);
  expect(week([note], note.id).items).toHaveLength(0);
});
it("requires a linked reply to the original sender", () => {
  const answer = {
    ...note,
    id: "response",
    parentNoteId: note.id,
    authorId: "rohan" as const,
    recipientId: "dadi" as const,
  };
  expect(week([note, answer]).items[0].replied).toBe(true);
  expect(
    week([note, { ...answer, recipientId: "papa" }]).items[0].pending,
  ).toBe(true);
});
it("distinguishes uncertain plans and events", () => {
  expect(category("I might visit on Friday")).toBe("check");
  expect(category("Birthday on Friday")).toBe("event");
  expect(category("বৃহস্পতিবার চা খাবি?")).toBe("event");
  expect(category("பிறந்தநாள்")).toBe("event");
});
it("keeps only the viewer's active reminders, earliest first", () => {
  const plan = {
    familyId: home.id,
    ownerId: "rohan",
    contactId: "dadi",
    state: "confirmed",
    sourceId: note.id,
    dueAtIso: new Date(now).toISOString(),
  } as CallReminder;
  const plans: CallReminder[] = [
    plan,
    { ...plan, ownerId: "papa" },
    { ...plan, familyId: "iyer-sandbox" },
    { ...plan, state: "completed" },
    { ...plan, dueAtIso: new Date(now - 100).toISOString(), state: "snoozed" },
  ];
  const result = week([note], null, plans);
  expect(result.plans).toHaveLength(2);
  expect(result.items[0].plan?.state).toBe("snoozed");
  expect(week([note], note.id, plans).plans).toHaveLength(0);
});
it("keeps content and identifiers out of Cowork tasks", () => {
  const draft = coworkDraft(week(), now, "English");
  expect(draft.rows).toEqual([
    { ref: "N1", topic: "question", daysAgo: 0, reminder: "none" },
  ]);
  expect(draft.text).not.toMatch(
    /SECRET_CANARY|Sharma|rohan|dadi|hello|call me/i,
  );
});
it("renders an incoming item for each household persona without mixing households", () => {
  for (const id of [
    "sharma-sandbox",
    "iyer-sandbox",
    "chatterjee-sandbox",
  ] as const) {
    const h = getDemoFamily(id);
    for (const viewer of h.memberIds) {
      const data = weekly(
        h,
        viewer,
        homeNotes(h),
        [],
        Date.now() + 86400000,
        null,
      );
      expect(data.items.length).toBeGreaterThan(0);
      expect(
        data.items.every(
          (i) => i.note.authorId !== viewer && i.note.familyId === id,
        ),
      ).toBe(true);
    }
  }
});
