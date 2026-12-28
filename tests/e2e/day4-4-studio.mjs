import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)(
  process.env.PW_CORE_PATH || "playwright-core",
);
const base = process.env.APNA_BASE_URL || "http://127.0.0.1:3444";
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(base)) throw Error("Local tests only");
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
const bytes = Buffer.alloc(16044);
bytes.write("RIFF");
bytes.writeUInt32LE(16036, 4);
bytes.write("WAVEfmt ", 8);
for (const [offset, val] of [
  [16, 16],
  [20, 1],
  [22, 1],
  [24, 8000],
  [28, 16000],
  [32, 2],
  [34, 16],
])
  bytes.writeUInt16LE(val, offset);
bytes.write("data", 36);
bytes.writeUInt32LE(16000, 40);
const video = process.env.STUDIO_MP4;
const clip = video
  ? {
      name: "test.mp4",
      mimeType: "video/mp4",
      buffer: createRequire(import.meta.url)("node:fs").readFileSync(video),
    }
  : { name: "test.wav", mimeType: "audio/wav", buffer: bytes };
try {
  for (const enabled of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 360, height: 740 },
      deviceScaleFactor: process.env.STUDIO_CAPTURE ? 3 : 1,
    });
    page.setDefaultTimeout(30000);
    let starts = 0,
      polls = 0;
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/api/**", async (route) => {
      const r = route.request();
      const u = new URL(r.url());
      if (u.pathname !== "/api/yaadein/dub")
        return route.fulfill({ status: 503, json: {} });
      if (r.method() === "GET") return route.fulfill({ json: { enabled } });
      if (u.search) {
        polls++;
        return route.fulfill({
          json: { state: "ready", url: base + "/sample.media" },
        });
      }
      starts++;
      return route.fulfill({ json: { ticket: "demo" } });
    });
    await page.route("**/sample.media", (route) =>
      route.fulfill({ body: clip.buffer, contentType: clip.mimeType }),
    );
    await page.goto(base, { waitUntil: "networkidle" });
    await page.getByRole("button", {name:"Skip intro",exact:true}).click();
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    await click("Yaadein");
    await page.locator('button:has-text("Dub a family clip")').click();
    const box = page.locator("[data-studio]");
    const files = box.locator("input[type=file]"),
      checks = box.getByRole("checkbox"),
      selects = box.getByRole("combobox");
    await files.first().setInputFiles(clip);
    await selects.last().selectOption("original");
    await checks.first().check();
    assert.equal(starts, 0);
    if (enabled)
      assert(
        await box.getByRole("button", { name: /Upload & dub/ }).isDisabled(),
      );
    else assert.equal(await box.getByRole("link").count(), 0);
    await checks.last().check();
    await selects.nth(1).selectOption("bn-IN");
    assert(!(await checks.first().isChecked()));
    assert(!(await checks.last().isChecked()));
    await checks.first().check();
    await checks.last().check();
    assert.equal(starts, 0);
    if (enabled)
      await box.getByRole("button", { name: /Upload & dub/ }).click();
    else await files.nth(1).setInputFiles(clip);
    await box.locator("audio,video").nth(1).waitFor();
    if (!enabled && process.env.STUDIO_CAPTURE) {
      await page.getByRole("dialog").screenshot({
        path: process.env.STUDIO_CAPTURE,
        animations: "disabled",
      });
    }
    const players = box.locator("audio,video");
    for (const index of [0, 1]) {
      await players.nth(index).evaluate(async (player) => {
        player.loop = true;
        await player.play();
      });
      await page.waitForFunction(
        (i) =>
          document.querySelectorAll("[data-studio] audio,[data-studio] video")[
            i
          ].currentTime > 0.05,
        index,
      );
    }
    assert(await players.first().evaluate((player) => player.paused));
    const playing = await players.nth(1).elementHandle();
    assert.equal(starts, Number(enabled));
    assert.equal(polls, Number(enabled));
    assert(await box.evaluate((el) => el.scrollWidth <= el.clientWidth));
    await click("Close sheet");
    await box.waitFor({ state: "detached" });
    await page.waitForFunction((player) => player.paused, playing);
    assert.deepEqual(errors, []);
    console.log(enabled ? "Mock paid flow PASS" : "Manual import PASS");
    await page.close();
  }
} finally {
  await browser.close();
}
