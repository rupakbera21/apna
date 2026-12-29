import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)(
  process.env.PW_CORE_PATH || "playwright-core",
);
const url = process.env.APNA_BASE_URL || "http://127.0.0.1:46972";
assert(["127.0.0.1", "localhost"].includes(new URL(url).hostname));
const out = process.env.APNA_E2E_OUT || "../qaBird";
mkdirSync(out, { recursive: true });
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
});
try {
  const p = await b.newPage({ viewport: { width: 1140, height: 850 } });
  await p.route("**/api/**", (r) => r.fulfill({ json: { enabled: false } }));
  const id = (x) => p.getByTestId(x);
  await p.clock.install({ time: new Date("2026-12-28T06:02:00Z") });
  await p.goto(url);
  await p.getByRole("button", {name:"Skip intro",exact:true}).click();
  await id("pihu").click();
  await id("pi-float").click();
  await p.mouse.move(1, 2);
  await id("perch-bird").waitFor();
  assert.equal(await id("pihu").isVisible(),false);
  await p.clock.fastForward(46000);
  await p.waitForFunction(
    () =>
      document.querySelector('[data-testid="perch-bird"] svg').dataset.mood ===
      "knock",
    null,
    { timeout: 5000 },
  );
  assert.equal(await id("perch-guide").count(), 0);
  await p.screenshot({ path: out + "/knock.png" });
  await id("perch-bird").click();
  await id("perch-guide").waitFor();
  await p.waitForTimeout(600);
  await p.screenshot({ path: out + "/after.png" });
  await id("perch-bird").click();
  await p.mouse.move(0, 1);
  await p.clock.fastForward(5000);
  await p.clock.fastForward(48000);
  await p.waitForTimeout(1400);
  assert.equal(await id("perch-guide").count(), 0);
  const prefs = await p.evaluate(() =>
    JSON.parse(
      localStorage.getItem(
        Object.keys(localStorage).find((k) => k.endsWith(":perch")),
      ),
    ),
  );
  assert.equal(prefs.count, 1);
  console.log(
    "PASS knock wins over flight, stays folded until click, no repeat",
  );
} finally {
  await b.close();
}
