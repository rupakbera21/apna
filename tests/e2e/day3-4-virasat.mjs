import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)(
  process.env.PW_CORE_PATH || "playwright-core",
);
const out = process.env.APNA_E2E_OUT || "../proof34";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: [
    "--no-sandbox",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    reducedMotion: "reduce",
  });
  const errors = [],
    translations = [],
    spoken = [];
  let dictated = 0,
    release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  page.on("pageerror", (e) => errors.push(e.message));
  const wav = Buffer.alloc(8044);
  wav.write("RIFF");
  wav.writeUInt32LE(8036, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(16000, 24);
  wav.writeUInt32LE(32000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(8000, 40);
  await page.route("**/api/**", async (r) => {
    const path = new URL(r.request().url()).pathname;
    if (path === "/api/health")
      return r.fulfill({ json: { sarvamConfigured: true } });
    if (path === "/api/notes/transcribe")
      return r.fulfill({
        json: {
          transcript: "wash the mangoes dry well",
          languageCode: "en-IN",
        },
      });
    if (path === "/api/notes/dictate") {
      dictated++;
      return r.fulfill({
        json: { text: "Wash the mangoes. Dry well.", languageCode: "en-IN" },
      });
    }
    if (path === "/api/yaadein/translate") {
      const input = r.request().postDataJSON();
      translations.push(input);
      const first = translations.length === 1;
      if (first) await gate;
      return r
        .fulfill({
          json: { translatedText: first ? "Old line" : "Raw mangoes — 2 kg" },
        })
        .catch(() => {});
    }
    if (path === "/api/narrate") {
      spoken.push(r.request().postDataJSON());
      return r.fulfill({
        json: {
          audioBase64: wav.toString("base64"),
          mimeType: "audio/wav",
          modelId: "bulbul:v4-flash",
        },
      });
    }
    errors.push(path);
    return r.abort();
  });
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.screenshot({ path: out + "/" + name + ".png" });
  };
  const url = process.env.APNA_BASE_URL || "http://127.0.0.1:45840";
  await page.goto(url);
  await btn("Skip intro").click();
  await page.getByTestId("ghar-see-recipe").click();
  await btn("Read line by line").click();
  assert.equal(
    await page.locator('[data-testid="reading-panel"] option').count(),
    11,
  );
  assert.equal(translations.length, 0);
  async function approvePlayback() {
    await playing.click();
    await page.getByTestId("approve-passage").click();
  }
  const playing = page.locator('[data-saathi-control="memory-play"]');
  await Promise.all([
    page.waitForRequest("**/api/yaadein/translate"),
    approvePlayback(),
  ]);
  await btn("Next").click();
  release();
  await page.waitForTimeout(300);
  assert.equal(spoken.length, 0);
  await Promise.all([page.waitForResponse("**/api/narrate"), approvePlayback()]);
  assert.equal(translations[1].text, "कच्चे आम — २ किलो");
  assert.equal(spoken[0].text, "Raw mangoes — 2 kg");
  await page.waitForTimeout(600);
  await shot("read");
  await btn("Next").click();
  await page
    .getByLabel("Your question")
    .fill("Dadi, which spoon did you use for the salt?");
  await btn("Previous").click();
  assert.equal(await page.getByLabel("Your question").inputValue(), "");
  await btn("Next").click();
  assert.match(
    await page.getByLabel("Your question").inputValue(),
    /which spoon/,
  );
  await btn("Take to Calls").click();
  await page.getByRole("heading", { name: /which spoon/ }).waitFor();
  assert((await page.innerText("body")).includes("नमक — ४ चम्मच"));
  await btn("Call Dadi (preview)").waitFor();
  await shot("ask");
  console.log(
    "PASS selected quote, call target, two-language reading, late translation cancellation",
  );
  await page.reload();
  await btn("Yaadein").click();
  await btn("Add a memory").click();
  await page.getByRole("button", { name: /Voice story/i }).click();
  await btn("Record").click();
  await btn("Stop").waitFor();
  await page.waitForTimeout(1100);
  await btn("Stop").click();
  await btn("Suggest line breaks").waitFor();
  assert.equal(dictated, 0);
  await btn("Suggest line breaks").click();
  await btn("Use these line breaks").waitFor();
  assert.equal(
    await page.locator("textarea").inputValue(),
    "wash the mangoes dry well",
  );
  await shot("review");
  await btn("Use these line breaks").click();
  assert.equal(
    await page.locator("textarea").inputValue(),
    "wash the mangoes\ndry well",
  );
  await page.getByLabel("Title").fill("Our recipe");
  await btn("Save to Yaadein").click();
  await btn("Read line by line").click();
  await btn("Next").click();
  assert(await btn("Take to Calls").isDisabled());
  await page.getByLabel("Who do you want to ask?").selectOption("dadi");
  await btn("Take to Calls").click();
  await btn("Call Dadi (preview)").waitFor();
  assert((await page.innerText("body")).includes("dry well"));
  assert.equal(dictated, 1);
  assert.deepEqual(errors, []);
  console.log(
    "PASS synthetic mic, opt-in Dictate, review, personal recipe and selected contact",
  );
} finally {
  await browser.close();
}
