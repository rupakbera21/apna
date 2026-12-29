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
  // Refresh before finishing onboarding must still play the full launch sequence.
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.locator(".welcome-curtain").waitFor();
  await p.locator(".apna-splash").waitFor();
  const start = Date.now();
  await p.locator(".apna-splash.exiting").waitFor();
  assert(Date.now() - start >= 1800, "Welcome cut the opening animation short");
  assert.equal(await p.locator("dialog.welcome[open]").count(), 0);
  await p.locator("dialog.welcome[open]").waitFor();
  assert.equal(await p.locator(".apna-splash, .welcome-curtain").count(), 0);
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
    await p.setViewportSize({ width: 320, height: 568 });
    const primary = await w.locator(".enter").boundingBox();
    assert(primary.y + primary.height <= 568, language + " CTA below fold");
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
  await p.locator(".display-options button").first().click();
  assert.equal(await w.getAttribute("lang"), "bn-IN");
  const q = await fresh();
  await q.locator(".places button").nth(1).click();
  await q.getByRole("button", { name: "Skip intro", exact: true }).click();
  await q.locator('[data-demo-family="chatterjee-sandbox"]').waitFor();
  await q.reload();
  await q.getByTestId("pihu").waitFor();
  assert.equal(await q.locator("dialog[open]").count(), 0);
  const d = await fresh();
  await d.locator(".welcome .enter").click();
  await d.locator('.story-audio[data-state="error"]').waitFor();
  for (const name of ["See the memory", "Find a question", "Open home"])
    await d.getByRole("button", { name, exact: true }).click();
  await d.getByTestId("pihu").waitFor();
  assert.equal(await d.locator(".pi-ring:visible").count(), 0);
  await d.getByRole("button", { name: "Calls", exact: true }).click();
  assert.match(await d.locator(".call-story h2").innerText(), /masala/i);
  const a = await fresh();
  // A silent PCM fixture tests media playback without a paid narration request.
  const wav = Buffer.alloc(44 + 48000);
  wav.write("RIFF");
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(wav.length - 44, 40);
  const requests = [];
  await a.route("**/api/narrate", (r) => {
    requests.push(r.request().postDataJSON());
    return r.fulfill({
      json: { audioBase64: wav.toString("base64"), mimeType: "audio/wav" },
    });
  });
  await a.locator(".welcome .enter").click();
  const playing = a.locator('.story-audio[data-state="playing"]');
  await playing.waitFor();
  assert.equal(requests[0].voiceFamily, "sharma");
  assert.equal(requests[0].actorId, "dadi");
  await playing.click();
  await a.locator('.story-audio[data-state="idle"]').click();
  await playing.waitFor();
  assert.equal(requests.length, 1);
  await a.locator(".places button").nth(1).click();
  await a.locator('.story-audio[data-state="idle"]').click();
  await playing.waitFor();
  assert.equal(requests[1].voiceFamily, "chatterjee");
  assert.notEqual(requests[0].text, requests[1].text);
  await a.locator(".welcome header button").click();
  await a.locator('[data-demo-family="chatterjee-sandbox"]').waitFor();
  await d.getByRole("button", { name: "Family", exact: true }).click();
  await d.getByText("Night mode", { exact: true }).click();
  await d.getByText("Replay introduction", { exact: true }).click();
  await d.locator(".other-entry").click();
  await d.locator(".entry-options button").last().click();
  const outline = d.locator(".apna-simple-btn.outline").first();
  await outline.waitFor();
  const contrast = await outline.evaluate((el) => {
    const style = getComputedStyle(el);
    function lum(color) {
      return color
        .match(/[0-9]+/g)
        .slice(0, 3)
        .reduce((sum, v, i) => {
          const k = Number(v) / 255;
          return (
            sum +
            [0.2126, 0.7152, 0.0722][i] *
              (k <= 0.04045 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4)
          );
        }, 0.05);
    }
    return lum(style.color) / lum(style.backgroundColor);
  });
  assert(contrast >= 4.5);
  console.log(
    "PASS narration retry, play, cancellation, cache, family switch, optional tour, contextual Calls, senior contrast",
    contrast,
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS 11 languages, 44 layouts, independent family theme, call preview, refresh, replay, skip, fresh session",
  );
} finally {
  await browser.close();
}
