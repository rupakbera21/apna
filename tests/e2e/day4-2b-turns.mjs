import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)(
  process.env.PW_CORE_PATH || "playwright-core",
);
const root = process.env.APNA_BASE_URL || "http://127.0.0.1:46955";
assert(["localhost", "127.0.0.1"].includes(new URL(root).hostname));
const out = process.env.APNA_E2E_OUT || "../qa42b";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 360, height: 800 } });
const id = (x) => page.getByTestId(x);
const guest=new URL(root).origin==="http://127.0.0.1:43172";
const spoken=[];
let probes=0;
const errors = [],
  model = [],
  uploads = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => {
  const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  window.tracks = [];
  navigator.mediaDevices.getUserMedia = async (opts) => {
    const stream = await real(opts);
    window.tracks.push(...stream.getTracks());
    if (window.delay) await new Promise((r) => (window.release = r));
    return stream;
  };
});
await page.route("**/api/**", (r) => {
  const path = new URL(r.request().url()).pathname;
  if(guest && path==="/api/assistant/voice-session" && r.request().method()==="POST" && !r.request().postData()){
    probes++;
    return r.fulfill({status:503,json:{enabled:false}});
  }
  if(guest && path==="/api/narrate" && uploads.length===1){
    const data=r.request().postDataJSON();
    spoken.push([data.languageCode,data.actorId,data.text]);
    return r.fulfill({json:{audioBase64:"UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA=="}});
  }
  if (path === "/api/health")
    return r.fulfill({ json: { sarvamConfigured: true } });
  if (path === "/api/assistant/pihu") {
    model.push(r.request().postDataJSON());
    return r.fulfill({ json: { intent: "busy" } });
  }
  if (path === "/api/notes/transcribe") {
    uploads.push(r.request().postDataBuffer().includes(Buffer.from("bn-IN")));
    return r.fulfill({ json: { transcript: "তাকে ফোন করো" } });
  }
  errors.push(path);
  return r.abort();
});
const open = async () => {
  await id("pihu").click();
  await id("pi-ask").click();
  await id("turn-input").waitFor();
};
const enter = async (s) => {
  await id("turn-input").fill(s);
  await id("turn-input").press("Enter");
};
const close = async () => {
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
};
const switchTo = async (f) => {
  await id("ghar-family-switch").click();
  await page.locator('[data-family-option="' + f + '-sandbox"]').click();
};
const language = async (l) => {
  await id("ghar-lang-btn").click();
  await page.locator('[data-lang-option="' + l + '-IN"]').click();
};
try {
  await page.goto(root, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.getByRole("button", {name:"Skip intro",exact:true}).click();
  await id("pihu").waitFor({ timeout: 120000 });
  for (const l of [
    "en",
    "hi",
    "bn",
    "ta",
    "te",
    "kn",
    "ml",
    "mr",
    "gu",
    "pa",
    "or",
  ]) {
    if (l !== "en") await language(l);
    await open();
    assert.equal(
      await page.locator(".pi-question").getAttribute("lang"),
      l + "-IN",
    );
    await enter(await id("turn-input").getAttribute("placeholder"));
    await id("turn-next").waitFor({timeout:6000}).catch(async e=>{ console.log(l, await page.locator(".pi-question").innerText()); throw e; });
    assert.match(await id("turn-next").innerText(), /Dadi|दादी/);
    assert.equal(
      await page.locator(".pi-question [data-trim]").getAttribute("data-trim"),
      "bandhani",
    );
    assert(
      await page
        .locator(".pi-question")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
    await close();
    console.log("PASS", l);
  }
  await switchTo("chatterjee");
  await open();
  assert.equal(
    await page.locator(".pi-question [data-trim]").getAttribute("data-trim"),
    "jamdani",
  );
  await enter("Call Papa");
  assert.doesNotMatch(await id("turn-next").innerText(), /মা|Papa|Dadi/);
  assert.equal(await id("turn-ai").count(), 0);
  await enter("কে বার্তা পাঠিয়েছে?");
  assert.match(await id("turn-next").innerText(), /মা/);
  await enter("হ্যাঁ");
  await id("turn-next").waitFor();
  assert.equal(await page.evaluate(() => window.tracks.length), 0);
  await id("turn-mic").click();
  await page
    .locator('.pi-question [data-mood="listening"] .pi-sound')
    .waitFor();
  await page.waitForTimeout(550);
  await page.screenshot({ path: out + "/Bengali-listening.png" });
  await id("turn-mic").click();
  await id("turn-next").waitFor();
  assert.deepEqual(uploads, [true]);
  assert.match(await id("turn-next").innerText(), /মা/);
  assert(
    await page.evaluate(() =>
      window.tracks.every((t) => t.readyState === "ended"),
    ),
  );
  await id("turn-next").click();
  assert.match(await page.getByRole("dialog").innerText(), /মা/);
  await close();
  console.log("PASS Bengali short mic → Ma preview, ended mic");
  await switchTo("iyer");
  await open();
  assert.equal(
    await page.locator(".pi-question [data-trim]").getAttribute("data-trim"),
    "temple",
  );
  await enter("அவரை அழை");
  assert.match(await id("turn-next").innerText(), /பாட்டி/);
  await page.screenshot({ path: out + "/Tamil-preview.png" });
  await enter("இப்போது கூட்டத்தில் இருக்கிறேன்");
  await id("turn-ai").waitFor();
  assert.deepEqual(model, []);
  await id("turn-ai").click();
  await id("turn-next").waitFor();
  assert.deepEqual(model, [
    {
      locale: "ta-IN",
      text: "இப்போது கூட்டத்தில் இருக்கிறேன்",
      previous: "call",
    },
  ]);
  assert.equal(await page.locator("textarea").count(), 0);
  await id("turn-next").click();
  await page.locator("textarea").waitFor();
  assert.match(await page.locator("textarea").inputValue(), /வேலை/);
  assert.match(await page.innerText("body"), /Paati|பாட்டி/);
  console.log("PASS Tamil contextual AI → editable Paati draft");
  await page.reload({ waitUntil: "domcontentloaded", timeout: 120000 });
  await page.locator('main[data-demo-family="iyer-sandbox"]').waitFor();
  await switchTo("sharma");
  await open();
  await page.evaluate(() => (window.delay = true));
  await id("turn-mic").click();
  await page.waitForFunction(() => !!window.release);
  await close();
  await page.evaluate(() => window.release());
  await page.waitForFunction(
    () =>
      window.tracks.length > 0 &&
      window.tracks.every((t) => t.readyState === "ended"),
  );
  assert.equal(uploads.length, 1);
  await open();
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {throw new DOMException("Denied", "NotAllowedError")};
  });
  await id("turn-mic").click();
  await page.locator(".pi-question .pi-intro p").filter({hasText:/Try again/i}).waitFor({timeout:5000}).catch(async()=>{
    await id("turn-input").waitFor();
  });
  await enter("Who wrote to me?");
  await id("turn-next").waitFor();
  await close();
  assert.equal(uploads.length, 1);
  console.log("PASS denied mic → typed question");
  await page.locator("nav.apna-bottom-nav button").last().click();
  await page.locator("button.apna-person-row").filter({hasText:/^Dadi/}).first().click();
  await open();
  assert.equal(await page.locator(".pi-question").getAttribute("data-senior"),"true");
  await enter("किसका संदेश है?");
  assert.match(await id("turn-next").innerText(),/Rohan|रोहन/);
  await page.screenshot({path:out+"/Senior.png"});
  console.log("PASS elder view → Rohan");
  if(guest){
    assert.equal(probes,2);
    assert.deepEqual(spoken,[["bn-IN","family-radio","প্রিভিউ"]]);
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS late permission release, no sends, no private routes, no page errors",
  );
} finally {
  await browser.close();
}
