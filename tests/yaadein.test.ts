import { describe, expect, it } from "vitest";
import {
  canRemoveMemory,
  canViewMemory,
  chunkTextForNarration,
  createSamplePickleMemory,
  filterYaadeinMemories,
  getOnThisDayCandidate,
  isOnThisDay,
  sanitizePlainText,
  validateImageSignature,
  validateIncomingImageFile,
} from "@/lib/yaadein-selectors";
import {
  createDocumentJobHandle,
  verifyDocumentJobHandle,
} from "@/lib/server/sarvam/document-ai";

describe("Yaadein On This Day date-only rules (Asia/Kolkata)", () => {
  it("matches confirmed date from an earlier year on the exact local day/month", () => {
    const now = new Date("2026-06-15T10:00:00+05:30");
    expect(isOnThisDay("2024-06-15", now, "Asia/Kolkata")).toBe(true);
  });

  it("rejects same year, tomorrow, yesterday, and unknown date", () => {
    const now = new Date("2026-06-15T10:00:00+05:30");
    expect(isOnThisDay("2026-06-15", now, "Asia/Kolkata")).toBe(false);
    expect(isOnThisDay("2024-06-16", now, "Asia/Kolkata")).toBe(false);
    expect(isOnThisDay("2024-06-14", now, "Asia/Kolkata")).toBe(false);
    expect(isOnThisDay(null, now, "Asia/Kolkata")).toBe(false);
    expect(isOnThisDay("", now, "Asia/Kolkata")).toBe(false);
  });

  it("handles local midnight rollover in Asia/Kolkata accurately", () => {
    // 2026-06-14 19:00 UTC === 2026-06-15 00:30 IST
    const istMidnight = new Date("2026-06-14T19:00:00.000Z");
    expect(isOnThisDay("2024-06-15", istMidnight, "Asia/Kolkata")).toBe(true);
    expect(isOnThisDay("2024-06-14", istMidnight, "Asia/Kolkata")).toBe(false);
  });

  it("handles Feb 29 leap day strictly (never fakes Feb 28 or Mar 1)", () => {
    expect(isOnThisDay("2024-02-29", new Date("2028-02-29T09:00:00+05:30"), "Asia/Kolkata")).toBe(true);
    expect(isOnThisDay("2024-02-29", new Date("2026-02-28T09:00:00+05:30"), "Asia/Kolkata")).toBe(false);
    expect(isOnThisDay("2024-02-29", new Date("2026-03-01T09:00:00+05:30"), "Asia/Kolkata")).toBe(false);
  });

  it("respects hide-for-today, resurface opt-out, and revocation", () => {
    const sample = createSamplePickleMemory();
    const now = new Date("2026-06-15T10:00:00+05:30");

    expect(getOnThisDayCandidate([sample], "rohan", now)?.id).toBe(sample.id);
    expect(getOnThisDayCandidate([{ ...sample, hiddenForDate: "2026-06-15" }], "rohan", now)).toBeNull();
    expect(getOnThisDayCandidate([{ ...sample, resurfaceEnabled: false }], "rohan", now)).toBeNull();
    expect(getOnThisDayCandidate([{ ...sample, revokedAt: "2026-06-15T01:00:00Z" }], "rohan", now)).toBeNull();
  });
});

describe("Yaadein visibility, removal, and search isolation", () => {
  const privateMem = {
    ...createSamplePickleMemory(),
    id: "priv-1",
    isSample: false,
    storytellerId: "dadi",
    consentOwnerId: "dadi",
    recipientId: "rohan",
    title: "Papa interview notes",
    approvedText: "Wednesday is confirmed.",
    occasion: undefined,
    confirmedPlace: undefined,
  };

  it("restricts non-sample memory visibility to storyteller, consent owner, and named recipient", () => {
    expect(canViewMemory(privateMem, "dadi")).toBe(true);
    expect(canViewMemory(privateMem, "rohan")).toBe(true);
    expect(canViewMemory(privateMem, "anjali")).toBe(false);
    expect(canViewMemory(privateMem, "papa")).toBe(false);
  });

  it("allows only author/consent owner to remove non-sample memories", () => {
    expect(canRemoveMemory(privateMem, "dadi")).toBe(true);
    expect(canRemoveMemory(privateMem, "rohan")).toBe(false);
  });

  it("searches confirmed title, storyteller, date, place, and approved text", () => {
    expect(filterYaadeinMemories([privateMem], "rohan", "interview")).toHaveLength(1);
    expect(filterYaadeinMemories([privateMem], "rohan", "pickle")).toHaveLength(0);
    expect(filterYaadeinMemories([privateMem], "anjali", "interview")).toHaveLength(0);
  });
});

describe("Image validation, text sanitization, and narration chunking", () => {
  it("validates JPEG/PNG magic bytes and rejects fake/SVG files", () => {
    expect(validateImageSignature(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]))).toBe("image/jpeg");
    expect(validateImageSignature(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(validateImageSignature(new TextEncoder().encode("<svg xmlns='x'></svg>"))).toBeNull();
  });

  it("rejects HEIC, empty, and oversized files with helpful recovery messages", () => {
    expect(validateIncomingImageFile({ type: "image/heic", size: 1000, name: "a.HEIC" }).ok).toBe(false);
    expect(validateIncomingImageFile({ type: "image/svg+xml", size: 500 }).ok).toBe(false);
    expect(validateIncomingImageFile({ type: "image/jpeg", size: 0 }).ok).toBe(false);
    expect(validateIncomingImageFile({ type: "image/jpeg", size: 12 * 1024 * 1024 }).ok).toBe(false);
    expect(validateIncomingImageFile({ type: "image/jpeg", size: 500_000 }).ok).toBe(true);
  });

  it("strips unsafe HTML/script tags while preserving Hindi text and numbers", () => {
    const cleaned = sanitizePlainText("<script>alert(1)</script><b>आम</b> — २ किलो\nनमक — ४ चम्मच");
    expect(cleaned).not.toContain("script");
    expect(cleaned).not.toContain("alert");
    expect(cleaned).toContain("आम — २ किलो\nनमक — ४ चम्मच");
  });

  it("chunks longer Virasat pages cleanly without truncating content", () => {
    const longPage = Array.from({ length: 6 }, (_, i) => `पंक्ति ${i + 1}: आम को धूप में अच्छी तरह सुखा लें और साफ जार में रखें।`).join("\n");
    const chunks = chunkTextForNarration(longPage, 120);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.join("\n")).toBe(longPage);
  });
});

describe("Document AI opaque job handle binding", () => {
  it("verifies valid handle for the matching session scope and rejects wrong scope or tampering", () => {
    const handle = createDocumentJobHandle("doc-job-123", "hi-IN", "scope-aaa");
    expect(verifyDocumentJobHandle(handle, "scope-aaa")?.jobId).toBe("doc-job-123");
    expect(verifyDocumentJobHandle(handle, "scope-bbb")).toBeNull();
    expect(verifyDocumentJobHandle(`${handle}x`, "scope-aaa")).toBeNull();
  });
});
