import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)(
  process.env.PW_CORE_PATH || "playwright-core",
);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
const base = process.env.APNA_BASE_URL || "http://127.0.0.1:3445";
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(base)) throw Error("Local tests only");
try {
  const p = await browser.newPage({ viewport: { width: 360, height: 740 } });
  const errors = [],
    requests = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/api/**", (route) => {
    requests.push(route.request().url());
    return route.fulfill({ status: 503, json: {} });
  });
  await p.goto(base, { waitUntil: "networkidle", timeout: 60000 });
  await p.getByRole("button", {name:"Skip intro",exact:true}).click();
  const btn = (name) => p.getByRole("button", { name, exact: true });
  const body = p.getByTestId("weekly-body");
  const open = async () => {
    await p.getByTestId("weekly-brief").click();
    await body.waitFor();
    assert(await body.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  };
  const first = body.locator("article").first();
  await open();
  assert.match(await first.innerText(), /Dadi/);
  await body.locator("summary").click();
  const text = await body.locator("textarea").inputValue();
  assert(!/Dadi|Rohan|Papa|pickle|sharma|मसाला/i.test(text));
  await body.locator("input").fill("N99");
  await body.getByText(/Choose a reference/).waitFor();
  await body.locator("input").fill("N1");
  await body.getByRole("button", { name: /Review N1/ }).click();
  assert.equal(
    requests.filter((u) => /narrate|follow-up|family\//.test(u)).length,
    0,
  );
  await first.getByRole("button", { name: "Call preview" }).click();
  await p.getByRole("dialog", { name: "Call preview · Dadi", exact: true }).waitFor();
  await btn("Close sheet").click();
  await open();
  await first.getByText("Remind me").click();
  await btn("Confirm reminder").waitFor();
  assert.match(await p.getByRole("dialog").innerText(), /Dadi/);
  await btn("Confirm reminder").click();
  await btn("Ghar").click();
  await open();
  await first.getByText("View reminder").waitFor();
  await btn("Close sheet").click();
  console.log("Sharma handoff, preview and confirmed reminder passed");
  for (const [family, person] of [
    ["chatterjee", /মা|Ma/],
    ["iyer", /பாட்டி|Paati/],
  ]) {
    await p.getByTestId("ghar-family-switch").click();
    await p.locator('[data-family-option="' + family + '-sandbox"]').click();
    await p
      .locator('main[data-demo-family="' + family + '-sandbox"]')
      .waitFor();
    await open();
    const visible = await body.innerText();
    assert.match(visible, person);
    assert.doesNotMatch(visible, /Dadi|Rohan|Sharma/);
    await btn("Close sheet").click();
    console.log(family + " isolated");
  }
  await open();
  await first.getByRole("button").nth(1).click();
  await body.waitFor({ state: "detached" });
  await p
    .locator("main")
    .getByText(/Paati|பாட்டி/)
    .first()
    .waitFor();
  assert.deepEqual(errors, []);
  console.log("Reply composer passed");
} finally {
  await browser.close();
}
