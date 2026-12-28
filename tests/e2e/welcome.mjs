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
  const w = p.locator("dialog.welcome"),
    select = w.locator("select");
  assert.match(
    await w.locator(".intro-purpose").innerText(),
    /APNA gives you a reason to call/,
  );
  assert.match(await w.locator(".enter").innerText(), /60-second demo/);
  const options = await select
    .locator("option")
    .evaluateAll((all) => all.map((o) => o.value));
  assert.equal(options.length, 11);
  const headlines = new Set();
  for (const language of options) {
    await select.selectOption(language);
    assert.equal(await w.getAttribute("lang"), language);
    headlines.add(await w.locator("h1").innerText());
    for (const width of [320, 390, 768, 1440]) {
      await p.setViewportSize({ width, height: 800 });
      assert(await w.evaluate((el) => el.scrollWidth <= el.clientWidth));
    }
  }
  assert.equal(headlines.size, 11);
  await select.selectOption("bn-IN");
  await w.locator(".places button").nth(2).click();
  assert.equal(
    await w.locator("[data-trim]").getAttribute("data-trim"),
    "temple",
  );
  await w.locator(".other-entry").click();
  await w.locator(".entry-options .enter").click();
  await p.locator("html[lang=bn-IN] [data-demo-family=iyer-sandbox]").waitFor();
  await p.getByTestId("ghar-call").click();
  assert.match(await p.getByRole("dialog").innerText(), /কল করা হবে না/);
  await p.reload();
  await p.getByTestId("pihu").waitFor();
  assert.equal(await p.locator("dialog[open]").count(), 0);
  await p.locator(".apna-bottom-nav:visible button").last().click();
  await p.getByText("Replay introduction", { exact: true }).click();
  assert.equal(await w.getAttribute("lang"), "bn-IN");
  const q = await fresh();
  await q.getByRole("button", { name: "Enter APNA", exact: true }).click();
  await q.reload();
  await q.getByTestId("pihu").waitFor();
  assert.equal(await q.locator("dialog[open]").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS 11 languages, 44 layouts, independent family theme, call preview, refresh, replay, skip, fresh session",
  );
} finally {
  await browser.close();
}
