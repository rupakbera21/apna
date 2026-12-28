import { NextRequest, NextResponse } from "next/server";
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  createHash,
} from "node:crypto";
import {
  checkSoftRateLimit,
  PRIVATE_NO_STORE_HEADERS as headers,
} from "@/lib/server/sarvam/security";
import { checkDub, Job, readClip, startDub } from "@/lib/server/sarvam/studio";
import { MAX_CLIP } from "@/lib/studio";
export const maxDuration = 60;
const reply = (state: string, status: number) =>
  NextResponse.json({ state }, { status, headers });
function config(r: NextRequest) {
  const host = r.headers.get("host");
  if (
    process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.APNA_STUDIO_ENABLED !== "true" ||
    !host ||
    !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)
  )
    return;
  return process.env.SARVAM_API_KEY?.trim();
}
export function GET(r: NextRequest) {
  return NextResponse.json({ enabled: !!config(r) }, { headers });
}
// Use a separate short-lived HttpOnly ticket for each tab/job.
function derive(key: string) {
  return createHash("sha256")
    .update("apna-studio-v1:" + key)
    .digest();
}
export async function POST(r: NextRequest) {
  const key = config(r);
  if (!key) return reply("disabled", 503);
  if (
    r.headers.get("origin") !==
      r.nextUrl.protocol + "//" + r.headers.get("host") ||
    r.headers.get("x-apna-studio") !== "1"
  )
    return reply("blocked", 403);
  const ticket = r.nextUrl.searchParams.get("ticket");
  const limit = checkSoftRateLimit(
    r,
    ticket ? "dub-check" : "dub-start",
    ticket ? 30 : 2,
    60000,
  );
  if (limit) return limit;
  if (ticket !== null) {
    if (!/^[a-f0-9]{32}$/.test(ticket)) return reply("expired", 403);
    let job;
    try {
      const data = Buffer.from(
        r.cookies.get("studio_" + ticket)?.value ?? "",
        "base64url",
      );
      const d = createDecipheriv(
        "aes-256-gcm",
        derive(key),
        data.subarray(0, 12),
      );
      d.setAAD(Buffer.from(ticket));
      d.setAuthTag(data.subarray(12, 28));
      job = Job.parse(
        JSON.parse(
          Buffer.concat([d.update(data.subarray(28)), d.final()]).toString(),
        ),
      );
      if (job.expires < Date.now()) return reply("expired", 403);
    } catch {
      return reply("expired", 403);
    }
    try {
      return NextResponse.json(await checkDub(job, key), { headers });
    } catch {
      return reply("unavailable", 502);
    }
  }
  const length = Number(r.headers.get("content-length"));
  if (!Number.isSafeInteger(length) || length < 1 || length > MAX_CLIP + 16000)
    return reply("invalid", 413);
  const clip = await r
    .formData()
    .then(readClip)
    .catch(() => null);
  if (!clip) return reply("invalid", 400);
  try {
    const job = await startDub(clip, key);
    const id = randomBytes(16).toString("hex"),
      iv = randomBytes(12);
    const c = createCipheriv("aes-256-gcm", derive(key), iv);
    c.setAAD(Buffer.from(id));
    const body = Buffer.concat([c.update(JSON.stringify(job)), c.final()]);
    const result = NextResponse.json({ ticket: id }, { headers });
    result.cookies.set(
      "studio_" + id,
      Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url"),
      {
        httpOnly: true,
        sameSite: "strict",
        path: "/api/yaadein/dub",
        maxAge: 3600,
        secure: r.nextUrl.protocol === "https:",
      },
    );
    return result;
  } catch {
    return reply("unavailable", 502);
  }
}
