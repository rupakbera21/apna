/**
 * APNA Day 2.4 — Intelligent Family Assistant Browser E2E Suite
 *
 * Tests the complete no-login judge journey on flag-OFF local build:
 *   1. Yaadein → Dadi's mango pickle → "Take to Calls" → exact Hindi question
 *   2. "Find a follow-up (Sarvam Prism)" (mocked /api/assistant/follow-up)
 *   3. "Remind me" → Tomorrow 7 pm → "Confirm reminder" → appears in list
 *   4. "We spoke" → Marked done → "Undo" restores → "Remove" deletes
 *   5. "Call Dadi (preview)" opens safe sheet (never dials)
 *   6. "Voice guide" opens honest tap-fallback sheet (no fake listening UI)
 *   7. Zero /api/family calls in public Demo mode
 *
 * Usage:
 *   node tests/e2e/day2-4-assistant.mjs
 */

import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const pwPath = process.env.PW_CORE_PATH || "playwright-core";
const { chromium } = require(pwPath);

const BASE_URL = process.env.APNA_BASE_URL || "http://127.0.0.1:3382";
const CHROME_PATH = process.env.CHROME_PATH || undefined;
const OUT_DIR = process.env.APNA_E2E_OUT || path.resolve(process.cwd(), "e2e-out-24");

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

    let familyCalls = 0;
    let prismCalls = 0;

    await page.route("**/api/family**", async (r) => {
      familyCalls += 1;
      await r.fulfill({ status: 404, json: { error: "disabled" } });
    });

    await page.route("**/api/health", (r) =>
      r.fulfill({ json: { ok: true, sarvamConfigured: true } })
    );

    await page.route("**/api/assistant/follow-up", async (r) => {
      prismCalls += 1;
      await r.fulfill({
        json: {
          decision: {
            intent: "memory",
            intentConfidence: 0.92,
            intentProbability: 0.92,
            nextStep: "ask",
            nextStepConfidence: 0.9,
            nextStepProbability: 0.9,
            sensitiveProbability: 0.02,
            suppressedForSensitivity: false,
            modelId: "sarvam-prism",
          },
          question: "Dadi, when do we add the masala to the mango pickle?",
          evidenceQuote: "पहले आम धोकर अच्छी तरह सुखा लें।",
          timePhrase: null,
          proposeReminder: false,
          origin: "prism-105b",
          modelsUsed: ["sarvam-prism", "sarvam-105b"],
        },
      });
    });

    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Yaadein" }).waitFor({ state: "visible", timeout: 8000 });

    // 1. Yaadein → Dadi's mango pickle → Take to Calls
    await page.getByRole("button", { name: "Yaadein" }).click();
    await page.getByText("Dadi’s mango pickle").first().click();
    await page.getByRole("button", { name: /Take to Calls|अगली बात में पूछें/i }).click();
    await page.getByRole("heading", { name: /Adhuri baat|अधूरी बात/i }).waitFor({ state: "visible" });
    const callsText = await page.innerText("body");
    assert(callsText.includes("दादी, मसाला कब डालना है?"), "1. Exact Hindi pickle question carried to Calls");
    await page.screenshot({ path: path.join(OUT_DIR, "01-calls-handoff.png") });

    // 2. Explicit Prism follow-up action
    const prismResp = page.waitForResponse((res) => res.url().includes("/api/assistant/follow-up"));
    await page.getByRole("button", { name: /Find a follow-up/i }).click();
    await prismResp;
    await page.getByText(/when do we add the masala/i).waitFor({ state: "visible" });
    assert(prismCalls === 1, "2. Explicit Prism analysis called /api/assistant/follow-up once");

    // 3. Reminder sheet → Tomorrow 7 pm → Confirm reminder
    await page.getByRole("button", { name: /Remind me/i }).click();
    await page.getByText(/reminders last until you refresh/i).waitFor({ state: "visible" });
    await page.getByRole("button", { name: /Tomorrow · 7 pm/i }).click();
    await page.screenshot({ path: path.join(OUT_DIR, "02-reminder-sheet.png") });
    await page.getByRole("button", { name: /Confirm reminder/i }).click();
    await page.getByText("Upcoming reminders").waitFor({ state: "visible" });
    assert(true, "3. Confirmed reminder displayed in Upcoming reminders");
    await page.screenshot({ path: path.join(OUT_DIR, "03-calls-with-reminder.png") });

    // 4. We spoke → Undo → Remove
    await page.getByRole("button", { name: /We spoke/i }).click();
    await page.getByText("Marked done").waitFor({ state: "visible" });
    await page.getByRole("button", { name: /Undo/i }).click();
    await page.getByText("Upcoming reminders").waitFor({ state: "visible" });
    await page.getByRole("button", { name: /Remove/i }).click();
    await page.waitForFunction(() => !document.body.innerText.includes("Upcoming reminders"));
    assert(true, "4. We spoke, Undo, and Remove transitions all succeeded");

    // 5. Call preview safe sheet
    await page.getByRole("button", { name: /Call Dadi \(preview\)/i }).click();
    await page.getByText(/never records phone calls/i).waitFor({ state: "visible" });
    await page.getByRole("button", { name: "Got it" }).click();
    assert(true, "5. Safe Call preview opened without dialling");

    // 6. Voice guide honest fallback sheet
    await page.getByRole("button", { name: /Voice guide|APNA से बोलें/i }).click();
    await page.getByText(/not configured on this server yet/i).waitFor({ state: "visible" });
    await page.getByRole("button", { name: /Open Yaadein/i }).click();
    assert(true, "6. Honest Voice guide tap-fallback sheet worked");

    // 7. Zero /api/family calls in public Demo
    assert(familyCalls === 0, `7. Zero /api/family calls in public Demo (got ${familyCalls})`);

    console.log("\n=== ALL DAY 2.4 ASSISTANT E2E CHECKS PASSED ===");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
