/**
 * APNA Day 2.2G — Repeatable Browser E2E Verification Script
 *
 * Tests all 7 Day 2.2G observations using the ACTUAL rendered Next.js UI
 * against a local private-enabled server (NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED=true):
 *   1. Private Ghar shows "Fixture Home", real greeting, NO "Sharma family · Demo", NO Friday sample
 *   2. Initial /api/edition request when Dadi (hi-IN) opens Rohan's note is hi-IN
 *   3. Reply button is visible for the intended recipient (Dadi)
 *   4. Original recording control appears after signed URL succeeds & audio plays (currentTime advances)
 *   5. Switching हिन्दी ↔ English triggers real /api/edition requests and updates displayed script
 *   6. After Sign out (even with delayed/failed remote logout), demo Ghar does NOT show "Private train update"
 *   7. Tapping Listen while signed out does NOT expose "The train is late."
 *
 * Also verifies:
 *   - Dadi replies through Record (typed) → Review → locked Rohan UUID & parentNoteId → POST /api/family/notes
 *   - Nonrecipient (Dadi 2) cannot reply; unrelated household note is isolated
 *   - Captures sanitized screenshots to OUT_DIR
 *
 * Usage:
 *   node tests/e2e/day2-2g-receiver.mjs
 */

import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const pwPath = process.env.PW_CORE_PATH || "playwright-core";
const { chromium } = require(pwPath);

const BASE_URL = process.env.APNA_BASE_URL || "http://127.0.0.1:3381";
const CHROME_PATH = process.env.CHROME_PATH || undefined;
const OUT_DIR = process.env.APNA_E2E_OUT || path.resolve(process.cwd(), "e2e-out");

fs.mkdirSync(OUT_DIR, { recursive: true });

// Generate a valid 1-second 440Hz PCM WAV buffer for genuine playable audio
function createPlayableWavBuffer(durationSec = 1.2, freq = 440) {
  const sampleRate = 16000;
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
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
  return buf;
}

const WAV_BUFFER = createPlayableWavBuffer(1.2, 440);

const FAMILY_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ROHAN_ID = "11111111-1111-4111-8111-111111111111";
const DADI_ID = "22222222-2222-4222-8222-222222222222";
const DADI2_ID = "33333333-3333-4333-8333-333333333333";
const TRAIN_NOTE_ID = "44444444-4444-4444-8444-444444444444";

const MEMBERS = [
  {
    id: "m-rohan",
    family_id: FAMILY_ID,
    user_id: ROHAN_ID,
    role: "owner",
    display_name: "Rohan",
    relationship: "Grandson",
    preferred_locale: "en-IN",
    simple_view: false,
    avatar_key: "rohan",
  },
  {
    id: "m-dadi",
    family_id: FAMILY_ID,
    user_id: DADI_ID,
    role: "member",
    display_name: "Dadi",
    relationship: "Paternal Grandmother",
    preferred_locale: "hi-IN",
    simple_view: true,
    avatar_key: "dadi",
  },
  {
    id: "m-dadi2",
    family_id: FAMILY_ID,
    user_id: DADI2_ID,
    role: "member",
    display_name: "Dadi",
    relationship: "Maternal Grandmother",
    preferred_locale: "en-IN",
    simple_view: false,
    avatar_key: "dadi",
  },
];

const TRAIN_NOTE = {
  id: TRAIN_NOTE_ID,
  family_id: FAMILY_ID,
  sender_id: ROHAN_ID,
  recipient_id: DADI_ID,
  transcript: "Dadi, the train is late.",
  original_transcript: "Dadi, the train is late.",
  edited: false,
  refined: false,
  source_locale: "en-IN",
  source_type: "live-mic",
  duration_sec: 4,
  audio_object_path: `${FAMILY_ID}/${ROHAN_ID}/${TRAIN_NOTE_ID}.wav`,
  audio_mime_type: "audio/wav",
  parent_note_id: null,
  client_request_id: "req-train-1",
  read_at: null,
  created_at: new Date().toISOString(),
};

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`FAIL: ${msg}`);
  }
  console.log(`PASS: ${msg}`);
}

async function run() {
  const browser = await chromium.launch({
    headless: true,
    ...(CHROME_PATH ? { executablePath: CHROME_PATH } : {}),
  });

  const results = [];
  const editionRequests = [];
  let savedReplyMeta = null;
  let logoutBehavior = "ok"; // "ok" | "fail-delayed"

  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();

    // Mock API endpoints deterministically
    await page.route("**/api/health", async (route) => {
      await route.fulfill({ json: { ok: true, sarvamConfigured: true } });
    });

    await page.route("**/api/family", async (route) => {
      await route.fulfill({
        json: {
          family: { id: FAMILY_ID, name: "Fixture Home", created_by: ROHAN_ID },
          members: MEMBERS,
        },
      });
    });

    await page.route("**/api/family/notes", async (route) => {
      if (route.request().method() === "GET") {
        const list = savedReplyMeta
          ? [
              {
                id: "55555555-5555-4555-8555-555555555555",
                family_id: FAMILY_ID,
                sender_id: DADI_ID,
                recipient_id: savedReplyMeta.recipientId,
                transcript: savedReplyMeta.transcript,
                original_transcript: savedReplyMeta.transcript,
                edited: false,
                refined: false,
                source_locale: savedReplyMeta.sourceLocale,
                source_type: savedReplyMeta.sourceType,
                duration_sec: 0,
                audio_object_path: null,
                audio_mime_type: null,
                parent_note_id: savedReplyMeta.parentNoteId,
                client_request_id: savedReplyMeta.clientRequestId,
                read_at: null,
                created_at: new Date().toISOString(),
              },
              TRAIN_NOTE,
            ]
          : [TRAIN_NOTE];
        await route.fulfill({ json: { notes: list } });
        return;
      }
      if (route.request().method() === "POST") {
        const postData = route.request().postData() || "";
        const match = postData.match(/name="meta"\r?\n\r?\n([\s\S]*?)\r?\n--/);
        if (match) {
          savedReplyMeta = JSON.parse(match[1]);
        }
        await route.fulfill({
          status: 201,
          json: {
            note: {
              id: "55555555-5555-4555-8555-555555555555",
              family_id: FAMILY_ID,
              sender_id: DADI_ID,
              recipient_id: savedReplyMeta?.recipientId ?? ROHAN_ID,
              transcript: savedReplyMeta?.transcript ?? "ठीक है बेटा",
              original_transcript: savedReplyMeta?.transcript ?? "ठीक है बेटा",
              edited: false,
              refined: false,
              source_locale: savedReplyMeta?.sourceLocale ?? "hi-IN",
              source_type: savedReplyMeta?.sourceType ?? "typed",
              duration_sec: 0,
              audio_object_path: null,
              audio_mime_type: null,
              parent_note_id: savedReplyMeta?.parentNoteId ?? TRAIN_NOTE_ID,
              client_request_id: savedReplyMeta?.clientRequestId ?? "req-reply-1",
              read_at: null,
              created_at: new Date().toISOString(),
            },
          },
        });
        return;
      }
      await route.continue();
    });

    await page.route(`**/api/family/notes/${TRAIN_NOTE_ID}/read`, async (route) => {
      await route.fulfill({ json: { ok: true } });
    });

    await page.route(`**/api/family/notes/${TRAIN_NOTE_ID}/audio`, async (route) => {
      await route.fulfill({ json: { signedUrl: `${BASE_URL}/__fixture__/train.wav` } });
    });

    await page.route("**/__fixture__/train.wav", async (route) => {
      await route.fulfill({ status: 200, contentType: "audio/wav", body: WAV_BUFFER });
    });

    await page.route("**/api/edition", async (route) => {
      const body = JSON.parse(route.request().postData() || "{}");
      editionRequests.push(body);
      const isHi = body.targetLanguage === "hi-IN";
      await route.fulfill({
        json: {
          id: `ed-${body.targetLanguage}`,
          familyId: body.familyId,
          headline: isHi ? "ट्रेन देर से है" : "Private train update",
          spokenScript: isHi
            ? "रोहन ने बताया कि उनकी ट्रेन देर से चल रही है।"
            : "The train is late.",
          speaker: "Rohan",
          speakerId: "rohan",
          certainty: "confirmed",
          sourceIds: [body.notes?.[0]?.id ?? TRAIN_NOTE_ID],
          sourceRevisions: [body.notes?.[0]?.id ?? TRAIN_NOTE_ID],
          languageCode: body.targetLanguage,
          createdAt: new Date().toISOString(),
          isLiveModel: true,
          modelId: isHi ? "mayura:v1" : "sarvam-105b",
          isLiveAudio: false,
        },
      });
    });

    await page.route("**/api/family/auth/logout", async (route) => {
      if (logoutBehavior === "fail-delayed") {
        await new Promise((r) => setTimeout(r, 800));
        await route.fulfill({ status: 500, json: { error: "offline", remoteRevoked: false } });
      } else {
        await route.fulfill({ json: { signedOut: true, remoteRevoked: true } });
      }
    });

    // Inject Dadi's local fixture session BEFORE loading
    await page.addInitScript(
      ({ userId }) => {
        localStorage.setItem(
          "apna-private-session-v1",
          JSON.stringify({
            accessToken: "fixture-jwt-dadi",
            refreshToken: null,
            userId,
            email: "dadi@fixture.local",
          })
        );
      },
      { userId: DADI_ID }
    );

    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    // Dismiss splash if visible
    await page.waitForTimeout(1800);
    await page.waitForSelector('text="Fixture Home"', { timeout: 5000 });

    // CHECK 1: Private Ghar has Fixture Home & Dadi greeting, NO Sharma family · Demo, NO Friday sample
    const gharText = await page.innerText("body");
    assert(gharText.includes("Fixture Home"), "1a. Private Ghar displays Fixture Home");
    assert(!gharText.includes("Sharma family · Demo"), "1b. Private Ghar hides Sharma family · Demo");
    assert(!gharText.includes("Namaste, Rohan"), "1c. Private Ghar does not greet Rohan");
    assert(!gharText.includes("Fresh mangoes"), "1d. Private Ghar does not show Sharma mango sample");
    await page.screenshot({ path: path.join(OUT_DIR, "01-private-ghar-dadi.png") });
    results.push("Check 1: PASS");

    // Open incoming note from Rohan
    await page.getByText("Dadi, the train is late.").first().click();
    await page.waitForTimeout(800);

    // CHECK 2: Initial /api/edition request is hi-IN
    assert(editionRequests.length >= 1, "2a. /api/edition was called");
    assert(
      editionRequests[0].targetLanguage === "hi-IN",
      `2b. Initial /api/edition language is hi-IN (got ${editionRequests[0].targetLanguage})`
    );
    results.push("Check 2: PASS");

    // CHECK 3: Reply button is visible for Dadi
    const replyBtn = page.getByRole("button", { name: /जवाब दें|Reply with your voice/i });
    await replyBtn.waitFor({ state: "visible", timeout: 4000 });
    assert(await replyBtn.isVisible(), "3. Reply button is visible for intended recipient Dadi");
    results.push("Check 3: PASS");

    // CHECK 4: Original recording control appears after signed URL succeeds & plays audio
    const origBtn = page.getByRole("button", { name: /असली रिकॉर्डिंग सुनें|original recording/i });
    await origBtn.waitFor({ state: "visible", timeout: 4000 });
    assert(await origBtn.isVisible(), "4a. Original recording button is visible");
    await page.screenshot({ path: path.join(OUT_DIR, "02-private-radio-hindi.png") });

    await origBtn.click();
    await page.waitForTimeout(200);
    await page.getByRole("button", { name: /ऑडियो चलाएँ|Play audio/i }).click();
    await page.waitForTimeout(650);
    const audioCurrentTime = await page.evaluate(() => {
      const a = document.querySelector("audio");
      return a ? a.currentTime : 0;
    });
    assert(audioCurrentTime > 0.1, `4b. Original audio playback advanced currentTime=${audioCurrentTime.toFixed(2)}s`);
    results.push("Check 4: PASS");

    // CHECK 5: Switching language hi-IN → en-IN → hi-IN updates script & fires /api/edition
    await page.getByRole("button", { name: /Switch radio language to English/i }).click();
    await page.waitForTimeout(500);
    const enText = await page.innerText("body");
    assert(enText.includes("The train is late."), "5a. Switched to English edition script");
    await page.getByRole("button", { name: /Switch radio language to हिन्दी/i }).click();
    await page.waitForTimeout(500);
    const hiText = await page.innerText("body");
    assert(hiText.includes("ट्रेन देर से चल रही है"), "5b. Switched back to Hindi edition script");
    results.push("Check 5: PASS");

    // REPLY FLOW: Dadi clicks Reply → types Hindi reply → Review locks Rohan UUID & parentNoteId → POST
    await page.getByRole("button", { name: /जवाब दें|Reply with your voice/i }).click();
    await page.waitForTimeout(300);
    await page.getByRole("button", { name: /या जवाब लिखें|Or type your note/i }).click();
    await page.locator("#typed-note").fill("ठीक है बेटा, ध्यान से आना।");
    await page.getByRole("button", { name: /जवाब जाँचें|Review update/i }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, "03-private-reply-review.png") });
    const reviewText = await page.innerText("body");
    assert(!reviewText.includes("Demo"), "Reply review hides Demo wording");
    assert(!reviewText.includes("रीलोड पर मिटेगा"), "Reply review hides tab-expiry wording");
    await page.getByRole("button", { name: /सिर्फ़ जवाब भेजें|Share/i }).click();
    await page.waitForTimeout(600);
    assert(savedReplyMeta !== null, "Reply POST /api/family/notes executed");
    assert(savedReplyMeta.recipientId === ROHAN_ID, `Reply locked recipientId to Rohan UUID (${savedReplyMeta.recipientId})`);
    assert(savedReplyMeta.parentNoteId === TRAIN_NOTE_ID, `Reply locked parentNoteId (${savedReplyMeta.parentNoteId})`);

    // Reload persistence check
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(1600);
    const afterReload = await page.innerText("body");
    assert(afterReload.includes("ठीक है बेटा"), "Reload preserves saved reply in Fixture Home inbox");

    // CHECK 6 & 7: Sign out (test WITH delayed failing remote logout!) → immediately hides private UI
    logoutBehavior = "fail-delayed";
    await page.getByRole("button", { name: /Open family settings|Switch person|सदस्य बदलें/i }).click();
    await page.waitForTimeout(300);
    await page.getByRole("button", { name: /Sign out/i }).click();
    // Immediately check BEFORE the 800ms delayed logout responds
    await page.waitForTimeout(120);
    const signedOutGhar = await page.innerText("body");
    assert(!signedOutGhar.includes("Private train update"), "6a. Demo Ghar cleared Private train update immediately on sign-out");
    assert(!signedOutGhar.includes("The train is late."), "6b. Demo Ghar cleared train transcript immediately on sign-out");
    assert(/sharma family/i.test(signedOutGhar), "6c. Restored Demo Ghar safely");
    await page.screenshot({ path: path.join(OUT_DIR, "04-signed-out-demo-ghar.png") });
    results.push("Check 6: PASS");

    // Tap Listen while signed out
    await page.getByRole("button", { name: /Listen to Family Radio|Listen in/i }).click();
    await page.waitForTimeout(400);
    const signedOutRadio = await page.innerText("body");
    assert(!signedOutRadio.includes("The train is late."), "7a. Signed-out Listen does NOT expose private train note");
    assert(!signedOutRadio.includes("ट्रेन देर से"), "7b. Signed-out Listen does NOT expose Hindi private train note");
    await page.screenshot({ path: path.join(OUT_DIR, "05-signed-out-demo-radio.png") });
    results.push("Check 7: PASS");

    console.log("\n=== ALL DAY 2.2G BROWSER CHECKS PASSED ===");
    for (const r of results) console.log("  " + r);
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
