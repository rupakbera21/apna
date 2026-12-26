import { SANDBOX_FAMILY_ID } from "./sample-data";
import type { YaadeinMemory } from "./yaadein-contracts";
import {
  ALLOWED_IMAGE_MIMES,
  MAX_INCOMING_IMAGE_BYTES,
  SAMPLE_PICKLE_MEMORY_ID,
} from "./yaadein-contracts";

export const DEFAULT_FAMILY_TIMEZONE = "Asia/Kolkata";

/**
 * Formats a JS Date as a local calendar date key `YYYY-MM-DD` inside the
 * given IANA timezone (default: Asia/Kolkata).
 */
export function getLocalDateKey(
  now: Date = new Date(),
  timezone: string = DEFAULT_FAMILY_TIMEZONE
): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

/**
 * Strict "On this day" date-only check:
 * - Only matches an explicit family-confirmed YYYY-MM-DD date.
 * - Requires an EARLIER calendar year (year < currentYear).
 * - Matches exact month and day in the family timezone.
 * - Feb 29 only matches Feb 29 in leap years (never fakes Feb 28 or Mar 1).
 */
export function isOnThisDay(
  confirmedDate: string | null | undefined,
  now: Date = new Date(),
  timezone: string = DEFAULT_FAMILY_TIMEZONE
): boolean {
  if (!confirmedDate || !/^\d{4}-\d{2}-\d{2}$/.test(confirmedDate)) {
    return false;
  }
  const [yStr, mStr, dStr] = confirmedDate.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) {
    return false;
  }
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;

  const todayKey = getLocalDateKey(now, timezone);
  const [cyStr, cmStr, cdStr] = todayKey.split("-");
  const cy = Number(cyStr);
  const cm = Number(cmStr);
  const cd = Number(cdStr);

  if (y >= cy) return false;
  return m === cm && d === cd;
}

export function canViewMemory(memory: YaadeinMemory, viewerId: string): boolean {
  if (!viewerId || memory.revokedAt) return false;
  if (memory.isSample) return true;
  if (memory.storytellerId === viewerId || memory.consentOwnerId === viewerId) return true;
  if (memory.recipientId !== null && memory.recipientId === viewerId) return true;
  return false;
}

export function canRemoveMemory(memory: YaadeinMemory, viewerId: string): boolean {
  if (!viewerId) return false;
  if (memory.isSample) return true;
  return memory.storytellerId === viewerId || memory.consentOwnerId === viewerId;
}

/**
 * Returns at most ONE authorised "On this day" memory matching the exact
 * local calendar month/day from an earlier year.
 */
export function getOnThisDayCandidate(
  memories: readonly YaadeinMemory[],
  viewerId: string,
  now: Date = new Date(),
  timezone: string = DEFAULT_FAMILY_TIMEZONE
): YaadeinMemory | null {
  const todayKey = getLocalDateKey(now, timezone);
  const eligible = memories.filter(
    (m) =>
      canViewMemory(m, viewerId) &&
      m.resurfaceEnabled &&
      m.hiddenForDate !== todayKey &&
      isOnThisDay(m.confirmedDate, now, timezone)
  );
  if (eligible.length === 0) return null;
  eligible.sort((a, b) => (a.confirmedDate ?? "").localeCompare(b.confirmedDate ?? ""));
  return eligible[0];
}

/**
 * Filters authorised memories and applies lightweight local search across
 * confirmed title, storyteller, confirmed date, place, and approved text.
 */
export function filterYaadeinMemories(
  memories: readonly YaadeinMemory[],
  viewerId: string,
  rawQuery: string
): YaadeinMemory[] {
  const authorised = memories.filter((m) => canViewMemory(m, viewerId));
  const query = rawQuery.trim().toLowerCase();
  if (!query) return authorised;

  return authorised.filter((m) => {
    const haystack = [
      m.title,
      m.storytellerName,
      m.confirmedDate ?? "",
      m.confirmedPlace ?? "",
      m.occasion ?? "",
      m.approvedText,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });
}

/**
 * Validates raw uploaded image bytes/type before preprocessing.
 */
export function validateImageSignature(bytes: Uint8Array): "image/jpeg" | "image/png" | null {
  if (bytes.length < 8) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  return null;
}

export function validateIncomingImageFile(file: { type: string; size: number; name?: string }): {
  ok: boolean;
  error?: string;
} {
  const lowerName = (file.name ?? "").toLowerCase();
  if (file.type === "image/heic" || file.type === "image/heif" || lowerName.endsWith(".heic") || lowerName.endsWith(".heif")) {
    return {
      ok: false,
      error: "HEIC photos aren’t supported yet. Please choose a JPEG or PNG photo.",
    };
  }
  if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
    return {
      ok: false,
      error: "Please choose a static JPEG or PNG image.",
    };
  }
  if (file.size <= 0) {
    return {
      ok: false,
      error: "That image appears to be empty. Please choose another file.",
    };
  }
  if (file.size > MAX_INCOMING_IMAGE_BYTES) {
    return {
      ok: false,
      error: "That image is too large (max 10 MB). Please choose a smaller photo.",
    };
  }
  return { ok: true };
}

/**
 * Splits longer Virasat pages into bounded paragraph chunks for ordered
 * Bulbul narration without silently truncating text.
 */
export function chunkTextForNarration(text: string, maxChars: number = 420): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const paragraphs = clean.split(/\n{1,}/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current = "";

  for (const para of paragraphs) {
    if (!current) {
      if (para.length <= maxChars) {
        current = para;
      } else {
        // Hard-split oversized paragraph on sentence boundaries or whitespace
        // without exceeding maxChars (handles cut + 1 boundary cleanly).
        let rest = para;
        while (rest.length > maxChars) {
          const searchEnd = Math.max(1, maxChars - 1);
          let cut = rest.lastIndexOf("।", searchEnd);
          if (cut < maxChars * 0.4) cut = rest.lastIndexOf(".", searchEnd);
          if (cut < maxChars * 0.4) cut = rest.lastIndexOf(" ", searchEnd);
          if (cut < 1) cut = searchEnd;
          chunks.push(rest.slice(0, cut + 1).trim());
          rest = rest.slice(cut + 1).trim();
        }
        current = rest;
      }
      continue;
    }

    if (current.length + 1 + para.length <= maxChars) {
      current = `${current}\n${para}`;
    } else {
      chunks.push(current);
      current = para.length <= maxChars ? para : "";
      if (!current) {
        chunks.push(...chunkTextForNarration(para, maxChars));
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

/**
 * Strips potentially unsafe HTML/script tags from OCR or vision output while
 * preserving line breaks, numbers, and Devanagari characters.
 */
export function sanitizePlainText(input: string, maxLength: number = 4000): string {
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .trim()
    .slice(0, maxLength);
}

/**
 * Clearly labelled fictional demo memory for the Sharma sandbox.
 * Never rendered inside an authenticated private household.
 */
export function createSamplePickleMemory(): YaadeinMemory {
  return {
    id: SAMPLE_PICKLE_MEMORY_ID,
    familyId: SANDBOX_FAMILY_ID,
    kind: "photo",
    provenance: "sample",
    title: "Dadi’s mango pickle",
    approvedText:
      "आम का अचार\nकच्चे आम — २ किलो\nनमक — ४ चम्मच\nपहले आम धोकर अच्छी तरह सुखा लें।\n\nThe photo shows the jar and spices, but only Dadi knows when the masala goes in.",
    originalText:
      "आम का अचार\nकच्चे आम — २ किलो\nनमक — ४ चम्मच\nपहले आम धोकर अच्छी तरह सुखा लें।",
    modelObservation:
      "A glass jar of raw mango pickle sits beside a small bowl of spices on a warm cloth.",
    textChecked: true,
    pageLocale: "hi-IN",
    locale: "hi-IN",
    confirmedDate: "2024-06-15",
    confirmedPlace: "Dadi’s kitchen",
    occasion: "Summer pickle making",
    storytellerId: "dadi",
    storytellerName: "Dadi",
    storytellerAvatar: "dadi",
    recipientId: "rohan",
    recipientName: "Rohan",
    imageUrl: "/samples/mango-pickle-jar.jpg",
    imageMimeType: "image/jpeg",
    secondaryImageUrl: "/samples/handwritten-pickle-recipe.jpg",
    groundedQuestion: "दादी, मसाला कब डालना है?",
    resurfaceEnabled: true,
    hiddenForDate: null,
    savedAt: "2024-06-15T09:00:00.000Z",
    isSample: true,
    consentOwnerId: "dadi",
    consentAt: "2024-06-15T09:00:00.000Z",
  };
}
