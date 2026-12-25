import { afterEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/notes/transcribe/route";
import { transcribeWithSaaras } from "@/lib/server/sarvam/transcribe";
import { transcribeClip } from "@/lib/transcription";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("sends a codec-free WebM part through the real route on first upload and manual retry", async () => {
  vi.stubEnv("SARVAM_API_KEY", "mock-only");
  const bytes = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 255, 13, 10]);
  const clip = new Blob([bytes], { type: "audio/webm;codecs=opus" });
  const uploads: Request[] = [];
  const upstream: Request[] = [];

  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url === "/api/notes/transcribe") {
      const request = new Request(new URL(url, "http://localhost"), init);
      uploads.push(request.clone());
      return POST(request);
    }
    upstream.push(new Request(url, init));
    return upstream.length === 1
      ? new Response(null, { status: 400 })
      : Response.json({ transcript: "नमस्ते", language_code: "hi-IN" });
  });

  const submit = () => transcribeClip(clip, "hi-IN", new AbortController().signal);
  expect((await submit()).transcribeError).toBeTruthy();
  expect(upstream).toHaveLength(1);
  expect(await submit()).toMatchObject({ transcript: "नमस्ते", sttModelId: "saaras:v4" });
  expect(uploads).toHaveLength(2);
  expect(upstream).toHaveLength(2);
  for (const upload of uploads) {
    expect(await upload.text()).toContain("Content-Type: audio/webm;codecs=opus\r\n");
  }
  for (const request of upstream) {
    expect(request.url).toBe("https://api.sarvam.ai/speech-to-text");
    // Check the actual multipart header before a parser can strip parameters.
    expect(await request.clone().text()).toContain("Content-Type: audio/webm\r\n");
    const form = await request.formData();
    const file = form.get("file") as File;
    expect(file.name).toBe("note.webm");
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(bytes);
    expect(form.get("language_code")).toBe("hi-IN");
    expect(form.get("model")).toBe("saaras:v4");
    expect(form.get("mode")).toBe("transcribe");
  }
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
