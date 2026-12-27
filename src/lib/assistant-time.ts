import { type SupportedLocale } from "./languages";

export const IST_TIMEZONE = "Asia/Kolkata";
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const DEVANAGARI_DIGITS: Record<string, string> = {
  "०": "0",
  "१": "1",
  "२": "2",
  "३": "3",
  "४": "4",
  "५": "5",
  "६": "6",
  "७": "7",
  "८": "8",
  "९": "9",
};

const HINDI_HOUR_WORDS: Record<string, number> = {
  एक: 1,
  दो: 2,
  तीन: 3,
  चार: 4,
  पाँच: 5,
  पांच: 5,
  छह: 6,
  सात: 7,
  आठ: 8,
  नौ: 9,
  दस: 10,
  ग्यारह: 11,
  बारह: 12,
};

export function normalizeDevanagariDigits(input: string): string {
  return input.replace(/[०-९]/g, (d) => DEVANAGARI_DIGITS[d] ?? d);
}

/**
 * Returns local IST calendar date parts for a given UTC Date.
 */
export function getIstParts(date: Date): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
} {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  return {
    year: ist.getUTCFullYear(),
    month: ist.getUTCMonth() + 1,
    day: ist.getUTCDate(),
    hour: ist.getUTCHours(),
    minute: ist.getUTCMinutes(),
  };
}

/**
 * Adds a whole number of calendar days in Asia/Kolkata, correctly rolling over
 * month ends, year ends (e.g. 2026-12-31 -> 2027-01-01), and leap days.
 */
export function addIstDays(
  year: number,
  month: number,
  day: number,
  offsetDays: number
): { year: number; month: number; day: number } {
  const rolled = new Date(Date.UTC(year, month - 1, day + offsetDays));
  return {
    year: rolled.getUTCFullYear(),
    month: rolled.getUTCMonth() + 1,
    day: rolled.getUTCDate(),
  };
}

/**
 * Builds a UTC Date representing the given IST wall-clock date/time using
 * shared calendar rollover when offsetDays is provided.
 * Returns null for invalid/rollover dates (e.g. Feb 30).
 */
export function buildIstDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number
): Date | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  const check = new Date(Date.UTC(year, month - 1, day, hour, minute));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return new Date(check.getTime() - IST_OFFSET_MS);
}

/**
 * Builds a UTC Date for `offsetDays` after `anchor` in IST at the given wall-clock hour/minute.
 * Safe across month end, year end, leap day, and any browser timezone.
 */
export function buildIstPresetDate(
  anchor: Date,
  offsetDays: number,
  hour: number,
  minute: number = 0
): Date | null {
  if (Number.isNaN(anchor.getTime())) return null;
  const base = getIstParts(anchor);
  const next = addIstDays(base.year, base.month, base.day, offsetDays);
  return buildIstDate(next.year, next.month, next.day, hour, minute);
}

/**
 * Strictly parses an HTML datetime-local value (`YYYY-MM-DDTHH:mm`) as IST wall-clock time.
 * Rejects malformed strings, impossible calendar dates (e.g. 2026-02-30), and invalid hours.
 */
export function parseCustomIstDateTime(value: string): Date | null {
  const m = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m;
  return buildIstDate(Number(y), Number(mo), Number(d), Number(h), Number(mi));
}

/**
 * Formats a UTC ISO timestamp as `YYYY-MM-DDTHH:mm` in Asia/Kolkata for `<input type="datetime-local">`.
 */
export function toIstDateTimeLocalValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = getIstParts(d);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

export interface ParsedTimeProposal {
  dueAtIso: string | null;
  rawPhrase: string | null;
  needsClarification: boolean;
  reason?: string;
}

/**
 * Deterministic relative-time parser anchored to the approved source's
 * createdAt timestamp in Asia/Kolkata. Never guesses ambiguous hours or
 * turns past/contradictory phrases into confirmed tasks.
 */
export function parseRelativeTimeInIst(
  text: string,
  anchorIso: string,
  now: Date = new Date()
): ParsedTimeProposal {
  const anchor = new Date(anchorIso);
  if (Number.isNaN(anchor.getTime())) {
    return { dueAtIso: null, rawPhrase: null, needsClarification: true, reason: "Invalid anchor date." };
  }

  const normalized = normalizeDevanagariDigits(text).replace(/[\u2018\u2019]/g, "'");
  const lower = normalized.toLowerCase();

  // Check negation / cancellation first — never propose a reminder time
  if (
    /\b(won't|will not|can't|cannot|not calling|cancel|cancelled|canceled)\b/i.test(lower) ||
    /नहीं कर पाऊँ|नहीं करूँग|रद्द/.test(normalized)
  ) {
    return { dueAtIso: null, rawPhrase: null, needsClarification: false, reason: "Negated or cancelled." };
  }

  let dayOffset: number | null = null;
  let dayPhrase = "";

  if (/\btomorrow\b/i.test(lower)) {
    dayOffset = 1;
    dayPhrase = "tomorrow";
  } else if (/\btoday\b|\btonight\b|\bthis evening\b/i.test(lower)) {
    dayOffset = 0;
    dayPhrase = lower.match(/\b(tonight|this evening|today)\b/i)?.[0] ?? "today";
  } else if (/कल/.test(normalized)) {
    // Distinguish past vs future tense for "कल"
    if (/करूँगा|करूंगी|करेंगे|बताऊँगा|बताऊँगी|बात होगी|फ़ोन करूँ/.test(normalized)) {
      dayOffset = 1;
      dayPhrase = "कल";
    } else if (/गया था|गई थी|मिला था|मिली थी|हुआ था|की थी/.test(normalized)) {
      return { dueAtIso: null, rawPhrase: "कल", needsClarification: true, reason: "Past tense कल." };
    } else {
      return { dueAtIso: null, rawPhrase: "कल", needsClarification: true, reason: "Ambiguous कल." };
    }
  }

  if (dayOffset === null) {
    return { dueAtIso: null, rawPhrase: null, needsClarification: true, reason: "No explicit day." };
  }

  // Strip explicitly negated clock times FIRST so "not at 4 pm but at 7 pm"
  // is not misclassified as an alternative or resolved to 4 pm.
  const timeText = lower.replace(
    /\bnot\s+(?:at\s+)?\d{1,2}(?::\d{2})?\s*(?:am|pm)?\b/gi,
    " "
  );
  const hiTimeText = normalized.replace(
    /(?:सुबह|दोपहर|शाम|रात)?\s*\d{1,2}(?::\d{2})?\s*बजे\s*नहीं/g,
    " "
  );

  // Reject alternative clock times like "4 pm or 7 pm", "4 pm or at 7 pm", "4 or 7 pm", "4 या 7 बजे"
  if (
    /\b\d{1,2}(?::\d{2})?\s*(?:am|pm)?\s*(?:or|\/)\s*(?:at\s+)?\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/i.test(timeText) ||
    /\d{1,2}(?::\d{2})?\s*(?:बजे\s*)?(?:या|अथवा)\s*\d{1,2}(?::\d{2})?\s*बजे/.test(hiTimeText)
  ) {
    return {
      dueAtIso: null,
      rawPhrase: dayPhrase,
      needsClarification: true,
      reason: "Multiple alternative times mentioned.",
    };
  }

  let hour: number | null = null;
  let minute = 0;
  let timePhrase = "";

  const enTime = timeText.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  const hiDigitTime = hiTimeText.match(/(सुबह|दोपहर|शाम|रात)?\s*(\d{1,2})(?::(\d{2}))?\s*बजे/);
  const hiWordMatch = hiTimeText.match(
    /(सुबह|दोपहर|शाम|रात)\s*(एक|दो|तीन|चार|पाँच|पांच|छह|सात|आठ|नौ|दस|ग्यारह|बारह)\s*बजे/
  );

  if (enTime) {
    let h = Number(enTime[1]);
    const m = enTime[2] ? Number(enTime[2]) : 0;
    const ampm = enTime[3].toLowerCase();
    if (h < 1 || h > 12 || m > 59) {
      return { dueAtIso: null, rawPhrase: enTime[0], needsClarification: true, reason: "Invalid clock time." };
    }
    if (ampm === "pm" && h !== 12) h += 12;
    if (ampm === "am" && h === 12) h = 0;
    hour = h;
    minute = m;
    timePhrase = enTime[0];
  } else if (hiWordMatch) {
    const period = hiWordMatch[1];
    let h = HINDI_HOUR_WORDS[hiWordMatch[2]];
    if ((period === "शाम" || period === "रात") && h < 12) h += 12;
    if (period === "दोपहर" && h < 12 && h !== 12) h = h <= 5 ? h + 12 : h;
    if (period === "सुबह" && h === 12) h = 0;
    hour = h;
    timePhrase = hiWordMatch[0];
  } else if (hiDigitTime && hiDigitTime[1]) {
    const period = hiDigitTime[1];
    let h = Number(hiDigitTime[2]);
    const m = hiDigitTime[3] ? Number(hiDigitTime[3]) : 0;
    if (h < 1 || h > 12 || m > 59) {
      return { dueAtIso: null, rawPhrase: hiDigitTime[0], needsClarification: true };
    }
    if ((period === "शाम" || period === "रात") && h < 12) h += 12;
    if (period === "दोपहर" && h < 12 && h <= 5) h += 12;
    if (period === "सुबह" && h === 12) h = 0;
    hour = h;
    minute = m;
    timePhrase = hiDigitTime[0];
  }

  if (hour === null) {
    return {
      dueAtIso: null,
      rawPhrase: dayPhrase,
      needsClarification: true,
      reason: "Ambiguous hour.",
    };
  }

  const candidateBase = buildIstPresetDate(anchor, dayOffset, hour, minute);
  if (!candidateBase) {
    return {
      dueAtIso: null,
      rawPhrase: `${dayPhrase} ${timePhrase}`.trim(),
      needsClarification: true,
      reason: "Invalid resolved date.",
    };
  }

  if (candidateBase.getTime() <= now.getTime()) {
    return {
      dueAtIso: null,
      rawPhrase: `${dayPhrase} ${timePhrase}`.trim(),
      needsClarification: true,
      reason: "Resolved time is already in the past.",
    };
  }

  return {
    dueAtIso: candidateBase.toISOString(),
    rawPhrase: `${dayPhrase} ${timePhrase}`.trim(),
    needsClarification: false,
  };
}

export function formatIstReminderLabel(dueAtIso: string, locale: SupportedLocale): string {
  const d = new Date(dueAtIso);
  if (Number.isNaN(d.getTime())) return "";
  const formatted = new Intl.DateTimeFormat(locale === "hi-IN" ? "hi-IN" : "en-IN", {
    timeZone: IST_TIMEZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d);
  return `${formatted} IST`;
}

function toIcsUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcsText(val: string): string {
  return val.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/**
 * Builds a privacy-preserving RFC 5545 `.ics` file for a confirmed reminder.
 * Intentionally omits transcripts, phone numbers, and private URLs.
 */
export function buildReminderIcs(options: {
  uid: string;
  dueAtIso: string;
  durationMinutes?: number;
  summary?: string;
}): string {
  const start = new Date(options.dueAtIso);
  if (Number.isNaN(start.getTime())) {
    throw new Error("Invalid reminder timestamp");
  }
  const end = new Date(start.getTime() + (options.durationMinutes ?? 15) * 60_000);
  const now = new Date();
  const summary = escapeIcsText(options.summary ?? "Call home");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//APNA//Family Call Reminder//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${escapeIcsText(options.uid)}@apna.local`,
    `DTSTAMP:${toIcsUtc(now)}`,
    `DTSTART:${toIcsUtc(start)}`,
    `DTEND:${toIcsUtc(end)}`,
    `SUMMARY:${summary}`,
    "DESCRIPTION:Scheduled call reminder from APNA.",
    "BEGIN:VALARM",
    "TRIGGER:-PT5M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${summary}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];
  return lines.join("\r\n");
}
