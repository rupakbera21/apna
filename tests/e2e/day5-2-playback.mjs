import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(
  process.env.PW_CORE_PATH || "playwright-core",
);
const base = process.env.APNA_BASE_URL;
assert(/^http:\/\/127\.0\.0\.1:\d+$/.test(base));
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
const page = await browser.newPage({
  reducedMotion: "reduce",
  viewport: { width: 360, height: 740 },
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(15000);
const btn = (name) => page.getByRole("button", { name });
let recordings = 0,
  narrations = 0;
await page.route("**/api/**", (route) => {
  const path = new URL(route.request().url()).pathname;
  if (path.endsWith("/notes/transcribe")) {
    recordings++;
    return route.fulfill({
      json: {
        transcript: "How are you today?",
        languageCode: "en-IN",
        isLive: true,
      },
    });
  }
  if (path.endsWith("/narrate")) narrations++;
  return route.fulfill({ status: 503, json: { enabled: false } });
});
try {
  await page.goto(base, { timeout: 45000, waitUntil: "domcontentloaded" });
  await btn("Skip intro").click();
  await page.getByTestId("ghar-reply").click();
  await btn("Tap to record").click();
  await btn("Stop recording").waitFor();
  await page.waitForTimeout(2700);
  await btn("Stop recording").click();
  await btn("Send only").click();
  assert.equal(recordings, 1);
  await page.evaluate(() =>
    Object.defineProperty(HTMLMediaElement.prototype, "duration", {
      configurable: true,
      get: () => Infinity,
    }),
  );
  await btn(/original recording/i)
    .first()
    .click();
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll("audio")).some(
      (el) => !el.paused && el.currentTime > 0,
    ),
  );
  const seek = page.locator("input[type=range]").first();
  assert(await seek.isEnabled());
  const max = Number(await seek.getAttribute("max"));
  assert(max > 0 && max < 10, "duration must come from the short recording");
  assert.equal(narrations, 0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS Chromium fake mic, original WebM running, finite duration before ended",
    max,
  );
} catch (e) {
  console.error((await page.locator("body").innerText()).slice(-500));
  throw e;
} finally {
  await browser.close();
}
