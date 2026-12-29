import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)(
  process.env.PW_CORE_PATH || "playwright-core",
);
const out = process.env.APNA_E2E_OUT || "../shots33";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/**", (r) => {
    if (new URL(r.request().url()).pathname === "/api/health")
      return r.fulfill({ json: { sarvamConfigured: false } });
    errors.push(r.request().url());
    return r.abort();
  });
  await page.addInitScript(() => {
    const AudioClass = window.Audio;
    window.Audio = class extends AudioClass {
      constructor(src) {
        super(src);
        if (src?.endsWith("apna-chime.mp3")) {
          this.addEventListener("playing", () => (window.chimePlayed = true));
        }
      }
    };
  });
  // Returning visitors see the opening tune instead of the introduction.
  await page.addInitScript(() => localStorage.setItem("apna.welcome.v1","1"));
  await page.goto(process.env.APNA_BASE_URL || "http://127.0.0.1:45839", {
    timeout: 180000,
  });
  const pick = page.getByTestId("ghar-family-switch");
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(2900);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.screenshot({
      style: "nextjs-portal{display:none!important}",
      path: out + "/" + name + ".png",
    });
    console.log(name);
  };
  const btn = (name) => page.getByRole("button", { name, exact: true });
  await btn("Play opening tune").click();
  await page.waitForFunction(() => window.chimePlayed === true);
  await page.locator(".apna-splash").waitFor({ state: "hidden" });
  for (const [family, portrait] of [
    ["sharma", "dadi"],
    ["chatterjee", "ma"],
    ["iyer", "paati"],
  ]) {
    if (family !== "sharma") {
      await pick.click();
      await page
        .locator('[data-family-option="' + family + '-sandbox"]')
        .click();
    }
    const avatar = page.locator(
      '.home-window [data-portrait="' + portrait + '"]',
    );
    await avatar.waitFor();
    assert.equal(
      await avatar
        .locator(".kin-eye")
        .first()
        .evaluate((el) => getComputedStyle(el).animationName),
      "blink33",
    );
    await shot(family);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await page
      .locator(".home-window .kin-eye")
      .first()
      .evaluate((el) => getComputedStyle(el).animationName),
    "none",
  );
  await page.setViewportSize({ width: 360, height: 740 });
  await pick.click();
  await page.locator('[data-family-option="sharma-sandbox"]').click();
  await page.locator('main[data-demo-family="sharma-sandbox"]').waitFor();
  await pick.click();
  await page.locator(".create-home").click();
  await page.getByRole("textbox",{name:"Family name"}).fill("Sen family");
  await page.getByLabel("Your name").fill("Tara");
  await page.getByLabel("Your language").selectOption("bn-IN");
  await btn("Portrait 5").click();
  await shot("profile");
  await btn("Continue").click();
  await page.getByLabel("Their name").fill("Tara");
  assert(await btn("Continue").isDisabled());
  await page.getByLabel("Their name").fill("Nani");
  await btn("Portrait 6").click();
  await btn("Continue").click();
  assert.equal(await btn("Monsoon").getAttribute("aria-pressed"), "true");
  await btn("Indigo").click();
  await shot("theme");
  await btn("Open family demo").click();
  await page.locator('main[data-demo-family^="local-"]').waitFor();
  assert.match(await pick.innerText(), /Sen family/i);
  await shot("custom");
  await page.reload();
  await page.locator(".apna-splash").waitFor({ state: "hidden" });
  await pick.click();
  assert.equal(await page.locator("[data-family-option]").count(), 3);
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await browser.close();
}
