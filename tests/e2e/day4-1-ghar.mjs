import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)(
  process.env.PW_CORE_PATH || "playwright-core",
);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
});
const out = process.env.APNA_E2E_OUT || "../ghar-shots";
mkdirSync(out, { recursive: true });
const errors = [];
try {
  for (const [viewer, sender, label] of [
    ["Rohan", "dadi", /Dadi/i],
    ["Mili", "ma", /Ma|মা/i],
    ["Kavin", "paati", /Paati|பாட்டி/i],
    ["Anjali", "papa", /Papa|पापा/i],
    ["Papa", "anjali", /Anjali|अंजलि/i],
    ["Dadi", "rohan"],
    ["Ma", "mili"],
    ["Paati", "kavin"],
  ]) {
    const page = await browser.newPage({
      viewport: { width: label ? 390 : 360, height: 844 },
      deviceScaleFactor: 2,
    });
    page.setDefaultTimeout(15000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/api/**", (r) => {
      if (r.request().method() !== "GET") errors.push(r.request().url());
      return r.fulfill({ json: { enabled: false } });
    });
    const id = (k) => page.getByTestId(k);
    await page.goto(process.env.APNA_BASE_URL || "http://127.0.0.1:46941", {
      timeout: 120000,
      waitUntil: "domcontentloaded",
    });
    await id("ghar-letter").waitFor();
    await page.locator(".apna-splash").waitFor({ state: "hidden" });
    const family = ["Mili", "Ma"].includes(viewer)
      ? "chatterjee"
      : ["Kavin", "Paati"].includes(viewer)
        ? "iyer"
        : "sharma";
    if (family !== "sharma") {
      await id("ghar-family-switch").click();
      await page
        .locator('[data-family-option="' + family + '-sandbox"]')
        .click();
    }
    if (!["Mili", "Rohan", "Kavin"].includes(viewer)) {
      await page.locator("nav.apna-bottom-nav button").last().click();
      await page
        .locator("button.apna-person-row")
        .filter({ hasText: new RegExp("^" + viewer) })
        .first()
        .click();
    }
    const card = id(label ? "ghar-letter" : "elder-letter");
    await card
      .locator(
        (label ? ".home-window " : "") + '[data-portrait="' + sender + '"]',
      )
      .waitFor();
    if (!label) {
      const scripts = {
        Dadi: /\p{Script=Devanagari}/u,
        Ma: /\p{Script=Bengali}/u,
        Paati: /\p{Script=Tamil}/u,
      };
      assert.match(await card.locator("p").innerText(), scripts[viewer]);
    }
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(2600);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.screenshot({ path: out + "/" + viewer + ".png" });
    if (label) {
      assert.match(await id("ghar-author").innerText(), label);
      await id("ghar-call").click();
      assert.match(await page.getByRole("dialog").innerText(), label);
      await page.keyboard.press("Escape");
      await id("ghar-reply").click();
      await page
        .getByText(/For .*Up to|के लिए/)
        .first()
        .waitFor();
      assert.match(await page.innerText("body"), label);
    }
    console.log(viewer, "receives", sender);
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
