import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)(
  process.env.PW_CORE_PATH || "playwright-core",
);
const url = process.env.APNA_BASE_URL || "http://127.0.0.1:46966";
assert(["127.0.0.1", "localhost"].includes(new URL(url).hostname));
const out = process.env.APNA_E2E_OUT || "../qaWidget";
mkdirSync(out, { recursive: true });
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
});
const page = await b.newPage({ viewport: { width: 1280, height: 850 } });
const id = (k) => page.getByTestId(k);
const errors = [];
page.setDefaultTimeout(10000);
page.on("pageerror", (e) => errors.push(e.message));
await page.route("**/api/**", (r) => {
  if (
    r.request().method() !== "GET" ||
    r.request().url().includes("/api/family")
  )
    errors.push(r.request().url());
  return r.fulfill({ json: { enabled: false } });
});
try {
  await page.goto(url, { timeout: 60000 });
  await page.getByRole("button", {name:"Skip intro",exact:true}).click();
  await id("pihu").click();
  assert(await page.locator("#pi-learn-info").isVisible());
  assert.equal(await id("perch-learn").getAttribute("aria-describedby"), "pi-learn-info");
  await id("perch-learn").check();
  await id("pi-float").click();
  const bird = id("perch-bird");
  await bird.waitFor();
  const rect = await bird.boundingBox();
  await page.mouse.move(rect.x + 44, rect.y + 44);
  await page.mouse.down();
  await page.mouse.move(135, 340, { steps: 6 });
  await page.mouse.up();
  await id("perch-guide").filter({ hasText: "Catch me" }).waitFor();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(450);
  await page.screenshot({ path: out + "/catch.png" });
  assert((await bird.boundingBox()).x < 200);
  await id("perch-quiet").click();
  await id("perch-guide")
    .filter({ hasText: /resting/i })
    .waitFor();
  await id("perch-quiet").click();
  await id("perch-call").click();
  assert.match(await page.getByRole("dialog").innerText(), /Dadi/);
  await page.keyboard.press("Escape");
  console.log("PASS drag, catch, quiet, wake, Dadi preview");
  await id("pihu").click();
  const popup = page.waitForEvent("popup");
  await id("pi-roam").click();
  const pc = await popup;
  await pc.getByTestId("perch-bird").waitFor();
  assert.equal(await pc.getByTestId("perch-guide").count(), 0);
  await pc.getByTestId("perch-bird").click();
  await pc.setViewportSize({ width: 364, height: 268 });
  await pc.getByTestId("perch-busy").waitFor();
  await pc.waitForTimeout(400);
  await pc.screenshot({ path: out + "/desktop.png" });
  assert(
    await pc.evaluate(() => {
      const el = document.querySelector(".pc");
      return (
        getComputedStyle(el).display === "grid" &&
        el.scrollWidth <= innerWidth &&
        el.scrollHeight <= innerHeight + 1
      );
    }),
  );
  await pc.getByTestId("perch-busy").click();
  assert.match(await page.locator("textarea").inputValue(), /tied up/);
  assert.match(await page.innerText("body"), /For Dadi/);
  const stored = await page.evaluate(() =>
    JSON.parse(
      localStorage.getItem(
        Object.keys(localStorage).find((k) => k.endsWith(":perch")),
      ),
    ),
  );
  assert(stored.scores[1] > 0);
  assert(!JSON.stringify(stored).match(/Dadi|tied up/));
  console.log("PASS desktop → draft, no send, no message retained");
  await page.reload({ timeout: 60000 });
  await id("pihu").click();
  assert(await id("perch-learn").isChecked());
  await id("perch-learn").uncheck();
  await id("pi-pin").click();
  await page.waitForFunction(() =>
    window.documentPictureInPicture?.window?.document.querySelector(
      "[data-testid=perch-bird]",
    ),
  );
  assert(
    await page.evaluate(
      () =>
        !window.documentPictureInPicture.window.document.querySelector(
          "[data-testid=perch-guide]",
        ),
    ),
  );
  await page.evaluate(() =>
    window.documentPictureInPicture.window.document
      .querySelector("[data-testid=perch-bird]")
      .click(),
  );
  await page.waitForFunction(() =>
    window.documentPictureInPicture.window.document.querySelector(
      "[data-testid=perch-guide]",
    ),
  );
  await page.evaluate(() =>
    window.documentPictureInPicture.window.document
      .querySelector("[data-testid=perch-guide]")
      .click(),
  );
  await id("pi-ask").waitFor();
  await page.keyboard.press("Escape");
  console.log("PASS memory restored, opt-out, PiP guide");
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await id("ghar-family-switch").click();
  await page.locator('[data-family-option="iyer-sandbox"]').click();
  await id("pihu").click();
  assert(!(await id("perch-learn").isChecked()));
  await id("pi-float").click();
  await bird.click();
  await id("perch-busy").waitFor();
  await page.waitForFunction(() => {
    const r = document.querySelector(".pc")?.getBoundingClientRect();
    return r && r.right <= innerWidth && r.bottom <= innerHeight;
  });
  await page.evaluate(() => document.fonts.ready);
  const box = await id("perch").boundingBox();
  assert(box.x >= 0 && box.x + box.width <= 360 && box.y + box.height <= 740);
  await page.screenshot({ path: out + "/tamil.png" });
  await id("perch-busy").click();
  assert.match(await page.innerText("body"), /Paati|பாட்டி/);
  assert.deepEqual(errors, []);
  console.log("PASS Tamil phone, profile isolation, no private or paid calls");
} finally {
  await b.close();
}
