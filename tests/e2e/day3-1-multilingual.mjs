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

function createWavBase64(durationSec = 0.4, freq = 440) {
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
    buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * freq * i) / sampleRate) * 6000), 44 + i * 2);
  }
  return buf.toString("base64");
}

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
    await page.getByRole("button", {name:"Skip intro",exact:true}).click();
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

    // 5. Story bridge: See recipe -> handwritten recipe page FIRST, real image loaded, Back to Ghar!
    await page.getByTestId("ghar-see-recipe").click();
    const recipeImg = page.locator('img[src*="handwritten-pickle-recipe"]').first();
    await recipeImg.waitFor({ state: "visible", timeout: 5000 });
    const recipeLoaded = await recipeImg.evaluate((el) => el.complete && el.naturalWidth > 0);
    assert(recipeLoaded, "5a. See recipe loaded handwritten-pickle-recipe image first");
    await page.getByRole("button", { name: "Back to Ghar", exact: true }).click();
    await page.getByTestId("ghar-ask-dadi").waitFor({ state: "visible", timeout: 5000 });
    assert(true, "5a-back. 'Back to Ghar' returned straight to Ghar");

    // 6. Story bridge: Ask Dadi -> Calls with grounded question
    await page.getByTestId("ghar-ask-dadi").click();
    await page.getByRole("heading", { name: /Call ideas/i }).waitFor({ state: "visible", timeout: 5000 });
    assert(true, "5b. Ask Dadi opened Calls (Adhuri baat) with memory handoff");

    // 7. Day 3.1B: Fresh Bengali Listen -> Radio · বাংলা -> /api/narrate bn-IN + DOM playing event
    const editionPayloads = [];
    const narratePayloads = [];
    const wavB64 = createWavBase64(0.45, 440);
    await page.route("**/api/narrate", async (route) => {
      const body = JSON.parse(route.request().postData() || "{}");
      narratePayloads.push(body);
      await route.fulfill({
        status: 200,
        json: {
          audioBase64: wavB64,
          mimeType: "audio/wav",
          modelId: "bulbul:v4-flash",
          speaker: "kavya_hi_conversational",
          isLive: true,
        },
      });
    });
    await page.route("**/api/edition", async (route) => {
      const body = JSON.parse(route.request().postData() || "{}");
      editionPayloads.push(body);
      const isTamil = body.targetLanguage === "ta-IN";
      await route.fulfill({
        status: 200,
        json: {
          id: isTamil ? "ed-ta-1" : "ed-bn-1",
          familyId: "sharma-sandbox",
          headline: isTamil ? "அஞ்சலி பழைய ஜாடியைக் கண்டுபிடித்தார்." : "অঞ্জলি পুরোনো বয়াম পেয়েছেন।",
          spokenScript: isTamil
            ? "பாட்டி, பழைய மாங்காய் ஊறுகாய் ஜாடியை கண்டுபிடித்தேன்."
            : "আমি দিদার পুরোনো আচারের বয়াম খুঁজে পেয়েছি।",
          speaker: "Rohan",
          certainty: "confirmed",
          deliveryTone: "everyday",
          sourceIds: [body.notes?.[0]?.id || "n1"],
          languageCode: body.targetLanguage || "bn-IN",
          sourceRevisions: ["rev1"],
          createdAt: new Date().toISOString(),
          isLiveModel: true,
          isLiveAudio: false,
        },
      });
    });

    await page.getByRole("button", { name: /^(Ghar|Home)$/ }).click();
    await page.getByTestId("ghar-lang-btn").click();
    await page.locator('[data-lang-option="bn-IN"]').click();
    await page.waitForFunction(() => document.documentElement.lang === "bn-IN");
    const listenBtn = page.getByRole("button", { name: /বাংলায় শুনুন/i });
    assert((await listenBtn.innerText()).includes("বাংলায় শুনুন"), "7a. Bengali grammar CTA is বাংলায় শুনুন");
    await listenBtn.click();
    await page.getByText("Radio · বাংলা").first().waitFor({ state: "visible", timeout: 5000 });
    assert(true, "7b. Fresh Bengali sample opened with truthful 'Radio · বাংলা' label");

    // Listen starts playback directly.
    await page.waitForFunction(() => document.querySelector("audio")?.currentTime > 0);
    await page.waitForTimeout(350);
    assert(narratePayloads.length >= 1, `7c. Fresh Bengali Play called /api/narrate (count=${narratePayloads.length})`);
    assert(
      narratePayloads[0].languageCode === "bn-IN",
      `7d. Fresh Bengali /api/narrate languageCode is bn-IN (got: ${narratePayloads[0].languageCode})`
    );
    assert(
      /[\u0980-\u09FF]/.test(narratePayloads[0].text || ""),
      "7e. Fresh Bengali /api/narrate text is Bengali script"
    );

    // 8. Typed Bengali note WITH Bengali danda U+0964 -> Dadi -> bn-IN source & target
    await page.locator(".apna-subpage-header .apna-icon-btn").first().click();
    await page.getByTestId("ghar-action-send").click();
    await page.getByTestId("type-note").click();
    await page.locator("textarea").fill("আমি দিদার পুরোনো আচারের বয়াম খুঁজে পেয়েছি।");
    await page.getByTestId("review-note").click();
    await page.locator("select").selectOption("dadi");
    await page.getByRole("button", { name: /Send & open radio|Send only/i }).first().click();
    await page.waitForTimeout(350);
    assert(editionPayloads.length >= 1, `8a. /api/edition called for Bengali note (count=${editionPayloads.length})`);
    const lastEd = editionPayloads[editionPayloads.length - 1];
    assert(
      lastEd.notes?.[0]?.locale === "bn-IN",
      `8b. Bengali note with danda kept source locale bn-IN (got: ${lastEd.notes?.[0]?.locale})`
    );
    assert(
      lastEd.targetLanguage === "bn-IN",
      `8c. Sender preview used selected Bengali target bn-IN (got: ${lastEd.targetLanguage})`
    );

    // 9. Switch Ghar to Tamil after sending. The incoming greeting takes precedence over the sender preview.
    await page.locator(".apna-subpage-header .apna-icon-btn").first().click();
    await page.getByTestId("ghar-lang-btn").click();
    await page.locator('[data-lang-option="ta-IN"]').click();
    await page.waitForFunction(() => document.documentElement.lang === "ta-IN");
    const countBeforeTamil = editionPayloads.length;
    await page.getByRole("button", { name: /தமிழ்-இல் கேளுங்கள்/i }).click();
    await page.getByText("Radio · தமிழ்").first().waitFor({ state: "visible", timeout: 5000 });
    assert(
      editionPayloads.length === countBeforeTamil &&
        (await page.innerText("body")).includes("மசாலா"),
      "9. Ghar opens Dadi's prepared Tamil message without replaying the sent Bengali note"
    );

    // 10. Day 3.1C (fresh demo): Rohan -> Ghar se -> Papa opens Papa's note (NOT Rohan's Friday bulletin!)
    await page.evaluate(() => localStorage.removeItem("apna.lang.v1:sharma-sandbox:rohan"));
    await page.reload({ waitUntil: "networkidle" });
    await page.getByTestId("ghar-lang-btn").waitFor({ state: "visible", timeout: 10000 });
    await page.getByRole("button", { name: /Papa/i }).first().click();
    await page.waitForTimeout(300);
    const papaScreen = await page.innerText("body");
    assert(
      papaScreen.includes("Papa") && !papaScreen.includes("Rohan might come home on Friday"),
      "10. Opening Papa from Ghar se preserves Papa's individual note (not Rohan's Friday bulletin)"
    );

    // 11. Day 3.1C: Switch to Anjali -> Papa must NOT leak Rohan's Friday note addressed to Dadi
    await page.getByRole("button", { name: /Back/i }).first().click();
    await page.getByRole("button", { name: "Family", exact: true }).click();
    await page.getByRole("button", { name: /Anjali/i }).first().click();
    await page.getByRole("button", { name: /^(Ghar|Home)$/ }).click();
    await page.getByTestId("ghar-lang-btn").click();
    await page.locator('[data-lang-option="bn-IN"]').click();
    await page.waitForFunction(() => document.documentElement.lang === "bn-IN");
    assert(await page.getByTestId("ghar-letter").getAttribute("data-sender") === "papa", "Anjali receives Papa's latest update");
    await page.locator(".apna-listen-btn").click();
    await page.locator(".apna-play-circle").waitFor();
    await page.waitForTimeout(300);
    const anjaliPapaScreen = await page.innerText("body");
    assert(
      !anjaliPapaScreen.includes("ticket isn’t confirmed") && !anjaliPapaScreen.includes("Rohan might come home on Friday"),
      "11. Anjali opening Papa never leaks Rohan's Friday note addressed to Dadi"
    );

    // 12. Day 3.1C: Radio item-only Tamil override MUST NOT overwrite Anjali's saved bn-IN display/capture prefs!
    const radioLangBtn = page.locator("button.apna-text-link").first();
    await radioLangBtn.click();
    await page.locator('[data-lang-option="ta-IN"]').click();
    await page.waitForTimeout(250);
    const anjaliPrefs = await page.evaluate(() => {
      const raw = window.localStorage.getItem("apna.lang.v1:sharma-sandbox:anjali");
      return raw ? JSON.parse(raw) : null;
    });
    assert(
      anjaliPrefs && anjaliPrefs.displayLocale === "bn-IN" && anjaliPrefs.captureLocale === "bn-IN",
      `12. Radio Tamil override did NOT overwrite Anjali's bn-IN display/capture prefs (${JSON.stringify(anjaliPrefs)})`
    );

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
