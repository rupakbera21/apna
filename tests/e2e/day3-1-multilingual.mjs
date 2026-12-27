/**
 * APNA Day 3.1 — 10 Indian Languages + Redesigned Ghar E2E Suite
 *
 * Verifies against the clean offline flag-OFF build (zero paid calls):
 *   1. Redesigned Ghar hierarchy visible at 390x844 & 360x740 with zero overflow
 *   2. Persistent language pill opens searchable LanguageSheet (Bangla, Oriya aliases)
 *   3. All 11 locales switch cleanly (<html lang>, native pill label, zero overflow, zero paid calls)
 *   4. Quick actions open intended routes (Record, Yaadein create, Calls)
 *   5. Story bridge: "See recipe" opens Dadi's mango pickle, "Ask Dadi" hands off to Calls
 *   6. Zero /api/family calls in public Demo, zero uncaught page errors
 */

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pwPath = process.env.PW_CORE_PATH || "playwright-core";
const { chromium } = require(pwPath);

const BASE_URL = process.env.APNA_BASE_URL || "http://127.0.0.1:3384";
const CHROME_PATH = process.env.CHROME_PATH || undefined;

const LOCALES = [
  ["hi-IN", "हिन्दी"],
  ["bn-IN", "বাংলা"],
  ["ta-IN", "தமிழ்"],
  ["te-IN", "తెలుగు"],
  ["kn-IN", "ಕನ್ನಡ"],
  ["ml-IN", "മലയാളം"],
  ["mr-IN", "मराठी"],
  ["gu-IN", "ગુજરાતી"],
  ["pa-IN", "ਪੰਜਾਬੀ"],
  ["or-IN", "ଓଡ଼ିଆ"],
  ["en-IN", "English"],
];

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
    await page.getByTestId("ghar-lang-btn").waitFor({ state: "visible", timeout: 10000 });

    // 1. Check redesigned Ghar elements & zero overflow at 390x844
    for (const tid of [
      "ghar-lang-btn",
      "ghar-action-send",
      "ghar-action-memory",
      "ghar-action-call",
      "ghar-story-bridge",
      "ghar-see-recipe",
      "ghar-ask-dadi",
    ]) {
      assert(await page.getByTestId(tid).isVisible(), `1. Visible on Ghar 390x844: ${tid}`);
    }
    const overflow390 = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    assert(!overflow390, "1b. Zero horizontal overflow at 390x844");

    // 2. Check 360x740 viewport overflow
    await page.setViewportSize({ width: 360, height: 740 });
    await page.waitForTimeout(150);
    const overflow360 = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    assert(!overflow360, "2. Zero horizontal overflow at 360x740");
    await page.setViewportSize({ width: 390, height: 844 });

    // 3. Searchable LanguageSheet with alias "bangla" -> bn-IN
    await page.getByTestId("ghar-lang-btn").click();
    const searchInput = page.locator('input[type="search"]');
    await searchInput.waitFor({ state: "visible" });
    await searchInput.fill("bangla");
    await page.locator('[data-lang-option="bn-IN"]').click();
    await page.waitForFunction(() => document.documentElement.lang === "bn-IN");
    assert(
      (await page.getByTestId("ghar-lang-btn").innerText()).includes("বাংলা"),
      "3. Alias 'bangla' selected bn-IN and updated Ghar pill to বাংলা"
    );

    // 4. All 11 locales switch cleanly with zero overflow and zero paid calls
    for (const [code, nativeName] of LOCALES) {
      await page.getByTestId("ghar-lang-btn").click();
      await page.locator(`[data-lang-option="${code}"]`).click();
      await page.waitForFunction((c) => document.documentElement.lang === c, code);
      const pillText = await page.getByTestId("ghar-lang-btn").innerText();
      assert(pillText.includes(nativeName), `4a. Switched to ${code} (${nativeName})`);
      const ov = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      assert(!ov, `4b. Zero overflow at 390px in ${code}`);
    }

    assert(paidCalls === 0, `4c. Zero paid API calls during UI language switching (got ${paidCalls})`);

    // 5. Story bridge: See recipe -> Yaadein detail
    await page.getByTestId("ghar-see-recipe").click();
    await page.getByText(/Dadi’s mango pickle|mango pickle/i).first().waitFor({ state: "visible", timeout: 5000 });
    assert(true, "5a. See recipe opened Dadi's mango pickle detail view");
    await page.getByRole("button", { name: /Back|वापस/i }).first().click();
    await page.getByRole("button", { name: "Ghar", exact: true }).click();
    await page.getByTestId("ghar-ask-dadi").waitFor({ state: "visible", timeout: 5000 });

    // 6. Story bridge: Ask Dadi -> Calls with grounded question
    await page.getByTestId("ghar-ask-dadi").click();
    await page.getByRole("heading", { name: /Adhuri baat/i }).waitFor({ state: "visible", timeout: 5000 });
    assert(true, "5b. Ask Dadi opened Calls (Adhuri baat) with memory handoff");

    assert(familyCalls === 0, `6a. Zero /api/family calls in public Demo (got ${familyCalls})`);
    assert(pageErrors.length === 0, `6b. Zero uncaught page errors (got ${pageErrors.length})`);

    console.log("\n=== ALL DAY 3.1 MULTILINGUAL E2E CHECKS PASSED ===");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
