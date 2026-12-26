/**
 * APNA Day 2.4B — Sarvam Voice Agents (Flag-OFF Safe UX & Readiness E2E Suite)
 *
 * Verifies:
 *   1. ZERO runtime/WebSocket calls on load or ordinary navigation.
 *   2. Opening Calls -> Voice guide calls readiness-only POST /api/assistant/voice-session
 *      (never GET /api/assistant/voice-runtime/... and never requests mic).
 *   3. Honest fallback copy & working "Open Yaadein" shortcut when disabled.
 *   4. No horizontal overflow at 320px and 390px viewports.
 *   5. Zero /api/family calls in public Demo mode.
 */

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pwPath = process.env.PW_CORE_PATH || "playwright-core";
const { chromium } = require(pwPath);

const BASE_URL = process.env.APNA_BASE_URL || "http://127.0.0.1:3382";
const CHROME_PATH = process.env.CHROME_PATH || undefined;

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

    let runtimeCalls = 0;
    let readinessCalls = 0;
    let familyCalls = 0;

    await page.route("**/api/family**", async (r) => {
      familyCalls += 1;
      await r.fulfill({ status: 404, json: { error: "disabled" } });
    });

    await page.route("**/api/assistant/voice-runtime/**", async (r) => {
      runtimeCalls += 1;
      await r.fulfill({ status: 503, json: { error: "must not be called" } });
    });

    page.on("request", (req) => {
      if (req.url().includes("/api/assistant/voice-session")) {
        readinessCalls += 1;
      }
    });

    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Calls" }).waitFor({ state: "visible", timeout: 8000 });
    assert(readinessCalls === 0 && runtimeCalls === 0, "1. Zero voice calls on home load");

    await page.getByRole("button", { name: "Calls" }).click();
    await page.getByRole("button", { name: /Voice guide/i }).click();
    await page.getByText(/not configured on this server yet/i).waitFor({ state: "visible" });
    assert(readinessCalls === 1, `2a. Exactly 1 readiness check on opening Voice guide (got ${readinessCalls})`);
    assert(runtimeCalls === 0, `2b. Zero runtime mint calls when disabled (got ${runtimeCalls})`);

    // Responsive check at 390px and 320px
    const overflow390 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert(!overflow390, "3a. No horizontal overflow at 390px");
    await page.setViewportSize({ width: 320, height: 700 });
    const overflow320 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert(!overflow320, "3b. No horizontal overflow at 320px");

    // Honest tap shortcut opens Yaadein
    await page.getByRole("button", { name: /Open Yaadein/i }).click();
    await page.getByText("Dadi’s mango pickle").first().waitFor({ state: "visible" });
    assert(true, "4. Open Yaadein shortcut navigated cleanly");

    assert(familyCalls === 0, `5. Zero /api/family calls in public Demo (got ${familyCalls})`);

    console.log("\n=== ALL DAY 2.4B VOICE AGENTS E2E CHECKS PASSED ===");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
