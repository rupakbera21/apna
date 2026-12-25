import { afterEach, expect, it, vi } from "vitest";
import { createInitialSampleNotes } from "@/lib/sample-data";
import { otherPerson, reviewedEdition, selectEdition, suggestedRecipient, visibleNotes } from "@/lib/selection";
import { generateEditionWithSarvam105B } from "@/lib/server/sarvam/edition";
import { transcribeClip } from "@/lib/transcription";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
const [seed] = createInitialSampleNotes();
const note = {
  ...seed, id: "long-opaque-client-id", recipientId: "papa" as const,
  transcript: "Papa, my interview moved from Monday to Wednesday. I will tell you how it went.",
  summaryLine: "Interview on Wednesday", source: "typed" as const, isSample: false,
};
const { request, key } = selectEdition(note, "rohan", "en-IN");

it("isolates the chosen story from seeds, unrelated viewers and other households", () => {
  expect(request.notes).toHaveLength(1);
  expect(JSON.stringify(request)).not.toMatch(/pickle|mango|ticket|dadi|friday/i);
  expect(visibleNotes([note, seed], "dadi")).toEqual([seed]);
  expect(visibleNotes([note, { ...note, familyId: "elsewhere" }], "papa")).toEqual([note]);
  expect(() => selectEdition(note, "anjali", "hi-IN")).toThrow();
  expect(otherPerson(note, "rohan")).toBe("papa");
  expect(otherPerson(note, "papa")).toBe("rohan");
  expect(reviewedEdition(note).suggestedQuestion).toBeUndefined();
  expect(reviewedEdition(note).languageCode).toBe(note.locale);
});

it("distinguishes the recipient, viewer, revision and language in the cache", () => {
  const keys = [key, selectEdition(note, "rohan", "hi-IN").key,
    selectEdition(note, "papa", "en-IN").key,
    selectEdition({ ...note, recipientId: "anjali" }, "rohan", "en-IN").key,
    selectEdition({ ...note, transcript: "Nisha arrives Tuesday." }, "rohan", "en-IN").key];
  expect(new Set(keys).size).toBe(keys.length);
});

it("only suggests known addressees and lets the user resolve ambiguous speech", () => {
  expect(suggestedRecipient(note.transcript, "rohan")).toBe("papa");
  expect(suggestedRecipient(seed.transcript, "rohan")).toBe("dadi");
  expect(suggestedRecipient("नमस्ते अंजलि, कल मिलते हैं।", "rohan")).toBe("anjali");
  expect(suggestedRecipient("Nisha called Papa", "rohan")).toBeUndefined();
  expect(suggestedRecipient("Papa, hello", "papa")).toBeUndefined();
});

function response(patch: Record<string, unknown> = {}) {
  const content = JSON.stringify({
    speaker: "Rohan", languageCode: "en-IN", headline: "Wednesday interview",
    spokenScript: "Rohan’s interview moved from Monday to Wednesday.",
    certainty: "confirmed", sourceIds: ["s1"], ...patch,
  });
  return Response.json({ choices: [{ message: { content } }] });
}
function mock() {
  vi.stubEnv("SARVAM_API_KEY", "mock-only");
  const send = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", send);
  return send;
}
it("repairs an invalid alias once and restores only the true source ID", async () => {
  const send = mock().mockResolvedValueOnce(response({ sourceIds: ["fake"] })).mockResolvedValueOnce(response());
  const { summary } = await generateEditionWithSarvam105B(request);
  expect(summary.sourceIds).toEqual([note.id]);
  expect(send).toHaveBeenCalledTimes(2);
  expect(String(send.mock.calls[0][1]?.body)).not.toContain(note.id);
});
it.each([{ sourceIds: ["fake"] }, { languageCode: "hi-IN" }, { spokenScript: "कल आना।" }])(
  "stops after two unverified results %j", async patch => {
    const send = mock().mockImplementation(async () => response(patch));
    await expect(generateEditionWithSarvam105B(request)).rejects.toMatchObject({ code: "INVALID_MODEL_OUTPUT" });
    expect(send).toHaveBeenCalledTimes(2);
  }
);
it.each([400, 401, 402, 403])("never retries HTTP %i as a source correction", async status => {
  const send = mock().mockResolvedValueOnce(new Response(null, { status }));
  await expect(generateEditionWithSarvam105B(request)).rejects.toThrow();
  expect(send).toHaveBeenCalledOnce();
});
it("keeps original and prepared wording in mixed-certainty requests without retranslating", async () => {
  const transcript = "Nisha confirmed the meeting on Tuesday. She might fly on Sunday.";
  const translated = "निशा ने मंगलवार की बैठक पक्की की। वह रविवार को उड़ान भर सकती है।";
  const send = mock().mockResolvedValueOnce(Response.json({ translated_text: translated }))
    .mockResolvedValueOnce(response({ sourceIds: ["bad"] }))
    .mockResolvedValueOnce(response({ languageCode: "hi-IN", headline: "बैठक पक्की है", spokenScript: translated, certainty: "mixed" }));
  const result = await generateEditionWithSarvam105B(selectEdition({ ...note, transcript }, "rohan", "hi-IN").request);
  expect(result.translatedCount).toBe(1);
  expect(send).toHaveBeenCalledTimes(3);
  expect(String(send.mock.calls[2][1]?.body)).toContain(transcript);
  expect(String(send.mock.calls[2][1]?.body)).toContain(translated);
});
it("keeps a usable localized retry for empty speech and offline recording", async () => {
  const send = mock().mockResolvedValueOnce(Response.json({ transcript: " " })).mockRejectedValueOnce(new Error("offline"));
  const clip = new Blob(["clip"], { type: "audio/mp4" });
  for (let i = 0; i < 2; i++) {
    const result = await transcribeClip(clip, "hi-IN", new AbortController().signal);
    expect(result.transcribeError).toContain("रिकॉर्डिंग");
    expect(((send.mock.calls[i][1]?.body as FormData).get("file") as File).name).toBe("note.m4a");
  }
});
it("does not call an unconfigured provider", async () => {
  const send = mock();
  vi.stubEnv("SARVAM_API_KEY", "");
  await expect(generateEditionWithSarvam105B(request)).rejects.toMatchObject({ code: "CONFIG_MISSING" });
  expect(send).not.toHaveBeenCalled();
});
it("does not request a correction after timeout", async () => {
  const send = mock().mockRejectedValueOnce(new DOMException("Timeout", "AbortError"));
  await expect(generateEditionWithSarvam105B(request)).rejects.toMatchObject({ code: "TIMEOUT" });
  expect(send).toHaveBeenCalledOnce();
});

const hindiScript = "Nisha की बैठक मंगलवार को होगी। यात्रा अभी तय नहीं है।";
const hindiRequest = selectEdition({
  ...note, transcript: "Nisha will meet on Tuesday. Her trip is still uncertain.",
}, "rohan", "hi-IN").request;
const hindiOutput = {
  languageCode: "hi-IN", headline: "बैठक मंगलवार को होगी", spokenScript: hindiScript,
  certainty: "mixed",
};

it("does not spend another call on numeric fields, an English name or a fused headline", async () => {
  const send = mock().mockResolvedValueOnce(Response.json({ translated_text: hindiScript }))
    .mockImplementation(async () => response({
      ...hindiOutput, headline: "निsha की बैठक", certaintyNote: "10:30", openDetail: "2026",
      suggestedQuestion: "Is the trip confirmed?",
    }));
  const { summary } = await generateEditionWithSarvam105B(hindiRequest);
  expect(send).toHaveBeenCalledTimes(2);
  expect(summary.spokenScript).toBe(hindiScript);
  expect(summary.headline).not.toContain("निsha");
  expect(summary.suggestedQuestion).toBeUndefined();
  expect(summary.certaintyNote).toBeUndefined();
});

it("returns just the checked Mayura translation after two unusable spoken scripts", async () => {
  const send = mock().mockResolvedValueOnce(Response.json({ translated_text: hindiScript }))
    .mockImplementation(async () => response({
      ...hindiOutput, spokenScript: "निsha की बैठक पक्की है।",
      openDetail: "यात्रा", suggestedQuestion: "यात्रा कब होगी?",
    }));
  const result = await generateEditionWithSarvam105B(hindiRequest);
  expect(send).toHaveBeenCalledTimes(3);
  expect(result.modelId).toBe("mayura:v1");
  expect(result.summary.spokenScript).toBe(hindiScript);
  expect(result.summary.sourceIds).toEqual([note.id]);
  expect(result.summary.suggestedQuestion).toBeUndefined();
  expect(result.summary.openDetail).toBeUndefined();
});

it.each([{sourceIds: ["wrong"]}, {languageCode: "en-IN"}])(
  "keeps hard provenance and language checks even with a valid translation %j", async patch => {
    const send = mock().mockResolvedValueOnce(Response.json({ translated_text: hindiScript }))
      .mockImplementation(async () => response({ ...hindiOutput, ...patch }));
    await expect(generateEditionWithSarvam105B(hindiRequest)).rejects.toMatchObject({ code: "INVALID_MODEL_OUTPUT" });
    expect(send).toHaveBeenCalledTimes(3);
  }
);
it.each(["No translation", "निsha की बैठक।", "कल".repeat(601)])(
  "never uses an unsafe translation as a Hindi fallback (case %#)", async translated_text => {
    mock().mockResolvedValueOnce(Response.json({ translated_text }))
      .mockImplementation(async () => response({ ...hindiOutput, spokenScript: "Wrong script" }));
    await expect(generateEditionWithSarvam105B(hindiRequest)).rejects.toMatchObject({ code: "INVALID_MODEL_OUTPUT" });
  }
);

const transient = (status: number) => new Response(null, { status, headers: { "retry-after": "0" } });
it.each([429, 503])("recovers from a transient %i without changing the prompt", async status => {
  const send = mock().mockResolvedValueOnce(transient(status)).mockResolvedValueOnce(response());
  const result = await generateEditionWithSarvam105B(request);
  expect(result.summary.sourceIds).toEqual([note.id]);
  expect(send).toHaveBeenCalledTimes(2);
  expect(send.mock.calls[0][1]?.body).toBe(send.mock.calls[1][1]?.body);
});
it.each([true, false])("shares a single retry across transport and invalid output (transport first = %s)", async first => {
  const bad = response({ sourceIds: ["no"] });
  const send = mock().mockResolvedValueOnce(first ? transient(429) : bad)
    .mockResolvedValueOnce(first ? bad : transient(429)).mockResolvedValueOnce(response());
  await expect(generateEditionWithSarvam105B(request)).rejects.toThrow();
  expect(send).toHaveBeenCalledTimes(2);
});

it("accepts a name next to Hindi punctuation but rejects digits as evidence of Hindi", async () => {
  const send = mock().mockResolvedValueOnce(Response.json({ translated_text: hindiScript }))
    .mockImplementation(async () => response({
      ...hindiOutput, spokenScript: "बैठक में होंगी Nisha। यात्रा अभी तय नहीं है।",
      certaintyNote: "१२:३०", openDetail: "।",
    }));
  const result = await generateEditionWithSarvam105B(hindiRequest);
  expect(result.modelId).toBe("sarvam-105b");
  expect(result.summary.certaintyNote).toBeUndefined();
  expect(result.summary.openDetail).toBeUndefined();
  expect(send).toHaveBeenCalledTimes(2);
});
