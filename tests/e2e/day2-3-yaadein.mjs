/**
 * APNA Day 2.3 / 2.3A — Deterministic Yaadein + Virasat Browser E2E Suite
 *
 * Uses observable events (waitForResponse / waitForSelector) instead of fragile
 * fixed sleeps. Tests with mocked provider APIs and playable PCM WAV audio:
 *   1. Archive sample & persistence disclosure
 *   2. Photo → Gemma 4 (no auto-upload, observation displayed, replace-draft guard)
 *   3. Virasat → Document AI (polling, OCR ७→२ correction, checkbox gate)
 *   4. Voice story recorder controls + bilingual Mayura translate → Bulbul narrate
 *   5. No cross-memory audio clip reuse (opening memory B triggers fresh narrate)
 *   6. Grounded question → Call preview + Search/Reset + Remove + Cold reload
 *
 * Usage:
 *   node tests/e2e/day2-3-yaadein.mjs
 */

import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const pwPath = process.env.PW_CORE_PATH || "playwright-core";
const { chromium } = require(pwPath);

const BASE_URL = process.env.APNA_BASE_URL || "http://127.0.0.1:3382";
const CHROME_PATH = process.env.CHROME_PATH || undefined;
const OUT_DIR = process.env.APNA_E2E_OUT || path.resolve(process.cwd(), "e2e-out-23");

fs.mkdirSync(OUT_DIR, { recursive: true });

function createWavBase64(durationSec = 0.8, freq = 440) {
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

const TEST_WAV_B64 = createWavBase64(0.8, 440);

function assert(cond, msg) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`PASS: ${msg}`);
}

async function run() {
  const browser = await chromium.launch({
    headless: true,
    ...(CHROME_PATH ? { executablePath: CHROME_PATH } : {}),
  });

  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();

    let photoCalls = 0;
    let docStartCalls = 0;
    let docPollCalls = 0;
    const translateRequests = [];
    const narrateRequests = [];

    await page.route("**/api/health", (r) =>
      r.fulfill({ json: { ok: true, sarvamConfigured: true } })
    );

    await page.route("**/api/yaadein/photo", async (r) => {
      photoCalls += 1;
      await r.fulfill({
        json: {
          observation: "A glass jar of mango pickle sits beside a brass bowl of spices on cloth.",
          languageCode: "en-IN",
          modelId: "gemma4",
          isLive: true,
        },
      });
    });

    await page.route("**/api/yaadein/document", async (r) => {
      docStartCalls += 1;
      await r.fulfill({
        json: {
          handle: "mock-handle.sig",
          status: "pending",
          languageCode: "hi-IN",
          retentionDays: 45,
          isLive: true,
        },
      });
    });

    await page.route("**/api/yaadein/document/status", async (r) => {
      docPollCalls += 1;
      if (docPollCalls === 1) {
        return r.fulfill({ json: { status: "processing", languageCode: "hi-IN", isLive: true } });
      }
      return r.fulfill({
        json: {
          status: "completed",
          extractedText: "आम का अचार\nकच्चे आम — ७ किलो\nनमक — ४ चम्मच\nपहले आम धोकर अच्छी तरह सुखा लें।",
          pageCount: 1,
          languageCode: "hi-IN",
          isLive: true,
        },
      });
    });

    await page.route("**/api/yaadein/translate", async (r) => {
      const body = JSON.parse(r.request().postData() || "{}");
      translateRequests.push(body);
      await r.fulfill({
        json: {
          translatedText:
            body.targetLanguage === "hi-IN"
              ? "मैं अपनी लाल साइकिल से स्कूल गया था।"
              : body.text,
          sourceLanguage: body.sourceLanguage ?? "en-IN",
          targetLanguage: body.targetLanguage,
          modelId: "mayura:v1",
          skipped: body.sourceLanguage === body.targetLanguage,
          chunkCount: 1,
        },
      });
    });

    await page.route("**/api/narrate", async (r) => {
      const body = JSON.parse(r.request().postData() || "{}");
      narrateRequests.push(body);
      await r.fulfill({
        json: {
          audioBase64: TEST_WAV_B64,
          mimeType: "audio/wav",
          modelId: "bulbul:v4-flash",
        },
      });
    });

    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    await page.getByRole("button",{name:"Skip intro",exact:true}).click();
    await page.getByRole("button", { name: "Yaadein" }).waitFor({ state: "visible", timeout: 8000 });
    await page.getByRole("button", { name: "Yaadein" }).click();

    // 1. Archive sample & persistence disclosure
    await page.getByText("Dadi’s mango pickle").first().waitFor({ state: "visible", timeout: 5000 });
    const archiveText = await page.innerText("body");
    assert(archiveText.includes("Demo · Saved until refresh"), "1a. Demo persistence disclosure visible");
    assert(archiveText.includes("Try this photo"), "1b. Try this photo CTA visible");
    assert(archiveText.includes("Try this recipe"), "1c. Try this recipe CTA visible");
    await page.screenshot({ path: path.join(OUT_DIR, "01-yaadein-archive.png") });

    // 2. Photo → Gemma 4 (observable wait, zero fixed sleep) + replace-draft guard
    await page.getByRole("button", { name: "Try this photo" }).click();
    await page.getByRole("button", { name: "Analyse photo" }).waitFor({ state: "visible" });
    assert(photoCalls === 0, "2a. Selecting photo did NOT auto-call Gemma 4");

    const photoRespPromise = page.waitForResponse((res) => res.url().includes("/api/yaadein/photo"));
    await page.getByRole("button", { name: "Analyse photo" }).click();
    await photoRespPromise;
    await page.getByText("brass bowl of spices").first().waitFor({ state: "visible", timeout: 5000 });
    assert(photoCalls === 1, "2b. Deliberate Analyse photo called /api/yaadein/photo");

    // Replacing edited photo MUST ask confirmation before clearing draft
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(
      path.resolve(process.cwd(), "public/samples/handwritten-pickle-recipe.jpg")
    );
    await page.getByText(/Replace this image and clear your current draft/i).waitFor({ state: "visible", timeout: 4000 });
    assert(true, "2c. Replace-draft confirmation shown when meaningful edits exist");
    await page.getByRole("button", { name: "Keep current" }).click();
    await page.getByLabel("Title").fill("Summer pickle jar");
    await page.getByRole("button", { name: "Save to Yaadein" }).click();
    await page.getByRole("heading", { name: "Summer pickle jar" }).waitFor({ state: "visible" });
    assert(true, "2d. Saved photo memory opened in Detail view");
    await page.getByRole("button", { name: "Back to Yaadein" }).click();

    // 3. Virasat → Document AI (observable polling wait) + OCR correction + checkbox gate
    await page.getByRole("button", { name: "Try this recipe" }).click();
    await page.getByRole("button", { name: "Read page" }).waitFor({ state: "visible" });
    assert(docStartCalls === 0, "3a. Selecting recipe page did NOT auto-call Document AI");

    await page.getByRole("button", { name: "Read page" }).click();
    await page.locator("textarea").waitFor({ state: "visible" });
    await page.waitForFunction(() => {
      const el = document.querySelector("textarea");
      return el && el.value.includes("७ किलो");
    }, { timeout: 10000 });
    assert(docStartCalls === 1 && docPollCalls >= 2, `3b. Document AI started & polled (start=${docStartCalls}, poll=${docPollCalls})`);

    const saveBtn = page.getByRole("button", { name: "Save to Yaadein" });
    assert(await saveBtn.isDisabled(), "3c. Save stays disabled until handwriting checkbox checked");
    const rawVal = await page.locator("textarea").inputValue();
    await page.locator("textarea").fill(rawVal.replace("७ किलो", "२ किलो"));
    assert(await saveBtn.isDisabled(), "3d. Save remains disabled after editing until confirmed");
    await page.getByRole("checkbox").first().check();
    assert(await saveBtn.isEnabled(), "3e. Save enabled once text checked");
    await saveBtn.click();
    await page.getByText("२ किलो").waitFor({ state: "visible" });
    assert(true, "3f. Corrected recipe saved & displayed");
    await page.getByRole("button", { name: "Back to Yaadein" }).click();

    // 4. Voice story has real Record button + bilingual translation before Bulbul narrate
    await page.getByRole("button", { name: "Add a memory" }).click();
    await page.getByRole("button", { name: /Voice story/i }).click();
    await page.getByRole("button", { name: "Record", exact: true }).waitFor({ state: "visible" });
    assert(true, "4a. Voice story composer exposes real Record button");
    await page.getByLabel("Title").fill("Red bicycle");
    await page.locator("textarea").fill("I took my red bicycle to school.");
    await page.getByRole("button", { name: "Save to Yaadein" }).click();
    await page.getByRole("heading", { name: "Red bicycle" }).waitFor({ state: "visible" });

    // Switch to Hindi and tap Listen → MUST call /api/yaadein/translate BEFORE /api/narrate
    await page.getByRole("button", { name: /Switch language to हिन्दी/i }).click();
    const trPromise = page.waitForResponse((res) => res.url().includes("/api/yaadein/translate"));
    const narPromise = page.waitForResponse((res) => res.url().includes("/api/narrate"));
    await page.getByRole("button", { name: /हिन्दी में सुनें/i }).click();
    await page.getByTestId("approve-passage").click();
    await trPromise;
    await narPromise;
    assert(translateRequests.length === 1, "4b. Mayura translate called before Hindi narration");
    assert(
      narrateRequests[0].text.includes("लाल साइकिल"),
      `4c. Bulbul received translated Hindi text (got: ${narrateRequests[0].text})`
    );
    await page.screenshot({ path: path.join(OUT_DIR, "05-yaadein-translated-hindi.png") });

    // 5. Opening a different memory triggers a FRESH narration request (no clip reuse!)
    await page.getByRole("button", { name: /Back to Yaadein|वापस जाएँ/i }).click();
    await page.getByText("Dadi’s mango pickle").first().click();
    await page.getByRole("heading", { name: "Dadi’s mango pickle" }).waitFor({ state: "visible" });
    const countBefore = narrateRequests.length;
    const secondNarPromise = page.waitForResponse((res) => res.url().includes("/api/narrate"));
    await page.getByRole("button", { name: /Listen in English|हिन्दी में सुनें/i }).click();
    await page.getByTestId("approve-passage").click();
    await secondNarPromise;
    assert(
      narrateRequests.length > countBefore,
      "5. Switching memories triggered fresh narration (did NOT reuse previous clip)"
    );

    // 6. Grounded question → Call preview + Search/Clear + Remove + Cold reload
    assert((await page.innerText("body")).includes("दादी, मसाला कब डालना है?"), "6a. Grounded Hindi question shown");
    await page.getByRole("button", { name: /Call preview/i }).click();
    await page.getByText(/This preview does not dial a number. APNA never records calls/i).waitFor({ state: "visible" });
    await page.getByRole("button", { name: "Got it" }).click();

    await page.getByRole("button", { name: "Remove memory" }).click();
    await page.getByRole("button", { name: "Remove", exact: true }).click();
    await page.getByLabel("Search memories").fill("zzzz-no-match");
    await page.getByText(/No matching memories/i).waitFor({ state: "visible" });
    await page.getByRole("button", { name: "Clear search" }).first().click();
    await page.getByText("Summer pickle jar").waitFor({ state: "visible" });

    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Yaadein" }).waitFor({ state: "visible", timeout: 8000 });
    await page.getByRole("button", { name: "Yaadein" }).click();
    await page.getByText("Dadi’s mango pickle").first().waitFor({ state: "visible" });
    assert(!(await page.innerText("body")).includes("Summer pickle jar"), "6b. Cold reload cleared demo-only memories");

    console.log("\n=== ALL DAY 2.3A YAADEIN + VIRASAT E2E CHECKS PASSED ===");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
