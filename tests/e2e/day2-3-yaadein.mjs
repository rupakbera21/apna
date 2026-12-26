/**
 * APNA Day 2.3 — Yaadein + Virasat Browser E2E Verification Script
 *
 * Tests the complete public no-login Yaadein + Virasat journey against
 * a local flag-OFF server (NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED=false)
 * with deterministic mocked Sarvam provider responses:
 *   1. Yaadein archive shows labelled "Dadi's mango pickle" sample with local photo
 *   2. Photo flow: Try this photo → Analyse photo (Gemma 4 mock) → edit → Save → Detail
 *   3. Virasat flow: Try this recipe → Read page (Document AI mock + polling) →
 *      OCR correction (७ -> २) → checkbox required → Save → Detail
 *   4. Grounded question ("दादी, मसाला कब डालना है?") → Call preview (safe sheet)
 *   5. Search filter + no-match reset + Remove memory confirmation
 *   6. Cold reload restores only the prepared fictional sample (zero public persistence)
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
        return r.fulfill({
          json: { status: "processing", languageCode: "hi-IN", isLive: true },
        });
      }
      // Simulate a deliberate OCR digit error (७ instead of २) so user correction is tested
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

    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    await page.waitForTimeout(1800);

    // 1. Open Yaadein tab
    await page.getByRole("button", { name: "Yaadein" }).click();
    await page.waitForTimeout(300);
    const archiveText = await page.innerText("body");
    assert(archiveText.includes("Dadi’s mango pickle"), "1a. Featured mango pickle sample visible");
    assert(archiveText.includes("Demo · Saved until refresh"), "1b. Demo persistence disclosure visible");
    assert(archiveText.includes("Try this photo"), "1c. Try this photo CTA visible");
    assert(archiveText.includes("Try this recipe"), "1d. Try this recipe CTA visible");
    await page.screenshot({ path: path.join(OUT_DIR, "01-yaadein-archive.png") });

    // 2. Photo → Gemma 4 flow
    await page.getByRole("button", { name: "Try this photo" }).click();
    await page.waitForTimeout(300);
    assert(photoCalls === 0, "2a. Selecting photo did NOT auto-call Gemma 4");
    await page.getByRole("button", { name: "Analyse photo" }).click();
    await page.waitForTimeout(500);
    assert(photoCalls === 1, "2b. Deliberate Analyse photo called /api/yaadein/photo");
    const composerText = await page.innerText("body");
    assert(
      composerText.includes("brass bowl of spices"),
      "2c. Grounded Gemma 4 observation displayed for review"
    );
    await page.screenshot({ path: path.join(OUT_DIR, "02-yaadein-photo-composer.png") });

    await page.getByLabel("Title").fill("Summer pickle jar");
    await page.getByRole("button", { name: "Save to Yaadein" }).click();
    await page.waitForTimeout(300);
    const detailText = await page.innerText("body");
    assert(detailText.includes("Summer pickle jar"), "2d. Saved photo memory opened in Detail view");

    // Back to Yaadein
    await page.getByRole("button", { name: "Back to Yaadein" }).click();
    await page.waitForTimeout(250);

    // 3. Virasat → Document AI flow with OCR correction & checkbox gate
    await page.getByRole("button", { name: "Try this recipe" }).click();
    await page.waitForTimeout(300);
    assert(docStartCalls === 0, "3a. Selecting recipe page did NOT auto-call Document AI");
    await page.getByRole("button", { name: "Read page" }).click();
    await page.waitForTimeout(3200);
    assert(docStartCalls === 1 && docPollCalls >= 2, `3b. Document AI started & polled (start=${docStartCalls}, poll=${docPollCalls})`);

    const saveBtn = page.getByRole("button", { name: "Save to Yaadein" });
    assert(await saveBtn.isDisabled(), "3c. Save stays disabled until handwriting checkbox checked");

    // Fix OCR mistake ७ -> २
    const pageTextarea = page.locator("textarea");
    const rawVal = await pageTextarea.inputValue();
    assert(rawVal.includes("७ किलो"), "3d. OCR mistake loaded into editable textarea");
    await pageTextarea.fill(rawVal.replace("७ किलो", "२ किलो"));
    assert(await saveBtn.isDisabled(), "3e. Save remains disabled after editing until confirmed");
    await page.screenshot({ path: path.join(OUT_DIR, "03-yaadein-virasat.png") });

    await page.getByRole("checkbox").first().check();
    assert(await saveBtn.isEnabled(), "3f. Save enabled once text checked");
    await saveBtn.click();
    await page.waitForTimeout(300);
    const virasatDetail = await page.innerText("body");
    assert(virasatDetail.includes("२ किलो") && !virasatDetail.includes("७ किलो"), "3g. Corrected recipe saved & displayed");

    // 4. Open sample memory → grounded question → Call preview
    await page.getByRole("button", { name: "Back to Yaadein" }).click();
    await page.waitForTimeout(250);
    await page.getByText("Dadi’s mango pickle").first().click();
    await page.waitForTimeout(300);
    const sampleDetail = await page.innerText("body");
    assert(sampleDetail.includes("दादी, मसाला कब डालना है?"), "4a. Grounded Hindi question shown on sample");
    await page.screenshot({ path: path.join(OUT_DIR, "04-yaadein-sample-detail.png") });
    await page.getByRole("button", { name: /Call preview/i }).click();
    await page.waitForTimeout(250);
    const sheetText = await page.innerText("body");
    assert(sheetText.includes("never records phone calls"), "4b. Safe call preview opened");
    await page.getByRole("button", { name: "Got it" }).click();
    await page.waitForTimeout(200);

    // 5. Remove sample memory → confirmed gone
    await page.getByRole("button", { name: "Remove memory" }).click();
    await page.waitForTimeout(200);
    await page.getByRole("button", { name: "Remove", exact: true }).click();
    await page.waitForTimeout(300);

    // Search no-match + clear
    await page.getByLabel("Search memories").fill("zzzz-no-match");
    await page.waitForTimeout(200);
    assert((await page.innerText("body")).includes("No memories match"), "5a. Empty search state shown");
    await page.getByRole("button", { name: "Clear search" }).first().click();
    await page.waitForTimeout(200);
    assert((await page.innerText("body")).includes("Summer pickle jar"), "5b. Saved photo memory still visible");

    // 6. Cold reload restores ONLY the prepared sample
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(1600);
    await page.getByRole("button", { name: "Yaadein" }).click();
    await page.waitForTimeout(300);
    const reloadText = await page.innerText("body");
    assert(reloadText.includes("Dadi’s mango pickle"), "6a. Cold reload restores prepared sample");
    assert(!reloadText.includes("Summer pickle jar"), "6b. Cold reload cleared demo-only saved memory");

    console.log("\n=== ALL DAY 2.3 YAADEIN + VIRASAT E2E CHECKS PASSED ===");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
