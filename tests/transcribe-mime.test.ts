import { afterEach, expect, it, vi } from "vitest";
import { transcribeWithSaaras } from "@/lib/server/sarvam/transcribe";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each([
  ["audio/webm;codecs=opus", "audio/webm", "note.webm"],
  ["audio/webm", "audio/webm", "note.webm"],
  ["audio/wav", "audio/wav", "note.wav"],
  ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "note.m4a"],
  ["audio/aac", "audio/aac", "note.aac"],
  ["audio/ogg;codecs=opus", "audio/ogg", "note.ogg"],
])("forwards %s without codec parameters or audio changes", async (type, base, filename) => {
  vi.stubEnv("SARVAM_API_KEY", "mock-only");
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json({ transcript: "नमस्ते", language_code: "hi-IN" })
  );
  vi.stubGlobal("fetch", fetchMock);
  await transcribeWithSaaras({
    file: new Blob(["test bytes"], { type }),
    filename,
    languageCode: "hi-IN",
  });
  expect(fetchMock).toHaveBeenCalledOnce();
  const data = fetchMock.mock.calls[0][1]?.body as FormData;
  const uploaded = data.get("file") as File;
  expect(uploaded.type).toBe(base);
  expect(uploaded.name).toBe(filename);
  expect(await uploaded.text()).toBe("test bytes");
  expect(data.get("language_code")).toBe("hi-IN");
});

it("keeps binary audio, filename and locale intact across a rate-limited retry", async () => {
  vi.stubEnv("SARVAM_API_KEY", "mock-only");
  const send = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 429, headers: { "retry-after": "0" } }))
    .mockResolvedValueOnce(Response.json({ transcript: "Hello", language_code: "en-IN" }));
  vi.stubGlobal("fetch", send);
  const bytes = new Uint8Array([0, 255, 240, 0, 12, 17]);
  const file = new Blob([bytes], { type: "audio/webm;codecs=opus" });
  await transcribeWithSaaras({ file, filename: "family.webm", languageCode: "en-IN" });
  expect(send).toHaveBeenCalledTimes(2);
  for (const [, options] of send.mock.calls) {
    const data = options?.body as FormData;
    const uploaded = data.get("file") as File;
    expect(uploaded.type).toBe("audio/webm");
    expect(uploaded.name).toBe("family.webm");
    expect(new Uint8Array(await uploaded.arrayBuffer())).toEqual(bytes);
    expect(data.get("language_code")).toBe("en-IN");
  }
  expect(file.type).toBe("audio/webm;codecs=opus");
});
