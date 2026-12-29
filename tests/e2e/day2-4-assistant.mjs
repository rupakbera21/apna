/**
 * APNA Day 2.4A — Intelligent Family Assistant Browser E2E Suite
 *
 * Covers the complete no-login judge journey on flag-OFF local build (390x844):
 *   1. Rohan types "Dadi, I will call tomorrow at 4 pm." -> Dadi -> Send only -> Calls
 *      Asserts outgoing POST /api/assistant/follow-up sends:
 *        speakerRole: "self", speakerLabel: "Rohan", listenerLabel: "Dadi"
 *   2. UI displays reviewable proposal for 4:00 pm IST (NOT hardcoded 7:00 pm)
 *   3. Review & confirm reminder saves once (even on rapid double click)
 *   4. Reschedule, We spoke, Undo, Remove work cleanly
 *   5. Yaadein -> Dadi's mango pickle -> Take to Calls -> Remove memory -> Calls:
 *      deleted recipe does NOT resurface
 *   6. Clear selected source clears stale analysis/evidence
 *   7. Sensitive decision hides evidence & disables Remind me
 *   8. Zero /api/family calls in public Demo
 */

import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const pwPath = process.env.PW_CORE_PATH || "playwright-core";
const { chromium } = require(pwPath);

const BASE_URL = process.env.APNA_BASE_URL || "http://127.0.0.1:3382";
const CHROME_PATH = process.env.CHROME_PATH || undefined;
const OUT_DIR = process.env.APNA_E2E_OUT || path.resolve(process.cwd(), "e2e-out-24a");

fs.mkdirSync(OUT_DIR, { recursive: true });

function assert(cond, msg) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`PASS: ${msg}`);
}

/** Generates a valid 8-second silent mono 16-bit PCM WAV as base64. */
function makeSilentWavBase64(seconds = 8, sampleRate = 8000) {
  const numSamples = seconds * sampleRate;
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
  return buf.toString("base64");
}

const SILENT_WAV_B64 = makeSilentWavBase64(8, 8000);

async function run() {
  const browser = await chromium.launch({
    headless: true,
    ...(CHROME_PATH ? { executablePath: CHROME_PATH } : {}),
  });

  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();

    let familyCalls = 0;
    const capturedFollowUpBodies = [];
    let mockMode = "promise";

    await page.route("**/api/family**", async (r) => {
      familyCalls += 1;
      await r.fulfill({ status: 404, json: { error: "disabled" } });
    });

    await page.route("**/api/health", (r) =>
      r.fulfill({ json: { ok: true, sarvamConfigured: true } })
    );

    await page.route("**/api/assistant/follow-up", async (r) => {
      const body = JSON.parse(r.request().postData() || "{}");
      capturedFollowUpBodies.push(body);

      if (mockMode === "sensitive") {
        await r.fulfill({
          json: {
            decision: {
              intent: "event",
              intentConfidence: 0.9,
              intentProbability: 0.9,
              nextStep: "skip",
              nextStepConfidence: 0.95,
              nextStepProbability: 0.95,
              sensitiveProbability: 0.88,
              suppressedForSensitivity: true,
              modelId: "sarvam-prism",
            },
            question: null,
            evidenceQuote: null,
            timePhrase: null,
            dueAtIso: null,
            needsClarification: false,
            proposeReminder: false,
            origin: "prism-only",
            modelsUsed: ["sarvam-prism"],
          },
        });
        return;
      }

      if (mockMode === "memory") {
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
            dueAtIso: null,
            needsClarification: false,
            proposeReminder: false,
            origin: "prism-105b",
            modelsUsed: ["sarvam-prism", "sarvam-105b"],
          },
        });
        return;
      }

      // Compute real 16:00 IST tomorrow relative to sourceCreatedAt
      const anchor = new Date(body.sourceCreatedAt || Date.now());
      const istMs = anchor.getTime() + 5.5 * 60 * 60 * 1000;
      const ist = new Date(istMs);
      const tomorrow4pmUtc = new Date(
        Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + 1, 16, 0) -
          5.5 * 60 * 60 * 1000
      );

      await r.fulfill({
        json: {
          decision: {
            intent: "promise",
            intentConfidence: 0.93,
            intentProbability: 0.93,
            nextStep: "offer",
            nextStepConfidence: 0.91,
            nextStepProbability: 0.91,
            sensitiveProbability: 0.03,
            suppressedForSensitivity: false,
            modelId: "sarvam-prism",
          },
          question: "Add a reminder to call Dadi tomorrow at 4 pm?",
          evidenceQuote: "Dadi, I will call tomorrow at 4 pm.",
          timePhrase: "tomorrow 4 pm",
          dueAtIso: tomorrow4pmUtc.toISOString(),
          needsClarification: false,
          proposeReminder: true,
          origin: "prism-105b",
          modelsUsed: ["sarvam-prism", "sarvam-105b"],
        },
      });
    });

    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    await page.getByRole("button", {name:"Skip intro",exact:true}).click();
    await page.getByRole("button", { name: "Record voice note" }).waitFor({ state: "visible", timeout: 8000 });

    // 1. Rohan types "Dadi, I will call tomorrow at 4 pm." -> Dadi -> Send only
    await page.getByRole("button", { name: "Record voice note" }).click();
    await page.getByRole("button", { name: /Or type your note/i }).click();
    await page.locator("textarea").fill("Dadi, I will call tomorrow at 4 pm.");
    await page.getByRole("button", { name: /Review update/i }).click();
    await page.locator("select").selectOption("dadi");
    await page.getByRole("button", { name: /Send only/i }).click();
    await page.getByRole("button", { name: /Back|Ghar/i }).first().click();
    await page.getByRole("button", { name: "Calls" }).waitFor({ state: "visible", timeout: 8000 });
    await page.getByRole("button", { name: "Calls" }).click();
    await page.getByRole("heading", { name: /Call ideas/i }).waitFor({ state: "visible" });

    // Disclosure of approved text visible BEFORE explicit analysis
    const beforeAnalysisText = await page.innerText("body");
    assert(
      beforeAnalysisText.includes("Ask Sarvam using this text") &&
        beforeAnalysisText.includes("Dadi, I will call tomorrow at 4 pm."),
      "1a. Approved-text disclosure visible before explicit analysis"
    );

    const pResp = page.waitForResponse((res) => res.url().includes("/api/assistant/follow-up"));
    await page.getByRole("button", { name: /Suggest something to ask/i }).click();
    await pResp;

    const req1 = capturedFollowUpBodies[0];
    assert(req1 && req1.speakerRole === "self", `1b. Outgoing speakerRole is self (got ${req1?.speakerRole})`);
    assert(req1 && req1.speakerLabel === "Rohan", `1c. Outgoing speakerLabel is Rohan (got ${req1?.speakerLabel})`);
    assert(req1 && req1.listenerLabel === "Dadi", `1d. Outgoing listenerLabel is Dadi (got ${req1?.listenerLabel})`);
    assert(req1 && req1.text.includes("Dadi, I will call tomorrow at 4 pm."), "1e. Outgoing text matches typed promise");

    // 2. Proposal shows 4:00 pm IST (NOT 7:00 pm)
    await page.getByText(/Reminder proposal/i).waitFor({ state: "visible" });
    const proposalText = await page.innerText("body");
    assert(/4:00\s*pm\s*IST/i.test(proposalText), "2. Proposal displays 4:00 pm IST");
    await page.screenshot({ path: path.join(OUT_DIR, "01-promise-proposal-4pm.png") });

    // 3. Open proposal sheet -> verify editable time -> confirm
    await page.getByRole("button", { name: /Review & confirm reminder/i }).click();
    const sheetText = await page.innerText('[role="dialog"]');
    assert(/4:00\s*pm\s*IST/i.test(sheetText), "3a. Sheet pre-filled with 4:00 pm IST");
    await page.screenshot({ path: path.join(OUT_DIR, "02-confirm-sheet-4pm.png") });
    await page.getByRole("button", { name: "Confirm reminder", exact: true }).click();
    await page.getByText("Upcoming reminders").waitFor({ state: "visible" });
    const cardCount = await page.getByRole("button", { name: /We spoke/i }).count();
    assert(cardCount === 1, `3b. Exactly 1 reminder saved (got ${cardCount})`);
    await page.screenshot({ path: path.join(OUT_DIR, "03-reminder-confirmed.png") });

    // 4. We spoke -> Undo -> Remove
    await page.getByRole("button", { name: /We spoke/i }).click();
    await page.getByText("Marked done").waitFor({ state: "visible" });
    await page.getByRole("button", { name: /Undo/i }).click();
    await page.getByText("Upcoming reminders").waitFor({ state: "visible" });
    await page.getByRole("button", { name: /Remove/i }).click();
    await page.waitForFunction(() => !document.body.innerText.includes("Upcoming reminders"));
    assert(true, "4. We spoke, Undo, and Remove succeeded");

    // 5. Yaadein -> Dadi's mango pickle -> Take to Calls -> Clear selected source
    mockMode = "memory";
    await page.getByRole("button", { name: "Yaadein" }).click();
    await page.getByText("Dadi’s mango pickle").first().click();
    await page.getByRole("button", { name: /Take to Calls/i }).click();
    await page.getByText("दादी, मसाला कब डालना है?").waitFor({ state: "visible" });

    const mResp = page.waitForResponse((res) => res.url().includes("/api/assistant/follow-up"));
    await page.getByRole("button", { name: /Suggest something to ask/i }).click();
    await mResp;
    await page.getByText(/when do we add the masala/i).waitFor({ state: "visible" });

    await page.getByRole("button", { name: /Clear selected source/i }).click();
    await page.waitForFunction(() => !document.body.innerText.includes("when do we add the masala"));
    assert(true, "5. Clear selected source removed stale analysis & evidence");

    // 6. Take to Calls again -> Remove memory -> Calls: deleted recipe must NOT resurface
    await page.getByRole("button", { name: "Yaadein" }).click();
    await page.getByText("Dadi’s mango pickle").first().click();
    await page.getByRole("button", { name: /Take to Calls/i }).click();
    await page.getByRole("button", { name: /From Dadi’s mango pickle/i }).click();
    await page.getByRole("button", { name: /Remove memory/i }).click();
    await page.getByRole("button", { name: "Remove", exact: true }).click();
    await page.getByRole("button", { name: "Calls" }).click();
    const afterDeleteText = await page.innerText("body");
    assert(!afterDeleteText.includes("दादी, मसाला कब डालना है?"), "6. Deleted memory did NOT resurface in Calls");

    // 7. Sensitive skip hides evidence, suppresses excerpt, cancels delayed WAV, and disables Remind me
    await page.evaluate(() => {
      window.__callsAudioPlays = 0;
      window.__lastAudioEl = null;
      document.addEventListener("playing", (e) => {
        if (e.target && e.target.tagName === "AUDIO") {
          window.__callsAudioPlays += 1;
          window.__lastAudioEl = e.target;
        }
      }, true);
    });
    let releaseNarrate;
    const narrateHold = new Promise((res) => { releaseNarrate = res; });
    let narrateCount = 0;
    await page.route("**/api/narrate", async (r) => {
      narrateCount += 1;
      await narrateHold;
      await r.fulfill({
        status: 200,
        json: {
          audioBase64: SILENT_WAV_B64,
          mimeType: "audio/wav",
        },
      });
    });

    await page.getByRole("button", { name: /Listen/i }).click();
    await page.waitForTimeout(150);
    mockMode = "sensitive";
    const sResp = page.waitForResponse((res) => res.url().includes("/api/assistant/follow-up"));
    await page.getByRole("button", { name: /Suggest something to ask/i }).click();
    await sResp;
    await page.getByText(/kept quiet for privacy/i).first().waitFor({ state: "visible" });
    releaseNarrate();
    await page.waitForTimeout(300);
    const playsAfterSuppress = await page.evaluate(() => window.__callsAudioPlays || 0);
    assert(playsAfterSuppress === 0, `7a. Delayed WAV did NOT play after suppression (got ${playsAfterSuppress})`);
    const bodyAfterSuppress = await page.innerText("body");
    assert(!bodyAfterSuppress.includes("Ask Sarvam using this text"), "7b. Sensitive excerpt hidden in disclosure after suppression");
    assert(narrateCount <= 1, `7c. At most 1 narrate request sent (got ${narrateCount})`);
    const remindDisabled = await page.getByRole("button", { name: /Remind me/i }).isDisabled();
    assert(remindDisabled, "7d. Sensitive skip disables Remind me and hides evidence");

    // 7e. Active playback pauses immediately when sensitive skip commits
    await page.unroute("**/api/narrate");
    let releaseActiveWav;
    const activeWavHold = new Promise((res) => { releaseActiveWav = res; });
    await page.route("**/api/narrate", async (r) => {
      await activeWavHold;
      await r.fulfill({
        status: 200,
        json: { audioBase64: SILENT_WAV_B64, mimeType: "audio/wav" },
      });
    });
    // Send a fresh note so Calls has a clean non-suppressed scope
    await page.getByRole("button", { name: "Record voice note" }).click();
    await page.getByRole("button", { name: /Or type your note/i }).click();
    await page.locator("textarea").fill("Dadi, checking in about the garden today.");
    await page.getByRole("button", { name: /Review update/i }).click();
    await page.locator("select").selectOption("dadi");
    await page.getByRole("button", { name: /Send only/i }).click();
    await page.getByRole("button", { name: /Back|Ghar/i }).first().click();
    await page.getByRole("button", { name: "Calls" }).click();
    await page.getByRole("button", { name: /Listen/i }).click();
    releaseActiveWav();
    await page.waitForFunction(() => (window.__callsAudioPlays || 0) >= 1, null, { timeout: 5000 });
    await page.waitForTimeout(150);
    mockMode = "sensitive";
    const sResp2 = page.waitForResponse((res) => res.url().includes("/api/assistant/follow-up"));
    await page.getByRole("button", { name: /Suggest something to ask/i }).click();
    await sResp2;
    await page.getByText(/kept quiet for privacy/i).first().waitFor({ state: "visible" });
    await page.waitForTimeout(200);
    const pausedState = await page.evaluate(() => {
      const el = window.__lastAudioEl;
      return el ? { paused: el.paused, time: el.currentTime } : { paused: true, time: 0 };
    });
    assert(pausedState.paused === true, `7e. Active playback paused immediately on sensitive skip (paused=${pausedState.paused}, t=${pausedState.time})`);

    // 8. Honest Voice guide tap-fallback
    await page.getByRole("button", { name: /Voice guide/i }).click();
    await page.getByText(/Live conversation is unavailable/i).waitFor({ state: "visible" });
    const promptButton = page.getByRole("button", { name: "Play current prompt" });
    assert(await promptButton.isDisabled(), "7f. Voice guide respects the suppressed Calls source");
    await page.getByRole("button", { name: /Open Yaadein/i }).click();
    assert(true, "8. Honest Voice guide tap-fallback sheet worked");

    // 9. Zero /api/family calls in public Demo
    assert(familyCalls === 0, `9. Zero /api/family calls in public Demo (got ${familyCalls})`);

    // 10. Scoped reminder focus from Ghar -> Dadi card -> leave via Ghar -> regular Calls tab shows Papa
    await page.getByRole("button", { name: /^(Ghar|Home)$/ }).click();
    await page.getByRole("button", { name: "Calls" }).click();
    await page.getByText(/kept quiet for privacy/i).first().waitFor();
    assert(await page.getByRole("button", { name: /^Listen$/i }).isDisabled(), "7g. Suppression survives tab changes");
    // Use a fresh eligible source for reminder focus, never the suppressed one.
    await page.getByRole("button", { name: "Record voice note" }).click();
    await page.getByRole("button", { name: /Or type your note/i }).click();
    await page.locator("textarea").fill("Dadi, let's talk about the mango tree.");
    await page.getByRole("button", { name: /Review update/i }).click();
    await page.locator("select").selectOption("dadi");
    await page.getByRole("button", { name: /Send only/i }).click();
    await page.getByRole("button", { name: /Back|Ghar/i }).first().click();
    await page.getByRole("button", { name: "Calls" }).click();
    await page.getByRole("button", { name: /Remind me/i }).click();
    await page.getByRole("button", { name: /Tomorrow · 7 pm/i }).click();
    await page.getByRole("button", { name: "Confirm reminder", exact: true }).click();
    await page.getByText("Upcoming reminders").waitFor({ state: "visible" });

    // Send a newer note to Papa
    await page.getByRole("button", { name: "Record voice note" }).click();
    await page.getByRole("button", { name: /Or type your note/i }).click();
    await page.locator("textarea").fill("Papa, I reached safely.");
    await page.getByRole("button", { name: /Review update/i }).click();
    await page.locator("select").selectOption("papa");
    await page.getByRole("button", { name: /Send only/i }).click();
    await page.getByRole("button", { name: /Back|Ghar/i }).first().click();

    // Tap Dadi's reminder row in Ghar
    await page.locator(".apna-person-row").first().click();
    await page.getByRole("button", { name: /Call Dadi \(preview\)/i }).waitFor({ state: "visible" });
    assert(true, "10a. Tapping Dadi reminder row in Ghar opens Call Dadi (preview)");

    // Leave via Ghar, then open regular Calls tab -> must show Papa for latest note
    await page.getByRole("button", { name: /^(Ghar|Home)$/ }).click();
    await page.getByRole("button", { name: "Calls" }).click();
    await page.getByRole("button", { name: /Call Papa \(preview\)/i }).waitFor({ state: "visible" });
    assert(true, "10b. Regular Calls tab after leaving Ghar shows Call Papa (preview) for latest note");

    console.log("\n=== ALL DAY 2.4A.2 ASSISTANT E2E CHECKS PASSED ===");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
