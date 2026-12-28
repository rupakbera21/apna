// Use a local demo build. Exercise only fictional households.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)(
  process.env.PW_CORE_PATH || "playwright-core",
);
const url = process.env.APNA_BASE_URL || "http://127.0.0.1:3000";
assert(["localhost", "127.0.0.1"].includes(new URL(url).hostname));
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
});
try {
  const errors = [];
  async function fresh() {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(7000);
    await p.route("**/api/**", (r) => r.fulfill({ json: { enabled: false } }));
    await p.goto(url);
    await p.locator("dialog.welcome[open]").waitFor();
    return p;
  }
  const p = await fresh();
  const tap = (name) => p.getByRole("button", { name, exact: true }).click();
  await tap("Skip intro");
  const voice=p.getByTestId("ghar-saathi");
  for (const width of [320,360,390,412]) {
    await p.setViewportSize({width, height:710});
    const rect=await voice.boundingBox();
    assert(rect && rect.y>=0 && rect.y+rect.height<355,"Pihu above fold at "+width);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  assert.match(await voice.innerText(), /Open my memories/);
  await tap("Family");
  await p.locator(".display-options").waitFor();
  for (const width of [320,360,390,412]) {
    await p.setViewportSize({width, height:710});
    const gap=await p.locator(".display-options").evaluate(el=>
      el.getBoundingClientRect().right-el.lastElementChild.getBoundingClientRect().right);
    assert(Math.abs(gap)<1,"Night mode edge aligned at "+width);
  }
  await p.setViewportSize({width:390,height:844});
  await tap("Calls");
  await p.locator("#call-idea").click();
  await p.locator(".idea-list button").nth(1).click();
  const prompt = await p.locator(".call-story h2").innerText();
  assert.match(prompt, /pickle/i);
  await p.getByTestId("call-preview").click();
  assert.equal(await p.locator(".call-next strong").innerText(), prompt);
  await p.keyboard.press("Escape");
  await tap("Yaadein");
  await p.locator(".memory-print button").nth(1).click();
  await p.locator('input[placeholder*="Dadi"]').first().fill("Summer trip");
  await p.locator("textarea").last().fill("Our first trip together");
  await p.locator("input[type=date]").fill("2019-07-12");
  await tap("Save to Yaadein");
  await p.locator("main[data-screen=yaadein-detail]").waitFor();
  await p.locator("main .apna-subpage-header button").first().click();
  const years = p.locator(".story-years h2");
  await years.first().waitFor();
  assert.deepEqual(await years.allTextContents(), ["2024", "2019"]);
  await p.locator(".album-tools select").selectOption("old");
  assert.deepEqual(await years.allTextContents(), ["2019", "2024"]);
  await p.locator(".story-filters button").filter({ hasText: "Voice" }).click();
  assert.equal(await p.locator(".story-print").count(), 1);
  await p.getByRole("searchbox").fill("unmatched");
  await p.locator(".apna-empty-card button").click();
  assert.equal(await p.locator(".story-print").count(), 2);
  await tap("Family");
  await p.locator(".family-album button").filter({ hasText: "Anjali" }).click();
  await p.locator(".apna-bottom-nav:visible button").nth(1).click();
  assert.equal(await p.getByText("Summer trip", { exact: true }).count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS album order, search, filters, access, selected call idea and preview",
  );
} finally {
  await browser.close();
}
