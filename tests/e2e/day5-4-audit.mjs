import { createRequire } from "node:module";
import assert from "node:assert/strict";

const { chromium } = createRequire(import.meta.url)(process.env.PW_CORE_PATH || "playwright-core");
const base = process.env.APNA_BASE_URL;
assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const errors = [];
async function open() {
  const p = await browser.newPage({ viewport: { width: 360, height: 740 }, reducedMotion: "reduce" });
  p.setDefaultTimeout(15000);
  p.on("pageerror", e => errors.push(e.message));
  await p.route("**/api/**", r => r.fulfill({ json: { enabled: false } }));
  await p.goto(base + "/api/health");
  await p.goto(base);
  await p.getByRole("button", { name: "Skip intro", exact: true }).click();
  return p;
}

async function contrast(locator) {
  await locator.first().waitFor();
  const ratios = await locator.evaluateAll(nodes => {
    function luminance(rgb) {
      const [r,g,b] = rgb.match(/\d+/g).slice(0,3).map(n => {
        const v = Number(n) / 255;
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126*r + 0.7152*g + 0.0722*b;
    }
    return nodes.filter(el => el.getClientRects().length).map(el => {
      let bg = el;
      while (bg && getComputedStyle(bg).backgroundColor === "rgba(0, 0, 0, 0)") bg = bg.parentElement;
      const a = luminance(getComputedStyle(el).color);
      const b = luminance(bg ? getComputedStyle(bg).backgroundColor : "rgb(255,255,255)");
      return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
    });
  });
  assert(ratios.length && ratios.every(v => v >= 4.5), String(locator) + " " + ratios);
  console.log("contrast", Math.min(...ratios).toFixed(2));
}

try {
  const page = await open();
  await contrast(page.locator(".apna-person-time"));
  await page.getByTestId("ghar-reply").click();
  await page.getByTestId("type-note").click();
  await page.locator("textarea").pressSequentially("Unsent tea draft");
  async function cancelBack() {
    const dialog = page.waitForEvent("dialog");
    // Cancelled history traversals do not emit a load event.
    await page.evaluate(() => { setTimeout(() => history.back(), 0); });
    const prompt = await dialog;
    assert.equal(prompt.type(), "beforeunload");
    await prompt.dismiss();
    assert.equal(page.url(), base + "/");
  }
  await cancelBack();
  assert.equal(await page.locator("textarea").inputValue(), "Unsent tea draft");
  await page.getByTestId("review-note").click();
  await page.getByRole("button", { name: "Back to recorder" }).waitFor();
  await cancelBack();
  await page.getByRole("button", { name: "Back to recorder" }).waitFor();
  page.once("dialog", d => d.accept());
  await page.goBack();
  assert.equal(page.url(), base + "/api/health");
  await page.close();
  console.log("Back, cancel and leave in Record and Review passed");

  for (const [family, elder, script] of [
    ["sharma","dadi",/\p{Script=Devanagari}/u],
    ["chatterjee","ma",/\p{Script=Bengali}/u],
    ["iyer","paati",/\p{Script=Tamil}/u],
  ]) {
    const p = await open();
    if (family !== "sharma") {
      await p.getByTestId("ghar-family-switch").click();
      await p.locator('[data-family-option="' + family + '-sandbox"]').click();
    }
    await p.locator(".apna-bottom-nav:visible button").last().click();
    await contrast(p.locator(".apna-bottom-nav:visible .apna-nav-item:not(.active) span"));
    if (family !== "sharma") {
      await p.getByRole("button", { name: /ডেমো রিসেট করুন|மீட்டமை/ }).last().click();
      const sheet = p.getByRole("dialog");
      assert.match(await sheet.innerText(), script);
      assert.doesNotMatch(await sheet.innerText(), /Reset sample|Cancel|Clear this demo/);
      await sheet.locator("button").last().click();
      await sheet.waitFor({ state: "hidden" });
      assert.equal(await p.locator("main").getAttribute("data-demo-family"),family+"-sandbox");
    }
    await p.locator(".family-album [data-portrait=" + elder + "]").click();
    await p.getByTestId("elder-letter").waitFor();
    await p.locator("[data-tour=reply]").click();
    for (const selector of ["h2.apna-heading", ".apna-sample-quote", "[data-testid=type-note]"]) {
      assert.match(await p.locator(selector).innerText(), script);
    }
    await p.getByTestId("type-note").click();
    assert.match(await p.getByTestId("review-note").innerText(), script);
    await p.close();
    console.log(elder, "recording and reply passed");
  }
  const night = await open();
  await night.getByRole("button", {name:"Family",exact:true}).click();
  await night.getByRole("button", {name:"Night mode"}).click();
  await night.locator(".family-album [data-portrait=dadi]").click();
  await contrast(night.getByTestId("weekly-brief").locator("strong"));
  await night.getByTestId("weekly-brief").click();
  await contrast(night.getByTestId("weekly-body").locator("article button"));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
