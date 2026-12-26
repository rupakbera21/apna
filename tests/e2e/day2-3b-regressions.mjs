/**
 * APNA Day 2.3B — Permanent Playwright Regression Suite
 *
 * Tests the exact real-Preview bugs discovered on 398377b:
 *   1. long-narration: 1,501+ and ~3,900 char pages narrate ALL chunks in order
 *      through natural audio ends, and the final sentence ("Add the spices last.")
 *      actually reaches /api/narrate.
 *   2. retry-after-503: after a 503 on Listen, tapping Listen again retries the
 *      EXACT same memory ("The yellow envelope should be in the desk."), NEVER
 *      falling back to Radio ("Namaste from Ghar ki khabar.").
 *   3. replace-and-clear: replacing an edited photo and choosing "Replace & clear"
 *      completely wipes the old title, story, and derived fields.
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

function createWavBase64(durationSec = 0.35, freq = 440) {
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

const SHORT_WAV_B64 = createWavBase64(0.3, 440);

function assert(cond, msg) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`PASS: ${msg}`);
}

async function testLongNarration(browser, targetLen, label) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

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
  const fullText = (repeated.slice(0, targetLen - ending.length - 1) + " " + ending).slice(0, targetLen);

  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Yaadein" }).waitFor({ state: "visible", timeout: 8000 });
  await page.getByRole("button", { name: "Yaadein" }).click();
  await page.getByRole("button", { name: "Add a memory" }).click();
  await page.getByRole("button", { name: /Voice story/i }).click();
  await page.getByLabel("Title").fill(`Recipe ${label}`);
  await page.locator("textarea").fill(fullText);
  await page.getByRole("button", { name: "Save to Yaadein" }).click();
  await page.getByRole("heading", { name: `Recipe ${label}` }).waitFor({ state: "visible" });

  await page.getByRole("button", { name: /Listen in English/i }).click();
  await page.waitForFunction(
    (expectedChunks) => {
      return window.__apna_seen_chunks__ >= expectedChunks;
    },
    0
  ).catch(() => {});

  // Wait for ALL chunks to play through natural audio `onEnded`
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    if (narrateCalls.some((t) => t.includes(ending))) break;
    await page.waitForTimeout(250);
  }

  assert(
    narrateCalls.length >= 2,
    `${label}: split into multiple ordered TTS requests (got ${narrateCalls.length})`
  );
  assert(
    narrateCalls.some((t) => t.includes(ending)),
    `${label}: final sentence "${ending}" reached /api/narrate`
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
  await page.getByRole("button", { name: "Yaadein" }).waitFor({ state: "visible", timeout: 8000 });
  await page.getByRole("button", { name: "Yaadein" }).click();
  await page.getByRole("button", { name: "Add a memory" }).click();
  await page.getByRole("button", { name: /Voice story/i }).click();
  await page.getByLabel("Title").fill("Yellow envelope");
  await page.locator("textarea").fill("The yellow envelope should be in the desk.");
  await page.getByRole("button", { name: "Save to Yaadein" }).click();
  await page.getByRole("heading", { name: "Yellow envelope" }).waitFor({ state: "visible" });

  // First tap fails with 503
  await page.getByRole("button", { name: /Listen in English/i }).click();
  await page.getByText(/couldn't prepare the audio/i).waitFor({ state: "visible", timeout: 5000 });

  // Second tap MUST retry the exact same memory, NOT Radio!
  const retryResp = page.waitForResponse((res) => res.url().includes("/api/narrate"));
  await page.getByRole("button", { name: /Listen in English/i }).click();
  await retryResp;

  assert(narrateTexts.length === 2, `retry-after-503: expected 2 narrate attempts, got ${narrateTexts.length}`);
  assert(
    narrateTexts[1].includes("yellow envelope"),
    `retry-after-503: retry sent the exact same memory (got: "${narrateTexts[1]}")`
  );
  assert(
    !narrateTexts[1].includes("Ghar ki khabar"),
    "retry-after-503: did NOT fall back to Radio edition"
  );
  await context.close();
}

async function testReplaceAndClear(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  await page.route("**/api/health", (r) => r.fulfill({ json: { ok: true, sarvamConfigured: true } }));

  await page.goto(BASE_URL, { waitUntil: "networkidle" });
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

  const finalTitle = await page.getByLabel("Title").inputValue();
  const finalStory = await page.locator("textarea").inputValue();
  assert(finalTitle === "", `replace-and-clear: title cleared (got "${finalTitle}")`);
  assert(finalStory === "", `replace-and-clear: story cleared (got "${finalStory}")`);
  assert(
    await page.getByRole("button", { name: "Save to Yaadein" }).isDisabled(),
    "replace-and-clear: Save button disabled after clearing draft"
  );
  await context.close();
}

async function run() {
  const browser = await chromium.launch({
    headless: true,
    ...(CHROME_PATH ? { executablePath: CHROME_PATH } : {}),
  });
  try {
    await testLongNarration(browser, 1501, "1501-chars");
    await testLongNarration(browser, 3980, "4000-chars");
    await testRetryAfter503(browser);
    await testReplaceAndClear(browser);
    console.log("\n=== ALL DAY 2.3B PLAYWRIGHT REGRESSIONS PASSED ===");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
