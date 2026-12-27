/**
 * APNA Day 3.2A — Three Families, Three Reasons to Call E2E Suite
 *
 * Verifies offline on a clean flag-OFF build (zero paid calls, zero /api/family):
 *   1. Wait for splash dismissal + document.fonts.ready; fresh Ghar is Sharma
 *   2. Switcher sheet lists Sharma, Chatterjee, Iyer with clean 56px thumbnails
 *   3. Chatterjee: Record -> type note -> Review dropdown has ONLY Ma (no Dadi/Anjali/Papa)
 *      -> send -> switch to Ma -> elder view shows মা/চ্যাটার্জি/মিলি & switcher
 *   4. Chatterjee: Yaadein has Balcony evening tea with zero pickle/recipe buttons
 *   5. Chatterjee: Ask Ma -> Calls -> Call Ma (preview) -> final preview dialog names Ma
 *   6. Iyer: Ghar -> desktop 1440px rail shows ONLY Kavin & Paati -> zero overflow
 *   7. Switch back to Sharma restores Sharma cleanly; zero paid, zero /api/family, zero page errors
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

async function waitStable(page) {
  await page.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
  await page.waitForTimeout(350);
}

async function waitToastGone(page) {
  await page.locator(".apna-toast").waitFor({ state: "hidden", timeout: 6000 }).catch(() => {});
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
    await page.route("**/api/edition", (route) =>
      route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "offline test" }),
      })
    );

    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("request", (req) => {
      const url = req.url();
      if (url.includes("/api/family")) familyCalls += 1;
      if (
        url.includes("/api/narrate") ||
        url.includes("/api/yaadein/translate") ||
        url.includes("/api/notes/transcribe")
      ) {
        paidCalls += 1;
      }
    });

    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    await page.locator(".apna-splash").waitFor({ state: "detached", timeout: 10000 }).catch(() => {});
    await page.getByTestId("ghar-family-switch").waitFor({ state: "visible", timeout: 10000 });
    await waitStable(page);

    // 1. Fresh Ghar is Sharma (post-splash)
    const initialFamily = await page.locator("main").getAttribute("data-demo-family");
    assert(initialFamily === "sharma-sandbox", `1a. Initial family is sharma-sandbox (got ${initialFamily})`);
    await page.screenshot({ path: path.join(OUT_DIR, "01-sharma-ghar.png") });

    // 2. Open picker sheet & verify thumbnail fits inside 56px column
    await page.getByTestId("ghar-family-switch").click();
    await page.getByRole("dialog", { name: "Choose a demo family" }).waitFor({ state: "visible" });
    for (const id of ["sharma-sandbox", "chatterjee-sandbox", "iyer-sandbox"]) {
      assert(await page.locator(`[data-family-option="${id}"]`).isVisible(), `2. Picker shows ${id}`);
    }
    const thumbWidth = await page.locator('[data-family-option="chatterjee-sandbox"] svg.apna-story-thumb').evaluate((el) => el.getBoundingClientRect().width);
    assert(thumbWidth <= 58, `2b. Picker thumbnail fits 56px column (got ${thumbWidth}px)`);
    await waitStable(page);
    await page.screenshot({ path: path.join(OUT_DIR, "02-family-picker.png") });

    // 3. Switch to Chatterjee -> verify Kolkata tea & zero Sharma leak
    await page.locator('[data-family-option="chatterjee-sandbox"]').click();
    await page.waitForFunction(
      () => document.querySelector("main")?.getAttribute("data-demo-family") === "chatterjee-sandbox"
    );
    await waitToastGone(page);
    await waitStable(page);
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

    // 3d. Chatterjee -> Yaadein archive has Balcony evening tea & ZERO pickle/recipe buttons
    await page.locator("nav.apna-bottom-nav").getByRole("button", { name: /Yaadein|স্মৃতি/i }).click();
    await page.getByRole("heading", { name: /Yaadein|यादें/i }).waitFor({ state: "visible", timeout: 5000 });
    const yaadeinChatBody = await page.innerText("body");
    assert(yaadeinChatBody.includes("Balcony evening tea"), "3d. Chatterjee Yaadein shows Balcony evening tea");
    assert(
      !yaadeinChatBody.includes("Try this recipe") && !yaadeinChatBody.includes("mango pickle"),
      "3e. Chatterjee Yaadein hides Sharma pickle & recipe buttons"
    );

    // 3f. Chatterjee -> Record -> verify household samplePrompt (no pickle/Dadi!) -> type note -> Review dropdown has ONLY Ma
    await page.locator("nav.apna-bottom-nav").getByRole("button", { name: /Home|বাড়ি|Ghar/i }).click();
    await waitStable(page);
    await page.getByRole("button", { name: /Record|Send a note|বার্তা পাঠান/i }).first().click();
    await waitStable(page);
    const chatRecordBody = await page.innerText("body");
    assert(
      /Ma|Thursday|tea/i.test(chatRecordBody) && !/mango pickle|Dadi/i.test(chatRecordBody),
      "3f0. Chatterjee Record samplePrompt is household-specific (no pickle/Dadi)"
    );
    await page.getByRole("button", { name: /Or type|या जवाब लिखें/i }).click();
    await page.locator("textarea").fill("Ma, I will reach on Thursday evening.");
    await page.getByRole("button", { name: /Review|Continue|পর্যালোচনা/i }).click();
    await page.locator("select").waitFor({ state: "visible", timeout: 5000 });
    const chatOptions = await page.locator("select option").allTextContents();
    const realOptions = chatOptions.filter((t) => !/Choose|সদस्य|সদস্য/i.test(t) && t.trim().length > 0);
    assert(realOptions.length === 1 && /Ma|মা/.test(realOptions[0]), `3f. Chatterjee Review dropdown has ONLY Ma (got ${JSON.stringify(realOptions)})`);
    await waitStable(page);
    await page.screenshot({ path: path.join(OUT_DIR, "04-chatterjee-review-ma.png") });

    // Send & go back from Radio -> Family -> switch to Ma elder view
    await page.getByRole("button", { name: /Send only|सिर्फ़ जवाब भेजें/i }).click();
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: /Back to Ghar|^Back$|← Back|वापस/i }).first().click();
    await page.locator("nav.apna-bottom-nav").getByRole("button", { name: /Family|পরিবার/i }).click();
    await page.getByRole("button", { name: /^Ma/i }).first().click();
    await page.getByTestId("elder-family-switch").waitFor({ state: "visible", timeout: 5000 });
    await waitStable(page);
    const maBody = await page.innerText("body");
    assert(maBody.includes("মা") && maBody.includes("চ্যাটার্জি পরিবার"), "3g. Ma elder view shows Bengali greeting & Chatterjee family");
    assert(!maBody.includes("शर्मा") && !maBody.includes("दादी") && !maBody.includes("रोहन"), "3h. Ma elder view has zero Sharma/Dadi/Rohan strings");
    await page.screenshot({ path: path.join(OUT_DIR, "05-chatterjee-ma-elder.png") });

    // 3h2. Switch from Ma elder view -> Sharma -> back to Chatterjee -> MUST restore Ma elder view!
    await page.getByTestId("elder-family-switch").click();
    await page.locator('[data-family-option="sharma-sandbox"]').click();
    await page.waitForFunction(
      () => document.querySelector("main")?.getAttribute("data-demo-family") === "sharma-sandbox"
    );
    await waitToastGone(page);
    await page.getByTestId("ghar-family-switch").click();
    await page.locator('[data-family-option="chatterjee-sandbox"]').click();
    await page.waitForFunction(
      () => document.querySelector("main")?.getAttribute("data-demo-family") === "chatterjee-sandbox"
    );
    await page.getByTestId("elder-family-switch").waitFor({ state: "visible", timeout: 5000 });
    console.log("PASS: 3h2. Returning to Chatterjee restored Ma elder view (no Ghar adult leak)");

    // Return to Mili -> Ask Ma -> Calls -> final preview dialog names Ma
    await page.getByRole("button", { name: /বেরোন|Exit|बाहर/i }).click();
    await waitStable(page);
    await page.getByTestId("ghar-ask-dadi").click();
    await page.getByRole("heading", { name: /Adhuri baat|अधूरी बात/i }).waitFor({ state: "visible", timeout: 5000 });
    await page.getByRole("button", { name: /কলের প্রিভিউ · Ma|Call Ma \(preview\)|Call মা \(preview\)/i }).click();
    await page.getByRole("dialog").waitFor({ state: "visible", timeout: 4000 });
    const previewText = await page.getByRole("dialog").innerText();
    assert(/Ma|মা/.test(previewText) && !/Dadi|दादी/.test(previewText), `3i. Final preview dialog names Ma (got ${previewText.slice(0, 80)})`);
    await waitStable(page);
    await page.screenshot({ path: path.join(OUT_DIR, "06-chatterjee-calls-preview.png") });
    await page.getByRole("dialog").locator("button").first().click();

    // 4. Switch to Iyer -> check mobile 360px overflow & desktop 1440px rail
    await page.locator("nav.apna-bottom-nav").getByRole("button", { name: /Home|বাড়ি|Ghar/i }).click();
    await page.getByTestId("ghar-family-switch").click();
    await page.locator('[data-family-option="iyer-sandbox"]').click();
    await page.waitForFunction(
      () => document.querySelector("main")?.getAttribute("data-demo-family") === "iyer-sandbox"
    );
    await waitToastGone(page);
    await waitStable(page);
    const iyerBody = await page.innerText("body");
    assert(
      !iyerBody.includes("mango pickle") && !iyerBody.includes("Balcony evening tea"),
      "4a. Iyer Ghar has zero Sharma or Chatterjee leakage"
    );
    await page.setViewportSize({ width: 360, height: 740 });
    await waitStable(page);
    const iyerOverflow360 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert(!iyerOverflow360, "4b. Zero horizontal overflow at 360x740 on Iyer Ghar");

    await page.setViewportSize({ width: 1440, height: 900 });
    await waitStable(page);
    const railText = await page.locator("aside").innerText();
    assert(railText.includes("Kavin") && railText.includes("Paati"), "4c. 1440px desktop rail shows Kavin & Paati");
    assert(!railText.includes("Rohan") && !railText.includes("Anjali") && !railText.includes("Papa"), "4d. 1440px desktop rail hides Sharma personas");
    await page.screenshot({ path: path.join(OUT_DIR, "07-iyer-desktop-rail.png") });

    await page.setViewportSize({ width: 390, height: 844 });
    // 4e. Verify Iyer -> Family -> Paati elder view Exit button is NOT clipped at 390px
    await page.locator("nav.apna-bottom-nav").getByRole("button", { name: /Family|குடும்பம்/i }).click();
    await page.getByRole("button", { name: /^Paati/i }).first().click();
    await page.getByTestId("elder-family-switch").waitFor({ state: "visible", timeout: 5000 });
    await waitStable(page);
    const exitBox = await page.getByRole("button", { name: /வெளியே|Exit/i }).boundingBox();
    assert(exitBox && exitBox.x + exitBox.width <= 391, `4e. Tamil Paati Exit button unclipped at 390px (right=${exitBox ? Math.round(exitBox.x + exitBox.width) : -1})`);
    await page.screenshot({ path: path.join(OUT_DIR, "08-iyer-paati-elder.png") });

    // 5. Switch back to Sharma cleanly
    await page.getByTestId("elder-family-switch").click();
    await page.locator('[data-family-option="sharma-sandbox"]').click();
    await page.waitForFunction(
      () => document.querySelector("main")?.getAttribute("data-demo-family") === "sharma-sandbox"
    );
    await waitToastGone(page);
    console.log("PASS: 5. Switched cleanly back to Sharma family");

    assert(paidCalls === 0, `6a. Zero paid API calls during 3-family showcase (got ${paidCalls})`);
    assert(familyCalls === 0, `6b. Zero /api/family calls in public Demo (got ${familyCalls})`);
    assert(pageErrors.length === 0, `6c. Zero uncaught page errors (got ${pageErrors.length}: ${pageErrors.join(" | ")})`);

    console.log("\n=== ALL DAY 3.2A THREE-FAMILY E2E CHECKS PASSED ===");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
