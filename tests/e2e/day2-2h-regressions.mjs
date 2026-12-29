/**
 * APNA Day 2.2H — Permanent Playwright Regression Tests
 *
 * Tests both follow-up cases discovered on 730bdd2:
 *   1. expiry: sign-out MUST win over an earlier pending refresh-token rotation;
 *      after reload (without reinjecting session), private inbox does NOT return.
 *   2. withdraw: after a successful empty inbox refresh (200 { notes: [] }),
 *      a previously opened private note stops appearing in Ghar hero and cannot
 *      reopen from the hero CTA / cached Hindi radio.
 *   3. withdraw-207: HTTP 207 (withdrawn: true, storageCleaned: false) still
 *      evicts the note from inbox, hero, and player while showing honest status.
 *
 * Usage:
 *   node tests/e2e/day2-2h-regressions.mjs
 */

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pwPath = process.env.PW_CORE_PATH || "playwright-core";
const { chromium } = require(pwPath);

const BASE_URL = process.env.APNA_BASE_URL || "http://127.0.0.1:3381";
const CHROME_PATH = process.env.CHROME_PATH || undefined;

const FAMILY_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ROHAN_ID = "11111111-1111-4111-8111-111111111111";
const DADI_ID = "22222222-2222-4222-8222-222222222222";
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
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`PASS: ${msg}`);
}

async function testExpiry(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  let force401 = false;
  let refreshStartedResolve;
  const refreshStarted = new Promise((res) => { refreshStartedResolve = res; });
  let releaseRefresh;
  const refreshGate = new Promise((res) => { releaseRefresh = res; });
  let refreshCompleted = false;
  let refreshAborted = false;

  await page.route("**/api/health", (r) => r.fulfill({ json: { ok: true, sarvamConfigured: true } }));
  await page.route("**/api/family", (r) => {
    if (force401) {
      return r.fulfill({ status: 401, json: { error: "expired" } });
    }
    return r.fulfill({
      json: {
        family: { id: FAMILY_ID, name: "Fixture Home", created_by: ROHAN_ID },
        members: MEMBERS,
      },
    });
  });
  await page.route("**/api/family/notes", (r) => {
    if (force401) {
      return r.fulfill({ status: 401, json: { error: "expired" } });
    }
    return r.fulfill({ json: { notes: [TRAIN_NOTE] } });
  });
  await page.route("**/api/family/auth/refresh", async (r) => {
    refreshStartedResolve(true);
    await refreshGate;
    try {
      await r.fulfill({
        json: {
          accessToken: "fresh-rotated-jwt",
          refreshToken: "fresh-rotated-refresh",
          user: { id: DADI_ID, email: "dadi@fixture.local" },
        },
      });
      refreshCompleted = true;
    } catch {
      refreshAborted = true;
    }
  });
  await page.route("**/api/family/auth/logout", (r) =>
    r.fulfill({ json: { signedOut: true, remoteRevoked: true } })
  );

  // Inject session ONLY ONCE via sessionStorage marker so reload does NOT reinject
  await page.addInitScript(
    ({ userId }) => {
      if (!sessionStorage.getItem("__fixture_injected")) {
        sessionStorage.setItem("__fixture_injected", "1");
        localStorage.setItem(
          "apna-private-session-v1",
          JSON.stringify({
            accessToken: "initial-valid-jwt",
            refreshToken: "old-refresh-token",
            userId,
            email: "dadi@fixture.local",
          })
        );
      }
    },
    { userId: DADI_ID }
  );

  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.waitForTimeout(1600);
  await page.waitForSelector('text="Fixture Home"', { timeout: 5000 });

  // NOW simulate token expiry on a later refresh and HOLD the refresh response open
  force401 = true;
  await page.getByRole("button", { name: "Refresh family updates" }).click();
  await refreshStarted;
  assert(true, "expiry: refresh request started on 401 and held open");

  // Sign out WHILE refresh is deterministically held open
  await page.getByRole("button", { name: /Open family settings|Switch person|सदस्य बदलें/i }).click();
  await page.waitForTimeout(200);
  await page.getByRole("button", { name: /Sign out/i }).click();
  await page.waitForTimeout(150);

  const afterLogoutStored = await page.evaluate(() => localStorage.getItem("apna-private-session-v1"));
  assert(afterLogoutStored === null, "expiry: localStorage cleared immediately on sign-out");

  // Release the held refresh response AFTER local logout completed
  releaseRefresh();
  await page.waitForTimeout(400);
  const afterDelayedRefresh = await page.evaluate(() => localStorage.getItem("apna-private-session-v1"));
  assert(
    afterDelayedRefresh === null,
    `expiry: late refresh did NOT recreate session (completed=${refreshCompleted}, aborted=${refreshAborted})`
  );

  // Reload without reinjecting session
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1600);
  const afterReloadText = await page.innerText("body");
  assert(/sharma family/i.test(afterReloadText), "expiry: reload stays in signed-out Demo mode");
  assert(!afterReloadText.includes("Fixture Home"), "expiry: private inbox did NOT return after reload");

  await context.close();
}

async function testWithdraw(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  let notesResponse = [TRAIN_NOTE];

  await page.route("**/api/health", (r) => r.fulfill({ json: { ok: true, sarvamConfigured: true } }));
  await page.route("**/api/family", (r) =>
    r.fulfill({
      json: {
        family: { id: FAMILY_ID, name: "Fixture Home", created_by: ROHAN_ID },
        members: MEMBERS,
      },
    })
  );
  await page.route("**/api/family/notes", (r) => r.fulfill({ json: { notes: notesResponse } }));
  await page.route(`**/api/family/notes/${TRAIN_NOTE_ID}/read`, (r) => r.fulfill({ json: { ok: true } }));
  await page.route(`**/api/family/notes/${TRAIN_NOTE_ID}/audio`, (r) =>
    r.fulfill({ status: 404, json: { error: "not found" } })
  );
  await page.route("**/api/edition", (r) => {
    const body = JSON.parse(r.request().postData() || "{}");
    const isHi = body.targetLanguage === "hi-IN";
    return r.fulfill({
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
        sourceIds: [TRAIN_NOTE_ID],
        sourceRevisions: [TRAIN_NOTE_ID],
        languageCode: body.targetLanguage,
        createdAt: new Date().toISOString(),
        isLiveModel: true,
        modelId: isHi ? "mayura:v1" : "sarvam-105b",
        isLiveAudio: false,
      },
    });
  });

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
  await page.waitForTimeout(1600);
  await page.waitForSelector('text="Fixture Home"', { timeout: 5000 });

  // Open incoming note to populate hero & edition cache
  await page.getByText("Dadi, the train is late.").first().click();
  await page.waitForTimeout(600);
  const radioText = await page.innerText("body");
  assert(radioText.includes("ट्रेन देर से चल रही है"), "withdraw: opened private Hindi radio");

  // Go back to Ghar
  await page.locator(".apna-subpage-header .apna-icon-btn").first().click();
  await page.waitForTimeout(300);

  // Now simulate server returning empty authoritative inbox
  notesResponse = [];
  await page.getByRole("button", { name: "Refresh family updates" }).click();
  await page.waitForTimeout(500);

  const gharAfter = await page.innerText("body");
  assert(!gharAfter.includes("Dadi, the train is late."), "withdraw: removed note cleared from Ghar hero & inbox");
  assert(!gharAfter.includes("ट्रेन देर से"), "withdraw: removed Hindi headline cleared from Ghar hero");
  assert(gharAfter.includes("संदेश रिकॉर्ड करें") || gharAfter.includes("संदेश भेजें"), "withdraw: hero CTA reset to Record update");

  // Clicking hero button must NOT reopen the cached Hindi radio
  await page.getByRole("button", { name: /Record your first private family update/i }).click();
  await page.waitForTimeout(300);
  const afterHeroTap = await page.innerText("body");
  assert(!afterHeroTap.includes("ट्रेन देर से चल रही है"), "withdraw: hero CTA does NOT reopen removed cached radio");

  await context.close();
}

async function testWithdraw207(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  const rohanNote = { ...TRAIN_NOTE, sender_id: ROHAN_ID, recipient_id: DADI_ID };
  let notesResponse = [rohanNote];

  await page.route("**/api/health", (r) => r.fulfill({ json: { ok: true, sarvamConfigured: true } }));
  await page.route("**/api/family", (r) =>
    r.fulfill({
      json: {
        family: { id: FAMILY_ID, name: "Fixture Home", created_by: ROHAN_ID },
        members: MEMBERS,
      },
    })
  );
  await page.route("**/api/family/notes", async (r) => {
    if (r.request().method() === "DELETE") {
      notesResponse = [];
      return r.fulfill({
        status: 207,
        json: { withdrawn: true, storageCleaned: false, error: "Audio cleanup pending." },
      });
    }
    return r.fulfill({ json: { notes: notesResponse } });
  });
  await page.route(`**/api/family/notes/${TRAIN_NOTE_ID}/audio`, (r) =>
    r.fulfill({ status: 404, json: { error: "not found" } })
  );
  await page.route("**/api/edition", (r) =>
    r.fulfill({
      json: {
        id: "ed-en",
        familyId: FAMILY_ID,
        headline: "Private train update",
        spokenScript: "The train is late.",
        speaker: "Rohan",
        speakerId: "rohan",
        certainty: "confirmed",
        sourceIds: [TRAIN_NOTE_ID],
        sourceRevisions: [TRAIN_NOTE_ID],
        languageCode: "en-IN",
        createdAt: new Date().toISOString(),
        isLiveModel: true,
        modelId: "sarvam-105b",
        isLiveAudio: false,
      },
    })
  );

  await page.addInitScript(
    ({ userId }) => {
      localStorage.setItem(
        "apna-private-session-v1",
        JSON.stringify({
          accessToken: "fixture-jwt-rohan",
          refreshToken: null,
          userId,
          email: "rohan@fixture.local",
        })
      );
    },
    { userId: ROHAN_ID }
  );

  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.waitForTimeout(1600);
  await page.waitForSelector('text="Fixture Home"', { timeout: 5000 });

  // Open note first so hero & edition cache are populated
  await page.getByText("Dadi, the train is late.").first().click();
  await page.waitForTimeout(400);
  await page.locator(".apna-subpage-header .apna-icon-btn").first().click();
  await page.waitForTimeout(300);

  // Withdraw returns HTTP 207
  await page.getByRole("button", { name: "Withdraw shared update" }).click();
  await page.waitForTimeout(400);
  const afterWithdraw = await page.innerText("body");
  assert(!afterWithdraw.includes("Dadi, the train is late."), "withdraw-207: note cleared from hero & inbox on 207");
  assert(afterWithdraw.includes("Audio cleanup pending."), "withdraw-207: honest partial-cleanup notice shown");

  await context.close();
}

function makeOlderNotes(count) {
  const baseMs = Date.now() - 60_000;
  return Array.from({ length: count }, (_, idx) => ({
    id: `66666666-6666-4666-8666-${String(idx + 1).padStart(12, "0")}`,
    family_id: FAMILY_ID,
    sender_id: ROHAN_ID,
    recipient_id: DADI_ID,
    transcript: `Older family update ${idx + 1}`,
    original_transcript: `Older family update ${idx + 1}`,
    edited: false,
    refined: false,
    source_locale: "en-IN",
    source_type: "typed",
    duration_sec: 0,
    audio_object_path: null,
    audio_mime_type: null,
    parent_note_id: null,
    client_request_id: `req-old-${idx + 1}`,
    read_at: new Date(baseMs - idx * 60_000).toISOString(),
    created_at: new Date(baseMs - idx * 60_000).toISOString(),
  }));
}

async function testPageLimit(browser, remainingCount) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  const olderNotes = makeOlderNotes(50);
  let notesResponse = [TRAIN_NOTE, ...olderNotes.slice(0, 49)];

  await page.route("**/api/health", (r) => r.fulfill({ json: { ok: true, sarvamConfigured: true } }));
  await page.route("**/api/family", (r) =>
    r.fulfill({
      json: {
        family: { id: FAMILY_ID, name: "Fixture Home", created_by: ROHAN_ID },
        members: MEMBERS,
      },
    })
  );
  await page.route("**/api/family/notes", (r) => r.fulfill({ json: { notes: notesResponse } }));
  await page.route(`**/api/family/notes/${TRAIN_NOTE_ID}/read`, (r) => r.fulfill({ json: { ok: true } }));
  await page.route(`**/api/family/notes/${TRAIN_NOTE_ID}/audio`, (r) =>
    r.fulfill({ status: 404, json: { error: "not found" } })
  );
  await page.route("**/api/edition", (r) => {
    const body = JSON.parse(r.request().postData() || "{}");
    const isHi = body.targetLanguage === "hi-IN";
    return r.fulfill({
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
        sourceIds: [TRAIN_NOTE_ID],
        sourceRevisions: [TRAIN_NOTE_ID],
        languageCode: body.targetLanguage,
        createdAt: new Date().toISOString(),
        isLiveModel: true,
        modelId: isHi ? "mayura:v1" : "sarvam-105b",
        isLiveAudio: false,
      },
    });
  });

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
  await page.waitForTimeout(1600);
  await page.waitForSelector('text="Fixture Home"', { timeout: 5000 });

  // Receiver opens the newest note and caches Hindi edition
  await page.getByText("Dadi, the train is late.").first().click();
  await page.waitForTimeout(500);
  const radioText = await page.innerText("body");
  assert(radioText.includes("ट्रेन देर से चल रही है"), `page-limit-${remainingCount}: opened private Hindi radio`);

  // Go back to Ghar
  await page.locator(".apna-subpage-header .apna-icon-btn").first().click();
  await page.waitForTimeout(300);

  // Refresh returns remainingCount older notes WITHOUT TRAIN_NOTE
  notesResponse = olderNotes.slice(0, remainingCount);
  await page.getByRole("button", { name: "Refresh family updates" }).click();
  await page.waitForTimeout(500);

  const gharAfter = await page.innerText("body");
  assert(
    !gharAfter.includes("Dadi, the train is late."),
    `page-limit-${remainingCount}: omitted note cleared from Ghar hero & inbox`
  );
  assert(
    !gharAfter.includes("ट्रेन देर से"),
    `page-limit-${remainingCount}: omitted Hindi headline cleared from Ghar hero`
  );
  assert(
    gharAfter.includes("संदेश रिकॉर्ड करें") || gharAfter.includes("संदेश भेजें"),
    `page-limit-${remainingCount}: hero CTA reset to Record update`
  );
  if (remainingCount === 50) {
    assert(
      !gharAfter.includes("withdrawn"),
      "page-limit-50: does NOT falsely claim note was withdrawn on full page"
    );
  }

  // Hero button must NOT reopen cached Hindi radio
  await page.getByRole("button", { name: /Record your first private family update/i }).click();
  await page.waitForTimeout(300);
  const afterHeroTap = await page.innerText("body");
  assert(
    !afterHeroTap.includes("ट्रेन देर से चल रही है"),
    `page-limit-${remainingCount}: hero CTA does NOT reopen omitted cached radio`
  );

  await context.close();
}

async function run() {
  const browser = await chromium.launch({
    headless: true,
    ...(CHROME_PATH ? { executablePath: CHROME_PATH } : {}),
  });
  try {
    await testExpiry(browser);
    await testWithdraw(browser);
    await testWithdraw207(browser);
    await testPageLimit(browser, 49);
    await testPageLimit(browser, 50);
    console.log("\n=== ALL DAY 2.2H/2.2I PLAYWRIGHT REGRESSIONS PASSED ===");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
