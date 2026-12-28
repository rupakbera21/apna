import { z } from "zod";
import { SupportedLocaleSchema } from "@/lib/languages";
import { clipKind, MAX_CLIP } from "@/lib/studio";

export const Job = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/),
  target: SupportedLocaleSchema,
  kind: z.enum(["audio", "video"]),
  expires: z.number(),
});
export type JobInfo = z.infer<typeof Job>;
const options = z
  .object({
    source: SupportedLocaleSchema,
    target: SupportedLocaleSchema,
    permission: z.literal("yes"),
    voice: z.enum(["preset", "original"]),
    clonePermission: z.string().nullable(),
  })
  .refine(
    (o) =>
      o.source !== o.target &&
      (o.voice === "preset" || o.clonePermission === "yes"),
  );

export async function readClip(form: FormData) {
  const file = form.get("file");
  const parsed = options.safeParse({
    source: form.get("source"),
    target: form.get("target"),
    voice: form.get("voice"),
    permission: form.get("permission"),
    clonePermission: form.get("clonePermission"),
  });
  if (
    !parsed.success ||
    !file ||
    typeof file === "string" ||
    file.size > MAX_CLIP
  )
    return null;
  const kind = clipKind(
    file.type,
    new Uint8Array(await file.slice(0, 64).arrayBuffer()),
  );
  return kind ? { ...parsed.data, file, kind } : null;
}
function storage(value: unknown) {
  const url = new URL(z.string().parse(value));
  if (
    url.protocol !== "https:" ||
    !url.hostname.endsWith(".blob.core.windows.net") ||
    url.username ||
    url.password ||
    url.port
  )
    throw Error("Unexpected storage");
  return url.href;
}
async function api(path: string, key: string, method = "GET", body?: object) {
  const res = await fetch("https://api.sarvam.ai/dubbing/jobs" + path, {
    method,
    headers: {
      "api-subscription-key": key,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw Error("Studio unavailable");
  return (await res.json()).data;
}
export async function startDub(
  clip: NonNullable<Awaited<ReturnType<typeof readClip>>>,
  key: string,
) {
  const clone = clip.voice === "original";
  const created = await api("", key, "POST", {
    src_lang: clip.source,
    target_langs: [clip.target],
    export_options: [clip.kind],
    voice_cloning: clone,
    ...(!clone ? { voice_id: "ishita", pace_preset: "normal" } : {}),
    editor_flow: false,
  });
  const job = Job.parse({
    id: created.job_id,
    target: clip.target,
    kind: clip.kind,
    expires: Date.now() + 3600000,
  });
  if (created.voice_cloning !== clone) throw Error("Voice mismatch");
  const upload = await fetch(storage(created.upload_url), {
    method: "PUT",
    body: clip.file,
    headers: { "x-ms-blob-type": "BlockBlob", "Content-Type": clip.file.type },
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  if (!upload.ok) throw Error("Upload failed");
  const started = await api("/" + job.id + "/start", key, "POST");
  if (started.job_id !== job.id) throw Error("Start failed");
  return job;
}
const exportsSchema = z.array(
  z.object({
    target_language: z.string(),
    export_type: z.string(),
    status: z.string(),
    is_stale: z.boolean(),
    download_url: z.string().nullish(),
  }),
);
export async function checkDub(job: JobInfo, key: string) {
  const path = "/" + job.id;
  const live = await api(path + "/live-status", key);
  if (live.job_id !== job.id) throw Error("Job mismatch");
  if (["queued", "in_progress"].includes(live.status))
    return { state: "working" };
  if (!["completed", "partial_failure"].includes(live.status))
    return { state: "failed" };
  const results = exportsSchema.parse(
    (await api(path + "/export-status", key)).exports,
  );
  const item = results.find(
    (x) =>
      x.target_language === job.target &&
      x.export_type === job.kind &&
      !x.is_stale,
  );
  if (item?.status === "completed" && item.download_url)
    return { state: "ready", url: storage(item.download_url) };
  return {
    state:
      item?.status === "failed" || (!item && live.status === "partial_failure")
        ? "failed"
        : "working",
  };
}
