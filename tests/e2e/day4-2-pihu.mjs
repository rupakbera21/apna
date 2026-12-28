import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)(
  process.env.PW_CORE_PATH || "playwright-core",
);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
});
const out = process.env.APNA_E2E_OUT || "../pihu-shots";
mkdirSync(out, { recursive: true });
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
});
page.setDefaultTimeout(30000);
const id = (s) => page.getByTestId(s);
const errors = [];
const speech = [];
function makeSilentWavBase64(seconds = 8, sampleRate = 8000) {
  const numSamples = seconds * sampleRate;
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
  return buf.toString("base64");
}
const shots = async (name) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(650);
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  );
  await page.screenshot({ path: out + "/" + name + ".png" });
  console.log(name);
};
page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => {
  window.mics = 0;
  if (navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async () => {
      window.mics++;
      throw Error("Unexpected mic");
    };
});
await page.route("**/api/**", (r) => {
  const path = new URL(r.request().url()).pathname;
  if (path === "/api/narrate") {
    speech.push(r.request().postDataJSON());
    return r.fulfill({
      json: { mimeType: "audio/wav", audioBase64: makeSilentWavBase64(4) },
    });
  }
  if (path === "/api/health")
    return r.fulfill({ json: { sarvamConfigured: true } });
  if (path === "/api/assistant/voice-session")
    return r.fulfill({ status: 503, json: { enabled: false } });
  if (r.request().method() !== "GET" || path.includes("/api/family"))
    errors.push(path);
  return r.fulfill({ status: 404, json: {} });
});
try {
  await page.goto(process.env.APNA_BASE_URL || "http://127.0.0.1:46952", {
    timeout: 160000,
    waitUntil: "domcontentloaded",
  });
  await page.getByRole("button", {name:"Skip intro",exact:true}).click();
  await id("pihu").waitFor();
  await shots("Sharma");
  const dialog = page.getByRole("dialog");
  await id("pihu").click();
  await shots("Guide");
  assert.equal(speech.length, 0);
  await id("pi-say").click();
  await dialog.locator('[data-mood="responding"]').waitFor();
  assert.equal(speech.length, 1);
  assert.equal(speech[0].languageCode, "en-IN");
  assert.doesNotMatch(speech[0].text, /Rohan|Dadi|spices/);
  console.log("PASS speaker tap plays only fixed UI copy");

  await id("pi-call").click();
  assert.match(await dialog.innerText(), /Call preview · Dadi/);
  await page.keyboard.press("Escape");
  const pos = await id("pihu").boundingBox();
  await page.mouse.move(pos.x + 27, pos.y + 24);
  await page.mouse.down();
  await page.mouse.move(pos.x + 91, pos.y + 15, { steps: 4 });
  await page.mouse.up();
  await id("pi-busy").waitFor();
  assert.match(await dialog.innerText(), /Catch me/);
  await shots("Catch");
  await id("pi-quiet").click();
  await id("pihu").click();
  const supported = await id("pi-pin").count();
  if (supported) {
    await id("pi-pin").click();
    await page.waitForFunction(
      () =>
        window.documentPictureInPicture?.window?.document.querySelector(
          ".pi-widget",
        ),
      null,
      { timeout: 9000 },
    );
    console.log("PASS desktop picture-in-picture mounted");
  } else await page.keyboard.press("Escape");

  await page.getByTestId("ghar-family-switch").click();
  await page.locator('[data-family-option="chatterjee-sandbox"]').click();
  await page.waitForTimeout(2500);
  await shots("Chatterjee");
  if (supported) {
    assert(await page.evaluate(() => !window.documentPictureInPicture.window));
    console.log("PASS widget closed across households");
  }
  const outfit = () =>
    id("pihu").locator("svg.pihu").getAttribute("data-outfit");
  assert.match(await outfit(), /chatterjee/);
  await id("ghar-lang-btn").click();
  await page.locator('[data-lang-option="hi-IN"]').click();
  await id("pihu").click();
  assert.match(await dialog.innerText(), /संदेश/);
  assert.match(await outfit(), /chatterjee/);
  await id("pi-call").click();
  assert.match(await dialog.innerText(), /Ma|মা/);
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 360, height: 800 });
  await id("ghar-family-switch").click();
  await page.locator('[data-family-option="iyer-sandbox"]').click();
  await page.waitForTimeout(2500);
  await shots("Iyer");
  assert.match(await outfit(), /iyer/);
  await id("pihu").click();
  await id("pi-voice").click();
  await page.getByText(/Live conversation is unavailable/i).waitFor();
  await dialog.locator("svg.pihu").waitFor();
  await page.keyboard.press("Escape");
  await id("ghar-family-switch").click();
  await page.locator('[data-family-option="sharma-sandbox"]').click();
  await id("pihu").click();
  await id("pi-busy").click();
  await page.locator("textarea").waitFor();
  assert.match(
    await page.locator("textarea").inputValue(),
    /call you a little later/,
  );
  assert.match(await page.innerText("body"), /Dadi/);
  assert.equal(await page.evaluate(() => window.mics), 0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS no automatic send, paid calls or mic activation; review before sending",
  );
} finally {
  await browser.close();
}
