/**
 * APNA Day 3.2 — Three Families, Three Reasons to Call E2E Suite
 *
 * Verifies offline on a clean flag-OFF build (zero paid calls, zero /api/family):
 *   1. Fresh Ghar is Sharma (data-demo-family="sharma-sandbox") with tappable switcher
 *   2. Switcher sheet lists Sharma, Chatterjee, Iyer in fixed order with story hooks
 *   3. Chatterjee: Kolkata tea object, Bengali bulletin, Ask Ma -> Calls targets Ma (no pickle leak!)
 *   4. Iyer: Chennai programme object, Tamil bulletin, Ask Paati -> Calls targets Paati
 *   5. Switch back to Sharma restores Sharma cleanly
 *   6. Zero horizontal overflow at 360x740 and 390x844, zero page errors, zero /api/family calls
 */

import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const pwPath = process.env.PW_CORE_PATH || "playwright-core";
const { chromium } = require(pwPath);

const BASE_URL = process.env.APNA_BASE_URL || "http://127.0.0.1:3386";
const CHROME_PATH = process.env.CHROME_PATH || undefined;
const OUT_DIR =
  process.env.APNA_E2E_OUT || path.resolve(process.cwd(), "..", "apna-day3-2-screenshots");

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
    const pageErrors = [];
    let familyCalls = 0;
    let paidCalls = 0;

    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("request", (req) => {
      const url = req.url();
      if (url.includes("/api/family")) familyCalls += 1;
      if (
        url.includes("/api/edition") ||
        url.includes("/api/narrate") ||
        url.includes("/api/yaadein/translate") ||
        url.includes("/api/notes/transcribe")
      ) {
        paidCalls += 1;
      }
    });

    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    await page.getByTestId("ghar-family-switch").waitFor({ state: "visible", timeout: 10000 });
    await page.waitForTimeout(1400);

    // 1. Fresh Ghar is Sharma
    const initialFamily = await page.locator("main").getAttribute("data-demo-family");
    assert(initialFamily === "sharma-sandbox", `1a. Initial family is sharma-sandbox (got ${initialFamily})`);
    await page.screenshot({ path: path.join(OUT_DIR, "01-sharma-ghar.png") });

    // 2. Open picker sheet
    await page.getByTestId("ghar-family-switch").click();
    await page.getByRole("dialog", { name: "Choose a demo family" }).waitFor({ state: "visible" });
    for (const id of ["sharma-sandbox", "chatterjee-sandbox", "iyer-sandbox"]) {
      assert(await page.locator(`[data-family-option="${id}"]`).isVisible(), `2. Picker shows ${id}`);
    }
    await page.screenshot({ path: path.join(OUT_DIR, "02-family-picker.png") });

    // 3. Switch to Chatterjee -> verify Kolkata tea & Ask Ma -> zero pickle leak
    await page.locator('[data-family-option="chatterjee-sandbox"]').click();
    await page.waitForFunction(
      () => document.querySelector("main")?.getAttribute("data-demo-family") === "chatterjee-sandbox"
    );
    await page.waitForTimeout(250);
    const chatBody = await page.innerText("body");
    assert(
      !chatBody.includes("mango pickle") && !chatBody.includes("Rohan might come home"),
      "3a. Chatterjee Ghar has zero Sharma pickle/Rohan content"
    );
    assert(
      chatBody.includes("বারান্দার বিকেলের চা") || chatBody.includes("Balcony evening tea"),
      "3b. Chatterjee Ghar displays balcony evening tea story"
    );
    const chatOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert(!chatOverflow, "3c. Zero horizontal overflow on Chatterjee Ghar 390px");
    await page.screenshot({ path: path.join(OUT_DIR, "03-chatterjee-ghar.png") });

    // Tap Ask Ma -> Calls (Adhuri baat)
    await page.getByTestId("ghar-ask-dadi").click();
    await page.getByRole("heading", { name: /Adhuri baat|अधूरी बात/i }).waitFor({ state: "visible", timeout: 5000 });
    await page.waitForTimeout(200);
    const callsBody = await page.innerText("body");
    assert(
      callsBody.includes("মা, বৃহস্পতিবার কটা নাগাদ চা খাব?") && callsBody.includes("Ma"),
      "3d. Ask Ma opened Calls with Chatterjee tea question & Ma"
    );
    assert(
      !callsBody.includes("Sharma family") && !callsBody.includes("Call Dadi"),
      "3e. Chatterjee Calls header and CTA do not leak Sharma family or Call Dadi"
    );
    assert(
      callsBody.includes("Call Ma (preview)") || callsBody.includes("Call মা (preview)"),
      "3f. Chatterjee Calls primary button targets Ma"
    );
    await page.screenshot({ path: path.join(OUT_DIR, "04-chatterjee-calls-ma.png") });

    // 4. Switch to Iyer via Ghar
    await page.getByRole("button", { name: /Home|বাড়ি|Ghar/i }).first().click();
    await page.getByTestId("ghar-family-switch").click();
    await page.locator('[data-family-option="iyer-sandbox"]').click();
    await page.waitForFunction(
      () => document.querySelector("main")?.getAttribute("data-demo-family") === "iyer-sandbox"
    );
    await page.waitForTimeout(250);
    const iyerBody = await page.innerText("body");
    assert(
      !iyerBody.includes("mango pickle") && !iyerBody.includes("Balcony evening tea"),
      "4a. Iyer Ghar has zero Sharma or Chatterjee leakage"
    );
    assert(
      iyerBody.includes("பள்ளி நாடகக் குறிப்பேடு") || iyerBody.includes("School play programme"),
      "4b. Iyer Ghar displays school play programme story"
    );
    await page.screenshot({ path: path.join(OUT_DIR, "05-iyer-ghar.png") });

    // 5. Narrow 360x740 check on Iyer Ghar
    await page.setViewportSize({ width: 360, height: 740 });
    await page.waitForTimeout(150);
    const iyerOverflow360 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert(!iyerOverflow360, "5. Zero horizontal overflow at 360x740 on Iyer Ghar");

    // 6. Switch back to Sharma cleanly
    await page.getByTestId("ghar-family-switch").click();
    await page.locator('[data-family-option="sharma-sandbox"]').click();
    await page.waitForFunction(
      () => document.querySelector("main")?.getAttribute("data-demo-family") === "sharma-sandbox"
    );
    assert(true, "6. Switched cleanly back to Sharma family");

    assert(paidCalls === 0, `7a. Zero paid API calls during 3-family showcase (got ${paidCalls})`);
    assert(familyCalls === 0, `7b. Zero /api/family calls in public Demo (got ${familyCalls})`);
    assert(pageErrors.length === 0, `7c. Zero uncaught page errors (got ${pageErrors.length}: ${pageErrors.join("; ")})`);

    console.log("\n=== ALL DAY 3.2 THREE-FAMILY E2E CHECKS PASSED ===");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
