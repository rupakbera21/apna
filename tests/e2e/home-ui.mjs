// Run with a local APNA demo and Playwright. No paid services or real notes.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)(
  process.env.PW_CORE_PATH || "playwright-core",
);
const url = process.env.APNA_BASE_URL || "http://127.0.0.1:3000";
assert(["127.0.0.1", "localhost"].includes(new URL(url).hostname));
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/**", (r) => r.fulfill({ json: { enabled: false } }));
  const tap = (name) => page.getByRole("button", { name, exact: true }).click();
  const test = (id) => page.getByTestId(id);
  await page.goto(url);
  await tap("60-second demo with Pihu →");
  await tap("See the memory");
  await tap("Find a question");
  await tap("Show me the controls");
  for (let i = 0; i < 5; i++) {
    await page.locator(".pi-ring:visible").waitFor();
    await test("pi-next").click();
  }
  await test("ghar-ask-dadi").click();
  await page.locator('main[data-screen="calls"]').waitFor();
  await tap("Family");
  await tap("Night mode");
  await page.locator("html[data-night]").waitFor();
  await tap("Day mode");
  await tap("Replay introduction");
  await tap("Take me home");
  await tap("Create my demo family");
  await page.getByPlaceholder("e.g. Sen family").fill("Sample family");
  await page.getByPlaceholder("e.g. Tara").fill("Tara");
  const trims = new Set();
  for (const lang of [
    "hi",
    "ta",
    "te",
    "kn",
    "ml",
    "mr",
    "gu",
    "pa",
    "or",
    "en",
    "bn",
  ]) {
    await page.locator(".setup-grid select").selectOption(lang + "-IN");
    trims.add(
      await page.locator(".look-preview [data-trim]").getAttribute("data-trim"),
    );
  }
  assert.equal(trims.size, 11);
  await tap("Continue");
  await page.getByPlaceholder("e.g. Nani").fill("Nani");
  await tap("Continue");
  await tap("Indigo");
  await tap("Open family demo");
  await page
    .locator('[data-family-look="gu-IN"] .pi-guide [data-trim="mirror"]')
    .waitFor();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 820 });
    assert.equal(await page.locator(".apna-bottom-nav:visible").count(), 1);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS onboarding, spotlight, Calls, night mode, 11 outfits, manual choice, responsive navigation",
  );
} finally {
  await browser.close();
}
