/**
 * APNA Day 2.3B / 2.3C — Permanent Playwright Regression Suite
 *
 * Covers:
 *   1. long-narration: exact 1,501 and 4,000 char pages narrate ALL chunks in order
 *      through natural audio ends, and the final sentence ("Add the spices last.")
 *      actually reaches /api/narrate.
 *   2. retry-after-503: after a 503 on Listen, tapping Listen again retries the
 *      EXACT same memory ("The yellow envelope should be in the desk."), NEVER
 *      falling back to Radio ("Namaste from Ghar ki khabar.").
 *   3. mid-story-retry: 1,501-char story where chunk 2 returns 503 once; retry
 *      resumes ONLY at chunk 2 (no duplicate chunk 1).
 *   4. replace-and-clear: replacing an edited photo and choosing "Replace & clear"
 *      completely wipes the old title, story, and derived fields.
 *   5. reset-clears-yaadein: Demo Family → Reset sample data removes saved user
 *      memories from Yaadein.
 *   6. hindi-on-english-ui: typing Hindi on English UI saves locale hi-IN and
 *      translates via Mayura before calling Bulbul for English narration.
 *
 * Usage:
 *   node tests/e2e/day2-3b-regressions.mjs
 */

import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const pwPath = process.env.PW_CORE_PATH || "playwright-core";
const { chromium } = require(pwPath);

const BASE_URL = process.env.APNA_BASE_URL || "http://127.0.0.1:3382";
const CHROME_PATH = process.env.CHROME_PATH || undefined;

function createWavBase64(durationSec = 0.25, freq = 440) {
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
    const sample = Math.sin((2 * Math.PI * freq * i) / sampleRate) * 0.2;
    buf.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }
  return buf.toString("base64");
}

const SHORT_WAV_B64 = createWavBase64(0.25, 440);

function assert(cond, msg) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`PASS: ${msg}`);
}

async function testLongNarration(browser, targetLen, label) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  await page.addInitScript(() => {
    window.finishedParts = [];
    document.addEventListener("ended", event => {
      if (event.target instanceof HTMLAudioElement) window.finishedParts.push(event.target.currentSrc);
    }, true);
  });
  const narrateCalls = [];
  await page.route("**/api/health", (r) => r.fulfill({ json: { ok: true, sarvamConfigured: true } }));
  await page.route("**/api/narrate", async (r) => {
    const body = JSON.parse(r.request().postData() || "{}");
    narrateCalls.push(body.text);
    await r.fulfill({
      json: { audioBase64: SHORT_WAV_B64, mimeType: "audio/wav", modelId: "bulbul:v4-flash" },
    });
  });

  const baseSentence = "Wash the mangoes and dry them well in the warm morning sun. ";
  const ending = "Add the spices last.";
  const repeated = baseSentence.repeat(Math.ceil((targetLen - ending.length) / baseSentence.length));
  const fullText = repeated.slice(0, targetLen - ending.length - 1) + " " + ending;
  assert(fullText.length === targetLen, `${label}: fixture length is exact (${fullText.length})`);

  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.getByRole("button",{name:"Skip intro",exact:true}).click();
  await page.getByRole("button", { name: "Yaadein" }).waitFor({ state: "visible", timeout: 8000 });
  await page.getByRole("button", { name: "Yaadein" }).click();
  await page.getByRole("button", { name: "Add a memory" }).click();
  await page.getByRole("button", { name: /Voice story/i }).click();
  await page.getByLabel("Title").fill(`Recipe ${label}`);
  await page.locator("textarea").fill(fullText);
  await page.getByRole("button", { name: "Save to Yaadein" }).click();
  await page.getByRole("heading", { name: `Recipe ${label}` }).waitFor({ state: "visible" });

  await page.getByRole("button", { name: /Listen in English/i }).click();
  await page.getByTestId("approve-passage").click();

  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    if (narrateCalls.some((t) => t.includes(ending))) break;
    await page.waitForTimeout(200);
  }

  assert(
    narrateCalls.length >= 2,
    `${label}: split into multiple ordered TTS requests (got ${narrateCalls.length})`
  );
  assert(
    narrateCalls.some((t) => t.includes(ending)),
    `${label}: final sentence "${ending}" reached /api/narrate`
  );
  await page.waitForFunction(n => window.finishedParts.length === n, narrateCalls.length);
  const firstRun = await page.evaluate(() => window.finishedParts);
  await page.locator('[data-saathi-control="memory-play"]').click();
  await page.waitForFunction(n => window.finishedParts.length === n * 2, firstRun.length);
  const replay = await page.evaluate(n => window.finishedParts.slice(n), firstRun.length);
  assert(narrateCalls.length === firstRun.length && replay.every((src,i) => src === firstRun[i]),
    label + ": replayed every cached part in order with zero extra requests");
  await context.close();
}

async function testSinglePartReplay(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  let narrateCalls = 0;
  await page.addInitScript(() => {
    window.__apnaAudioEvents = [];
    document.addEventListener("playing", (e) => {
      if (e.target && e.target.tagName === "AUDIO") {
        window.__apnaAudioEvents.push({ type: "playing", src: e.target.currentSrc || e.target.src });
      }
    }, true);
    document.addEventListener("ended", (e) => {
      if (e.target && e.target.tagName === "AUDIO") {
        window.__apnaAudioEvents.push({ type: "ended", src: e.target.currentSrc || e.target.src });
      }
    }, true);
  });

  await page.route("**/api/health", (r) => r.fulfill({ json: { ok: true, sarvamConfigured: true } }));
  await page.route("**/api/narrate", async (r) => {
    narrateCalls += 1;
    await r.fulfill({
      json: { audioBase64: SHORT_WAV_B64, mimeType: "audio/wav", modelId: "bulbul:v4-flash" },
    });
  });

  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.getByRole("button",{name:"Skip intro",exact:true}).click();
  await page.getByRole("button", { name: "Yaadein" }).waitFor({ state: "visible", timeout: 8000 });
  await page.getByRole("button", { name: "Yaadein" }).click();
  await page.getByRole("button", { name: "Add a memory" }).click();
  await page.getByRole("button", { name: /Voice story/i }).click();
  await page.getByLabel("Title").fill("Trip story");
  await page.locator("textarea").fill("We took a trip today.");
  await page.getByRole("button", { name: "Save to Yaadein" }).click();
  await page.getByRole("heading", { name: "Trip story" }).waitFor({ state: "visible" });

  // First playback
  await page.getByRole("button", { name: /Listen in English/i }).click();
  await page.getByTestId("approve-passage").click();
  await page.waitForFunction(() => (window.__apnaAudioEvents || []).filter((e) => e.type === "ended").length >= 1, { timeout: 6000 });
  assert(narrateCalls === 1, "single-part-replay: first listen called /api/narrate once");

  // One-tap cached replay
  await page.getByRole("button", { name: /Listen in English/i }).click();
  await page.waitForFunction(() => (window.__apnaAudioEvents || []).filter((e) => e.type === "ended").length >= 2, { timeout: 6000 });
  const events = await page.evaluate(() => window.__apnaAudioEvents);
  const endedSrcs = events.filter((e) => e.type === "ended").map((e) => e.src);
  assert(endedSrcs.length === 2 && endedSrcs[0] === endedSrcs[1], "single-part-replay: second ended event fired on same cached clip");
  assert(narrateCalls === 1, "single-part-replay: zero extra /api/narrate calls on cached replay");
  await context.close();
}

async function testMidStoryRetry(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  const narrateCalls = [];
  let failedChunk2Once = false;

  await page.addInitScript(() => {
    window.__apnaAudioEvents = [];
    document.addEventListener("playing", (e) => {
      if (e.target && e.target.tagName === "AUDIO") {
        window.__apnaAudioEvents.push({ type: "playing", src: e.target.currentSrc || e.target.src });
      }
    }, true);
    document.addEventListener("ended", (e) => {
      if (e.target && e.target.tagName === "AUDIO") {
        window.__apnaAudioEvents.push({ type: "ended", src: e.target.currentSrc || e.target.src });
      }
    }, true);
  });

  await page.route("**/api/health", (r) => r.fulfill({ json: { ok: true, sarvamConfigured: true } }));
  await page.route("**/api/narrate", async (r) => {
    const body = JSON.parse(r.request().postData() || "{}");
    narrateCalls.push(body.text);
    if (body.text.includes("FINAL-PART") && !failedChunk2Once) {
      failedChunk2Once = true;
      return r.fulfill({ status: 503, json: { error: "temp", code: "UPSTREAM_ERROR", retryable: true } });
    }
    return r.fulfill({
      json: { audioBase64: SHORT_WAV_B64, mimeType: "audio/wav", modelId: "bulbul:v4-flash" },
    });
  });

  const filler = "Wash the mangoes and dry them well in the warm morning sun. ".repeat(23);
  const fullText = `${filler}FINAL-PART of the recipe.`;

  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.getByRole("button",{name:"Skip intro",exact:true}).click();
  await page.getByRole("button", { name: "Yaadein" }).waitFor({ state: "visible", timeout: 8000 });
  await page.getByRole("button", { name: "Yaadein" }).click();
  await page.getByRole("button", { name: "Add a memory" }).click();
  await page.getByRole("button", { name: /Voice story/i }).click();
  await page.getByLabel("Title").fill("Mid retry test");
  await page.locator("textarea").fill(fullText);
  await page.getByRole("button", { name: "Save to Yaadein" }).click();
  await page.getByRole("heading", { name: "Mid retry test" }).waitFor({ state: "visible" });

  await page.getByRole("button", { name: /Listen in English/i }).click();
  await page.getByTestId("approve-passage").click();
  await page.getByText(/couldn't prepare the audio/i).waitFor({ state: "visible", timeout: 8000 });
  const eventsBeforeRetry = await page.evaluate(() => window.__apnaAudioEvents.length);
  const beforeRetryCount = narrateCalls.length;
  assert(failedChunk2Once, "mid-story-retry: chunk 2 failed once with 503");

  const retryResp = page.waitForResponse((res) => res.url().includes("/api/narrate"));
  await page.getByRole("button", { name: /Listen in English/i }).click();
  await retryResp;
  await page.waitForFunction(
    (minLen) => (window.__apnaAudioEvents || []).filter((e) => e.type === "ended").length >= minLen,
    2,
    { timeout: 6000 }
  );
  const eventsAfterRetry = await page.evaluate(
    (start) => window.__apnaAudioEvents.slice(start),
    eventsBeforeRetry
  );
  const playingAfterRetry = eventsAfterRetry.filter((e) => e.type === "playing").length;

  assert(
    narrateCalls.length === beforeRetryCount + 1 && narrateCalls[narrateCalls.length - 1].includes("FINAL-PART"),
    "mid-story-retry: resumed directly at failed chunk 2 without re-requesting chunk 1"
  );
  assert(
    playingAfterRetry === 1,
    `mid-story-retry: exactly 1 playing event after retry (chunk 2 only, no cached chunk 1 replay; got ${playingAfterRetry})`
  );
  await context.close();
}

async function testRetryAfter503(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  const narrateTexts = [];
  let attempt = 0;

  await page.route("**/api/health", (r) => r.fulfill({ json: { ok: true, sarvamConfigured: true } }));
  await page.route("**/api/narrate", async (r) => {
    attempt += 1;
    const body = JSON.parse(r.request().postData() || "{}");
    narrateTexts.push(body.text);
    if (attempt === 1) {
      return r.fulfill({ status: 503, json: { error: "Temporary outage", code: "UPSTREAM_ERROR", retryable: true } });
    }
    return r.fulfill({
      json: { audioBase64: SHORT_WAV_B64, mimeType: "audio/wav", modelId: "bulbul:v4-flash" },
    });
  });

  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.getByRole("button",{name:"Skip intro",exact:true}).click();
  await page.getByRole("button", { name: "Yaadein" }).waitFor({ state: "visible", timeout: 8000 });
  await page.getByRole("button", { name: "Yaadein" }).click();
  await page.getByRole("button", { name: "Add a memory" }).click();
  await page.getByRole("button", { name: /Voice story/i }).click();
  await page.getByLabel("Title").fill("Yellow envelope");
  await page.locator("textarea").fill("The yellow envelope should be in the desk.");
  await page.getByRole("button", { name: "Save to Yaadein" }).click();
  await page.getByRole("heading", { name: "Yellow envelope" }).waitFor({ state: "visible" });

  await page.getByRole("button", { name: /Listen in English/i }).click();
  await page.getByTestId("approve-passage").click();
  await page.getByText(/couldn't prepare the audio/i).waitFor({ state: "visible", timeout: 5000 });

  const retryResp = page.waitForResponse((res) => res.url().includes("/api/narrate"));
  await page.getByRole("button", { name: /Listen in English/i }).click();
  await retryResp;

  assert(narrateTexts.length === 2, `retry-after-503: expected 2 narrate attempts, got ${narrateTexts.length}`);
  assert(
    narrateTexts[1].includes("yellow envelope"),
    `retry-after-503: retry sent exact same memory (got: "${narrateTexts[1]}")`
  );
  assert(!narrateTexts[1].includes("Ghar ki khabar"), "retry-after-503: did NOT fall back to Radio");
  await context.close();
}

async function testReplaceAndClear(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  await page.route("**/api/health", (r) => r.fulfill({ json: { ok: true, sarvamConfigured: true } }));

  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.getByRole("button",{name:"Skip intro",exact:true}).click();
  await page.getByRole("button", { name: "Yaadein" }).waitFor({ state: "visible", timeout: 8000 });
  await page.getByRole("button", { name: "Yaadein" }).click();
  await page.getByRole("button", { name: "Try this photo" }).click();

  await page.getByLabel("Title").fill("Old pickle title");
  await page.locator("textarea").fill("Old jar story about summer.");
  await page.locator('input[type="file"]').setInputFiles(
    path.resolve(process.cwd(), "public/samples/handwritten-pickle-recipe.jpg")
  );
  await page.getByText(/Replace this image and clear your current draft/i).waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Replace & clear" }).click();

  await page.waitForFunction(() => {
    const inputs = Array.from(document.querySelectorAll("input[type='text']"));
    const ta = document.querySelector("textarea");
    return (!ta || ta.value === "") && inputs.every((i) => !i.value.includes("Old pickle"));
  }, { timeout: 5000 });

  assert((await page.getByLabel("Title").inputValue()) === "", "replace-and-clear: title cleared");
  assert((await page.locator("textarea").inputValue()) === "", "replace-and-clear: story cleared");
  assert(
    await page.getByRole("button", { name: "Save to Yaadein" }).isDisabled(),
    "replace-and-clear: Save button disabled after clearing draft"
  );
  await context.close();
}

async function testResetAndHindiDetection(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  const translateBodies = [];
  const narrateBodies = [];

  await page.route("**/api/health", (r) => r.fulfill({ json: { ok: true, sarvamConfigured: true } }));
  await page.route("**/api/yaadein/translate", async (r) => {
    const body = JSON.parse(r.request().postData() || "{}");
    translateBodies.push(body);
    await r.fulfill({
      json: {
        translatedText: "Wash the mangoes and dry them in the sun.",
        sourceLanguage: body.sourceLanguage,
        targetLanguage: body.targetLanguage,
        modelId: "mayura:v1",
        skipped: false,
        chunkCount: 1,
      },
    });
  });
  await page.route("**/api/narrate", async (r) => {
    const body = JSON.parse(r.request().postData() || "{}");
    narrateBodies.push(body);
    await r.fulfill({
      json: { audioBase64: SHORT_WAV_B64, mimeType: "audio/wav", modelId: "bulbul:v4-flash" },
    });
  });

  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.getByRole("button",{name:"Skip intro",exact:true}).click();
  await page.getByRole("button", { name: "Yaadein" }).waitFor({ state: "visible", timeout: 8000 });
  await page.getByRole("button", { name: "Yaadein" }).click();
  await page.getByRole("button", { name: "Add a memory" }).click();
  await page.getByRole("button", { name: /Voice story/i }).click();
  await page.getByLabel("Title").fill("Bike test");
  // Type HINDI on ENGLISH UI → must detect hi-IN and translate before English narration!
  await page.locator("textarea").fill("आम धोकर धूप में सुखा लो।");
  await page.getByRole("button", { name: "Save to Yaadein" }).click();
  await page.getByRole("heading", { name: "Bike test" }).waitFor({ state: "visible" });

  const trPromise = page.waitForResponse((r) => r.url().includes("/api/yaadein/translate"));
  const narPromise = page.waitForResponse((r) => r.url().includes("/api/narrate"));
  await page.getByRole("button", { name: /Listen in English/i }).click();
  await page.getByTestId("approve-passage").click();
  await trPromise;
  await narPromise;

  assert(
    translateBodies.length === 1 && translateBodies[0].sourceLanguage === "hi-IN",
    "hindi-on-english-ui: detected hi-IN and called Mayura translate before English TTS"
  );
  assert(
    narrateBodies[0].text.includes("Wash the mangoes"),
    "hindi-on-english-ui: Bulbul received translated English text"
  );

  // Now test Family → Reset sample data clears saved Demo memory!
  await page.getByRole("button", { name: /Back to Yaadein|वापस जाएँ/i }).click();
  await page.getByText("Bike test").waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Family", exact: true }).click();
  await page.getByRole("button", { name: /Reset this demo|Reset sample data/i }).click();
  await page.getByRole("button", { name: /Reset this demo|Reset sample data/i }).last().click();
  await page.getByRole("button", { name: "Yaadein" }).waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Yaadein" }).click();
  const afterReset = await page.innerText("body");
  assert(!afterReset.includes("Bike test"), "reset-clears-yaadein: Bike test removed after sample reset");
  assert(afterReset.includes("Dadi’s mango pickle"), "reset-clears-yaadein: starter sample restored");

  await context.close();
}

async function run() {
  const browser = await chromium.launch({
    headless: true,
    ...(CHROME_PATH ? { executablePath: CHROME_PATH } : {}),
  });
  try {
    await testSinglePartReplay(browser);
    await testLongNarration(browser, 1501, "1501-chars");
    await testLongNarration(browser, 4000, "4000-chars");
    await testMidStoryRetry(browser);
    await testRetryAfter503(browser);
    await testReplaceAndClear(browser);
    await testResetAndHindiDetection(browser);
    console.log("\n=== ALL DAY 2.3B/2.3C/2.3D PLAYWRIGHT REGRESSIONS PASSED ===");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
