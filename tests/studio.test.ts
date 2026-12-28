import { it, expect, vi, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/yaadein/dub/route";
import { readClip, startDub, checkDub } from "@/lib/server/sarvam/studio";
import { ALL_LOCALES } from "@/lib/languages";
const host = "127.0.0.1:3444",
  origin = "http://" + host;
const url = "https://test.blob.core.windows.net/media/example";
const job = {
  id: "demo",
  kind: "audio",
  target: "or-IN",
  expires: Date.now() + 50000,
} as const;
function sample(video = false) {
  const form = new FormData();
  const bytes = Buffer.alloc(100);
  bytes.write(video ? "0000ftypisom" : "RIFF0000WAVE");
  form.append(
    "file",
    new File([bytes], "private-name", {
      type: video ? "video/mp4" : "audio/wav",
    }),
  );
  Object.entries({
    permission: "yes",
    voice: "preset",
    source: "bn-IN",
    target: "or-IN",
  }).forEach(([k, v]) => form.append(k, v));
  return form;
}
function request(form?: FormData, ticket = "", cookie = "") {
  return new NextRequest(
    origin + "/api/yaadein/dub" + (ticket ? "?ticket=" + ticket : ""),
    {
      method: "POST",
      body: form,
      headers: {
        origin,
        host,
        cookie,
        "content-length": "1200",
        "x-apna-studio": "1",
      },
    },
  );
}
const json = (data: unknown) => Response.json({ data });
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("accepts all APNA dubbing targets with a different source", async () => {
  for (const l of ALL_LOCALES) {
    const f = sample();
    f.set("source", l === "hi-IN" ? "ta-IN" : "hi-IN");
    f.set("target", l);
    expect((await readClip(f))?.target).toBe(l);
  }
});
it("requires clip and clone permission separately, validates format, size and language", async () => {
  const f = sample();
  f.delete("permission");
  expect(await readClip(f)).toBeNull();
  f.set("permission", "yes");
  f.set("voice", "original");
  expect(await readClip(f)).toBeNull();
  f.set("clonePermission", "yes");
  expect(await readClip(f)).toBeTruthy();
  for (const l of ["bn-IN", "od-IN", "xx"]) {
    f.set("target", l);
    expect(await readClip(f)).toBeNull();
  }
  f.set("target", "hi-IN");
  for (const n of [64, 4000001]) {
    f.set("file", new File([new Uint8Array(n)], "bad", { type: "audio/wav" }));
    expect(await readClip(f)).toBeNull();
  }
});
it("never enables paid jobs on Vercel", async () => {
  vi.stubEnv("SARVAM_API_KEY", "fake")
    .stubEnv("APNA_STUDIO_ENABLED", "true")
    .stubEnv("VERCEL", "1");
  expect((await GET(request()).json()).enabled).toBe(false);
  expect((await POST(request(sample()))).status).toBe(503);
});
it("uploads only after explicit preset match and binds polling to the cookie", async () => {
  vi.stubEnv("SARVAM_API_KEY", "fake")
    .stubEnv("APNA_STUDIO_ENABLED", "true")
    .stubEnv("VERCEL", "")
    .stubEnv("VERCEL_ENV", "");
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      json({ job_id: "demo", voice_cloning: false, upload_url: url }),
    )
    .mockResolvedValueOnce(new Response())
    .mockResolvedValueOnce(json({ job_id: "demo" }))
    .mockResolvedValueOnce(json({ job_id: "demo", status: "queued" }));
  vi.stubGlobal("fetch", fetcher);
  const r = await POST(request(sample()));
  const data = await r.json();
  expect(data.ticket).toBeTruthy();
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toMatchObject({
    voice_id: "ishita",
    voice_cloning: false,
    editor_flow: false,
    export_options: ["audio"],
    target_langs: ["or-IN"],
  });
  expect(fetcher.mock.calls[1][1].headers).toEqual({
    "x-ms-blob-type": "BlockBlob",
    "Content-Type": "audio/wav",
  });
  expect(fetcher.mock.calls[2][0]).toBe(
    "https://api.sarvam.ai/dubbing/jobs/demo/start",
  );
  expect((await POST(request(undefined, data.ticket))).status).toBe(403);
  const cookie = r.headers.get("set-cookie")!.split(";")[0];
  expect(
    await (await POST(request(undefined, data.ticket, cookie))).json(),
  ).toEqual({ state: "working" });
});
it("does not upload if the service disagrees with the voice choice", async () => {
  const f = sample(true);
  f.set("voice", "original");
  f.set("clonePermission", "yes");
  const mock = vi
    .fn()
    .mockResolvedValueOnce(
      json({ job_id: "demo", voice_cloning: false, upload_url: url }),
    );
  vi.stubGlobal("fetch", mock);
  await expect(startDub((await readClip(f))!, "fake")).rejects.toThrow();
  expect(mock).toHaveBeenCalledTimes(1);
  expect(JSON.parse(mock.mock.calls[0][1].body)).toMatchObject({
    voice_cloning: true,
    export_options: ["video"],
  });
});
it("waits for exact fresh export and accepts partial success", async () => {
  const item = {
    target_language: "or-IN",
    export_type: "audio",
    status: "completed",
    is_stale: false,
    download_url: url,
  };
  const mock = vi.fn();
  vi.stubGlobal("fetch", mock);
  for (const status of ["completed", "partial_failure"]) {
    mock
      .mockResolvedValueOnce(json({ job_id: "demo", status }))
      .mockResolvedValueOnce(
        json({
          exports:
            status === "completed"
              ? [
                  { ...item, is_stale: true },
                  { ...item, target_language: "hi-IN" },
                  { ...item, export_type: "video" },
                ]
              : [item],
        }),
      );
    expect(await checkDub(job, "fake")).toEqual(
      status === "completed" ? { state: "working" } : { state: "ready", url },
    );
  }
});
