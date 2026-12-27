// Local public build only. Every provider and storage request is intercepted.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(
  process.env.PW_CORE_PATH || "playwright-core",
);
const base = process.env.APNA_BASE_URL || "http://127.0.0.1:46935";
const scripts = {
  hi: "Devanagari",
  bn: "Bengali",
  ta: "Tamil",
  te: "Telugu",
  mr: "Devanagari",
  kn: "Kannada",
  ml: "Malayalam",
  gu: "Gujarati",
  pa: "Gurmukhi",
  or: "Oriya",
};
function createWavBase64(durationSec = 0.4, freq = 440) {
  const sampleRate = 16000;
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < numSamples; i++) {
    buf.writeInt16LE(
      Math.round(Math.sin((2 * Math.PI * freq * i) / sampleRate) * 6000),
      44 + i * 2,
    );
  }
  return buf.toString("base64");
}
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
});
const audioBase64 = createWavBase64(0.24);
async function run([short, script], index) {
  const code = short + "-IN",
    native = new RegExp("\\p{Script=" + script + "}", "u");
  const page = await browser.newPage({
    viewport: { width: index % 2 ? 390 : 360, height: 780 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(35000);
  const errors = [],
    spoken = [],
    translations = [];
  const id = (k) => page.getByTestId(k);
  const fit = async () =>
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      code + " overflow",
    );
  await page.addInitScript(() => {
    window.plays = 0;
    document.addEventListener("playing", () => window.plays++, true);
  });
  const editions = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/**", (r) => {
    const path = new URL(r.request().url()).pathname;
    if (path === "/api/edition") {
      const body = r.request().postDataJSON();
      editions.push(body);
      const note = body.notes[0];
      return r.fulfill({
        json: {
          id: "typed-" + code,
          familyId: "sharma-sandbox",
          headline: note.transcript,
          spokenScript: note.transcript,
          speaker: "Rohan",
          certainty: "question",
          deliveryTone: "everyday",
          sourceIds: [note.id],
          languageCode: body.targetLanguage,
          sourceRevisions: ["rev1"],
          createdAt: new Date().toISOString(),
          isLiveModel: false,
          isLiveAudio: false,
        },
      });
    }
    if (path === "/api/narrate") {
      spoken.push(r.request().postDataJSON());
      return r.fulfill({
        json: {
          audioBase64,
          mimeType: "audio/wav",
          modelId: "bulbul:v4-flash",
          speaker: "test",
          isLive: false,
        },
      });
    }
    if (path === "/api/yaadein/translate") {
      translations.push(r.request().postDataJSON());
      return r.fulfill({ json: { translatedText: "test translation" } });
    }
    if (path.startsWith("/api/family") || r.request().method() !== "GET")
      errors.push(path);
    return r.fulfill({ status: 404, json: {} });
  });
  async function play(button) {
    const count = spoken.length;
    const before = await page.evaluate(() => window.plays);
    await button.click();
    await page.waitForFunction((n) => window.plays > n, before);
    assert.equal(spoken.length, count + 1);
    assert.equal(spoken[count].languageCode, code);
    assert.match(spoken[count].text, native);
    return spoken[count].text;
  }
  try {
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await id("ghar-lang-btn").click();
    await page.locator('[data-lang-option="' + code + '"]').click();
    await page.waitForFunction(
      (c) => document.documentElement.lang === c,
      code,
    );
    await fit();
    for (const key of ["ghar-ask-dadi", "ghar-see-recipe"])
      assert.match(await id(key).innerText(), native);
    assert.equal(spoken.length, 0);
    await page.locator(".apna-listen-btn").click();
    await play(page.locator(".apna-play-circle"));
    await fit();
    await page.getByRole("button", { name: "Back to Ghar" }).click();
    await id("ghar-see-recipe").click();
    assert.match(await id("read-lines").innerText(), native);
    await id("read-lines").click();
    await id("next-line").click();
    await id("next-line").click();
    const panel = id("reading-panel");
    assert.equal(await panel.locator("select").inputValue(), code);
    const playMemory = page.locator('[data-saathi-control="memory-play"]');
    const line = await play(playMemory);
    assert.match(line, /[4४৪੪૪୪]/u);
    assert.equal(translations.length, 0);
    assert((await page.innerText("body")).includes("नमक — ४ चम्मच"));
    await fit();
    const question = await page.locator("textarea").getAttribute("placeholder");
    assert.match(question, native);
    await id("take-question").click();
    await page.getByRole("heading", { name: question }).waitFor();
    assert((await page.innerText("body")).includes("नमक — ४ चम्मच"));
    assert.equal(await play(id("listen-question")), question);
    await id("call-preview").click();
    const dialog = await page.getByRole("dialog").innerText();
    assert.match(dialog, /Dadi|दादी/);
    assert.match(dialog, native);
    await fit();
    // Reload checks that the actor's language survives, but the demo text does not.
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      (c) => document.documentElement.lang === c,
      code,
    );
    await id("ghar-action-send").click();
    await page
      .getByRole("button", { name: /Or type your note|या जवाब लिखें/ })
      .click();
    await page.locator("textarea").fill(question);
    await page
      .getByRole("button", { name: /Review update|जवाब जाँचें/ })
      .click();
    await page.locator("select").selectOption("dadi");
    assert.equal(await page.locator("select").inputValue(), "dadi");
    assert.equal(editions.length, 0);
    await page
      .getByRole("button", { name: /Send only|सिर्फ़ जवाब भेजें/ })
      .click();
    await page.locator(".apna-play-circle").waitFor();
    assert.equal(editions.length, 1);
    assert.equal(editions[0].targetLanguage, code);
    assert.equal(editions[0].notes[0].locale, code);
    assert.equal(editions[0].notes[0].recipientId, undefined);
    assert.equal(await play(page.locator(".apna-play-circle")), question);
    assert.deepEqual(errors, []);
    console.log("PASS", code, line);
  } catch (e) {
    console.error(code, (await page.innerText("body")).slice(0, 350));
    throw e;
  } finally {
    await page.close();
  }
}
try {
  const rows = Object.entries(scripts);
  for (let i = 0; i < rows.length; i += 2)
    await Promise.all(rows.slice(i, i + 2).map((row, j) => run(row, i + j)));
} finally {
  await browser.close();
}
