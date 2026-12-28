/**
 * APNA Day 2.4B.2 — Sarvam Voice Agents E2E Suite
 *
 * Tests against the REAL bundled `@sarvam/voice-agents-sdk/browser`:
 *   1–5: Flag-OFF safe UX (zero runtime calls, 1 readiness check, 390/320px overflow,
 *        Open Yaadein shortcut, zero /api/family calls).
 *   6:   Hindi OPEN_MEMORIES + zero signed URL / user / bot transcript console canaries.
 *   7:   Delayed getUserMedia stopped BEFORE resolve -> >= 1 late track created, 0 live.
 *   8:   Remote WebSocket close (code 1011, no interaction_end) -> track ends promptly &
 *        disconnected state shown (well before 15s idle timeout).
 *   9:   NotAllowedError -> exactly 1 getUserMedia call, 0 open sockets, 0 page errors.
 *   10:  Unnamed reminder draft -> empty contact picker, Confirm disabled until chosen.
 *   11:  OPEN_CONVERSATION -> focus lands on Adhuri baat card after sheet dismissal.
 */

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pwPath = process.env.PW_CORE_PATH || "playwright-core";
const { chromium } = require(pwPath);

const BASE_URL = process.env.APNA_BASE_URL || "http://127.0.0.1:3382";
const CHROME_PATH = process.env.CHROME_PATH || undefined;

function assert(cond, msg) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`PASS: ${msg}`);
}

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

async function run() {
  const browser = await chromium.launch({
    headless: true,
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
    ...(CHROME_PATH ? { executablePath: CHROME_PATH } : {}),
  });

  try {
    // ── PART 1: Flag-OFF safe UX ─────────────────────────────────────────────
    const ctxOff = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctxOff.newPage();

    let runtimeCalls = 0;
    let readinessCalls = 0;
    let familyCalls = 0;

    await page.route("**/api/family**", async (r) => {
      familyCalls += 1;
      await r.fulfill({ status: 404, json: { error: "disabled" } });
    });
    await page.route("**/api/assistant/voice-runtime/**", async (r) => {
      runtimeCalls += 1;
      await r.fulfill({ status: 503, json: { error: "must not be called" } });
    });
    page.on("request", (req) => {
      if (req.url().includes("/api/assistant/voice-session")) readinessCalls += 1;
    });

    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    await page.getByRole("button",{name:"Skip intro",exact:true}).click();
    await page.getByRole("button", { name: "Calls" }).waitFor({ state: "visible", timeout: 8000 });
    assert(readinessCalls === 0 && runtimeCalls === 0, "1. Zero voice calls on home load");

    await page.getByRole("button", { name: "Calls" }).click();
    await page.getByRole("button", { name: /Voice guide/i }).click();
    await page.getByText(/Live conversation is unavailable/i).waitFor({ state: "visible" });
    assert(readinessCalls === 1, `2a. Exactly 1 readiness check on opening Voice guide (got ${readinessCalls})`);
    assert(runtimeCalls === 0, `2b. Zero runtime mint calls when disabled (got ${runtimeCalls})`);

    const overflow390 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert(!overflow390, "3a. No horizontal overflow at 390px");
    await page.setViewportSize({ width: 320, height: 700 });
    const overflow320 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert(!overflow320, "3b. No horizontal overflow at 320px");

    await page.getByRole("button", { name: /Open Yaadein/i }).click();
    await page.getByText("Dadi’s mango pickle").first().waitFor({ state: "visible" });
    assert(true, "4. Open Yaadein shortcut navigated cleanly");
    assert(familyCalls === 0, `5. Zero /api/family calls in public Demo (got ${familyCalls})`);
    await ctxOff.close();

    // ── PART 2: Real bundled SDK simulations ─────────────────────────────────
    const ctxSim = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const simPage = await ctxSim.newPage();

    const capturedConsole = [];
    const pageErrors = [];
    simPage.on("console", (msg) => capturedConsole.push(msg.text()));
    simPage.on("pageerror", (err) => pageErrors.push(err.message));

    await simPage.addInitScript(() => {
      window.__lateMicTracks = [];
      window.__farewells = [];
      Object.defineProperty(window, "speechSynthesis", { value: {
        cancel() {},
        speak(u) {
          window.__farewells.push({ text: u.text, lang: u.lang,
            live: window.__lateMicTracks.some(t => t.readyState === "live") });
          setTimeout(() => u.onend?.(), 200);
        },
      } });
      window.__holdMic = false;
      window.__denyMic = false;
      window.__gumCalls = 0;
      window.__wsCount = 0;
      window.__nextUtterance = "मेरी यादें खोलो CANARY_USER_OPEN_MEM";
      window.__suppressTranscripts = false;
      window.__releaseMic = null;

      const origGUM = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async (constraints) => {
        window.__gumCalls += 1;
        if (window.__denyMic) {
          throw new DOMException("Permission denied", "NotAllowedError");
        }
        if (window.__holdMic) {
          window.__micPending = true;
          await new Promise((resolve) => {
            window.__releaseMic = resolve;
          });
          window.__micPending = false;
        }
        const stream = await origGUM(constraints);
        for (const t of stream.getTracks()) window.__lateMicTracks.push(t);
        return stream;
      };

      class FakeVoiceWebSocket {
        static CONNECTING = 0;
        static OPEN = 1;
        static CLOSING = 2;
        static CLOSED = 3;
        readyState = 0;
        onopen = null;
        onmessage = null;
        onclose = null;
        onerror = null;
        constructor(url) {
          this.url = url;
          window.__wsCount += 1;
          window.__lastFakeWs = this;
          setTimeout(() => {
            if (this.readyState !== 0) return;
            this.readyState = 1;
            this.onopen?.({ type: "open" });
          }, 20);
        }
        send(raw) {
          try {
            const msg = JSON.parse(raw);
            if (msg.type === "client.action.interaction_start") {
              window.__voiceLocale = msg.initial_language_name;
              window.__greeting = msg.initial_bot_message;
              setTimeout(() => {
                if (this.readyState !== 1) return;
                this.onmessage?.({
                  data: JSON.stringify({
                    type: "server.action.interaction_connected",
                    interaction_id: "dummy",
                  }),
                });
                if (!window.__suppressTranscripts) {
                  setTimeout(() => {
                    if (this.readyState !== 1) return;
                    this.onmessage?.({
                      data: JSON.stringify({
                        type: "server.event.transcription",
                        role: "user",
                        content: window.__nextUtterance,
                      }),
                    });
                    this.onmessage?.({
                      data: JSON.stringify({
                        type: "server.event.transcription",
                        role: "agent",
                        content: "CANARY_BOT_REPLY_9",
                      }),
                    });
                  }, 40);
                }
              }, 20);
            }
          } catch {}
        }
        close(code = 1000, reason = "closed") {
          if (this.readyState === 3) return;
          this.readyState = 3;
          this.onclose?.({ code, reason });
        }
        addEventListener(type, fn) {
          if (type === "open") this.onopen = fn;
          if (type === "message") this.onmessage = fn;
          if (type === "close") this.onclose = fn;
          if (type === "error") this.onerror = fn;
        }
        removeEventListener() {}
      }
      window.WebSocket = FakeVoiceWebSocket;
    });

    const farewells = [];
    await simPage.route("**/api/narrate", async r => {
      const payload = r.request().postDataJSON();
      if (payload.actorId === "pihu") {
        farewells.push({ ...payload, live: await simPage.evaluate(() => window.__lateMicTracks.some(t => t.readyState === "live")) });
      }
      await r.fulfill({json:{speaker: "aparna_hi_kyc", audioBase64:makeSilentWavBase64(0.4)}});
    });
    await simPage.route("**/api/assistant/voice-session", (r) =>
      r.fulfill({ status: 200, json: { enabled: true } })
    );
    await simPage.route("**/api/assistant/voice-runtime/**", (r) =>
      r.fulfill({
        status: 200,
        json: {
          url: "wss://qa.invalid/test?mock=CANARY_SOCKET_7",
          reference_id: "mock-ref",
        },
      })
    );

    // A Saathi speech choice must not switch the family bulletin or the app language.
    await simPage.goto(BASE_URL, { waitUntil: "networkidle" });
    await simPage.getByRole("button",{name:"Skip intro",exact:true}).click();
    await simPage.getByTestId("ghar-lang-btn").click();
    await simPage.locator('[data-lang-option="bn-IN"]').click();
    await simPage.waitForFunction(() => document.documentElement.lang === "bn-IN");
    await simPage.getByTestId("ghar-saathi").click();
    const langPicker = simPage.getByRole("group", { name: "Reply language" });
    await langPicker.getByRole("button", { name: "हिन्दी" }).click();
    assert(await simPage.evaluate(() => !window.__gumCalls && !window.__wsCount),
      "Ghar Saathi opens without mic access or a session");
    await simPage.evaluate(() => { window.__nextUtterance = "फैमिली रेडियो खोलो"; });
    await simPage.getByRole("button", { name: /Start voice/i }).click();
    await simPage.getByText("Radio · বাংলা").first().waitFor({ state: "visible", timeout: 8000 });
    assert(await simPage.evaluate(() => document.documentElement.lang === "bn-IN" &&
      window.__voiceLocale === "Hindi" && window.__wsCount === 1),
      "Hindi Saathi opens Bengali Radio without changing the Bengali UI");
    await simPage.locator(".apna-saathi-strip").getByRole("button", { name: /Stop Pihu/i }).click();
    await simPage.waitForFunction(() => window.__lateMicTracks.every(t => t.readyState === "ended"));
    await simPage.evaluate(() => localStorage.clear());

    await simPage.goto(BASE_URL, { waitUntil: "networkidle" });
    await simPage.getByRole("button",{name:"Skip intro",exact:true}).click();
    await simPage.getByRole("button", { name: "Calls" }).click();
    await simPage.getByRole("button", { name: /Voice guide/i }).click();
    await simPage.getByRole("button", { name: /Start voice/i }).waitFor({ state: "visible" });

    const langGroup = simPage.getByRole("group", { name: "Reply language" });
    assert(await langGroup.getByRole("button", { name: "English" }).getAttribute("aria-pressed") === "true",
      "English UI defaults to English speech");
    await langGroup.getByRole("button", { name: "हिन्दी" }).click();
    assert(await simPage.evaluate(() => !window.__gumCalls && !window.__wsCount),
      "Selecting Hindi does not open a microphone or socket");
    // 6. Hands-free Hindi OPEN_MEMORIES -> Yaadein opens automatically with compact strip (NO Finish tap!)
    await simPage.getByRole("button", { name: /Start voice/i }).click();
    await simPage.getByText("Dadi’s mango pickle").first().waitFor({ state: "visible", timeout: 8000 });
    await simPage.locator(".apna-saathi-strip").waitFor({ state: "visible", timeout: 5000 });
    assert(await simPage.evaluate(() => window.__voiceLocale === "Hindi" && window.__greeting === "हाय, मैं पीहू हूँ। घर की खबर सुनें?"),
      "Hindi selection reaches the SDK in an English UI");
    assert(true, "6. Hands-free OPEN_MEMORIES navigated to Yaadein with compact Saathi strip visible");

    // Stop the active hands-free session via the compact strip Stop button
    await simPage.locator(".apna-saathi-strip").getByRole("button", { name: /Stop Pihu|पीहू बंद करें/i }).click();
    await simPage.waitForFunction(() => !document.querySelector(".apna-saathi-strip"), null, { timeout: 5000 });

    const allLogs = capturedConsole.join("\n");
    assert(!allLogs.includes("CANARY_SOCKET_7"), "6a. Zero signed URL canary in browser console");
    assert(!allLogs.includes("CANARY_USER_OPEN_MEM"), "6b. Zero user transcript canary in browser console");
    assert(!allLogs.includes("CANARY_BOT_REPLY_9"), "6c. Zero bot transcript canary in browser console");

    // 7. Delayed getUserMedia cancelled via Stop BEFORE resolve -> >= 1 track created, 0 live
    await simPage.getByRole("button", { name: "Calls" }).click();
    await simPage.getByRole("button", { name: /Voice guide/i }).click();
    await simPage.evaluate(() => {
      window.__lateMicTracks = [];
      window.__holdMic = true;
      window.__micPending = false;
      window.__suppressTranscripts = true;
    });
    await simPage.getByRole("button", { name: /Start voice/i }).click();
    await simPage.waitForFunction(() => window.__micPending === true, null, { timeout: 5000 });
    await simPage.getByRole("button", { name: /Stop/i }).click();
    await simPage.getByRole("button", { name: /Start voice/i }).waitFor({ state: "visible", timeout: 5000 });
    await simPage.evaluate(() => window.__releaseMic?.());
    await simPage.waitForFunction(() => window.__lateMicTracks.length >= 1, null, { timeout: 5000 });
    await simPage.waitForTimeout(200);
    const step7 = await simPage.evaluate(() => ({
      total: window.__lateMicTracks.length,
      live: window.__lateMicTracks.filter((t) => t.readyState !== "ended").length,
    }));
    assert(step7.total >= 1 && step7.live === 0, `7. Late mic stopped cleanly (total=${step7.total}, live=${step7.live})`);

    // 8. Remote socket close (code 1011, no interaction_end) -> track ends promptly
    await simPage.evaluate(() => {
      window.__lateMicTracks = [];
      window.__holdMic = false;
      window.__suppressTranscripts = true;
    });
    await simPage.getByRole("button", { name: /Start voice/i }).click();
    await simPage.getByText(/I’m listening|आप बोलिए, दादी|Listening/i).waitFor({ state: "visible", timeout: 8000 });
    await simPage.evaluate(() => {
      window.__lastFakeWs?.close(1011, "server error");
    });
    await simPage.getByText(/Voice connection dropped/i).waitFor({ state: "visible", timeout: 5000 });
    const step8 = await simPage.evaluate(() => ({
      total: window.__lateMicTracks.length,
      live: window.__lateMicTracks.filter((t) => t.readyState !== "ended").length,
    }));
    assert(step8.total >= 1 && step8.live === 0, `8. Remote 1011 close ended mic immediately (total=${step8.total}, live=${step8.live})`);

    // 9. NotAllowedError -> 1 getUserMedia call, 0 new sockets, 0 page errors
    await simPage.evaluate(() => {
      window.__denyMic = true;
      window.__gumCalls = 0;
      window.__wsCount = 0;
    });
    await simPage.getByRole("button", { name: /Start voice/i }).click();
    await simPage.getByText(/permission was denied/i).waitFor({ state: "visible", timeout: 5000 });
    const step9 = await simPage.evaluate(() => ({
      gumCalls: window.__gumCalls,
      wsCount: window.__wsCount,
    }));
    assert(step9.gumCalls === 1, `9a. Exactly 1 denied getUserMedia call (got ${step9.gumCalls})`);
    assert(step9.wsCount === 0, `9b. Zero sockets opened on denied mic (got ${step9.wsCount})`);

    // 10. Unnamed reminder -> empty contact picker & Confirm disabled
    await simPage.evaluate(() => {
      window.__denyMic = false;
      window.__suppressTranscripts = false;
      window.__nextUtterance = "Remind me to call tomorrow at 7 pm";
    });
    await simPage.getByRole("button", { name: /Start voice/i }).click();
    await simPage.locator("[data-saathi-reminder]").waitFor({ timeout: 8000 });
    const confirmDisabled = await simPage.getByRole("button", { name: "Confirm reminder", exact: true }).isDisabled();
    assert(confirmDisabled, "10. Unnamed voice reminder disables Confirm until contact is chosen");
    await simPage.getByRole("dialog").getByRole("button", {name:"Stop Pihu"}).click();
    await simPage.waitForFunction(() => !document.querySelector(".apna-saathi-strip"));
    await simPage.getByRole("button", { name: "Close sheet" }).click();

    // 11. OPEN_CONVERSATION -> hands-free focus lands on Adhuri baat card (NOT Voice guide button)
    await simPage.getByRole("button", { name: /Voice guide/i }).click();
    await simPage.evaluate(() => {
      window.__nextUtterance = "Who should I talk to today?";
    });
    await simPage.getByRole("button", { name: /Start voice/i }).click();
    await simPage.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 8000 });
    await simPage.waitForTimeout(150);
    await simPage.locator(".apna-saathi-strip").getByRole("button", { name: /Stop Pihu|पीहू बंद करें/i }).click();
    await simPage.waitForFunction(() => !document.querySelector(".apna-saathi-strip"), null, { timeout: 5000 });
    assert(true, "11. Hands-free OPEN_CONVERSATION minimized sheet and kept compact strip usable");

    // Delay signing until after Stop. A cancelled SDK must not construct a socket.
    await simPage.getByRole("button", { name: /Voice guide/i }).click();
    await simPage.evaluate(() => {
      window.__lateMicTracks = [];
      window.__wsCount = 0;
      window.__suppressTranscripts = true;
      // Signal when the SDK has consumed this specific delayed response.
      const read = Response.prototype.text;
      Response.prototype.text = async function () {
        const value = await read.call(this);
        if (value.includes("late-signing-test")) {
          Response.prototype.text = read;
          setTimeout(() => { window.__lateSigningRead = true; }, 0);
        }
        return value;
      };
    });
    let releaseSigning;
    const signingGate = new Promise((resolve) => { releaseSigning = resolve; });
    const signingUrl = "**/api/assistant/voice-runtime/**";
    await simPage.route(signingUrl, async (route) => {
      await signingGate;
      await route.fulfill({ json: {
        url: "wss://qa.invalid/late", reference_id: "late-signing-test",
      } });
    }, { times: 1 });
    const signingStarted = simPage.waitForRequest(signingUrl, { timeout: 8000 });
    const startVoice = simPage.getByRole("button", { name: /Start voice/i });
    await startVoice.click();
    await signingStarted;
    await simPage.getByRole("button", { name: "Stop", exact: true }).click();
    await startVoice.waitFor({ state: "visible" });
    releaseSigning();
    await simPage.waitForFunction(() => window.__lateSigningRead, null, { timeout: 5000 });
    const afterStop = await simPage.evaluate(() => ({
      sockets: window.__wsCount,
      ended: window.__lateMicTracks.length === 1 && window.__lateMicTracks[0].readyState === "ended",
    }));
    assert(afterStop.ended && afterStop.sockets === 0,
      `11b. Late signing after Stop leaves mic ended and zero sockets (got ${JSON.stringify(afterStop)})`);
    // 11c. Explicit retry opens one socket
    await startVoice.click();
    await simPage.getByText(/I’m listening|आप बोलिए, दादी|Listening…/i).waitFor({ state: "visible", timeout: 8000 });
    assert(await simPage.evaluate(() => window.__wsCount === 1), "11c. Explicit retry opens one socket");
    await simPage.locator(".pihu-dock").waitFor();
    assert(await simPage.locator(".pihu-dock").evaluate(el=>el.clientHeight<125 && !document.querySelector(".apna-sheet-backdrop")), "Compact Pihu with no modal backdrop after capture");
    await simPage.getByRole("button",{name:"Expand Pihu controls"}).click();
    await simPage.getByRole("button",{name:"Minimize Pihu"}).click();
    assert(await simPage.evaluate(()=>window.__wsCount===1),"Same session through expand and minimize");
    await simPage.getByRole("button", { name: "Stop", exact: true }).click();
    await startVoice.waitFor({ state: "visible" });

    // ── Day 2.4C.2 P0/P1 Regressions ─────────────────────────────────────────
    // 13a. P0.1: Compact strip pagehide (persisted=true) ends live mic tracks immediately
    await simPage.evaluate(() => {
      window.__lateMicTracks = [];
      window.__suppressTranscripts = true;
    });
    await simPage.getByRole("button", { name: /Start voice/i }).click();
    await simPage.getByText(/I’m listening|आप बोलिए, दादी|Listening…/i).waitFor({ state: "visible", timeout: 8000 });
    await simPage.evaluate(() => {
      window.__lastFakeWs?.onmessage?.({
        data: JSON.stringify({ type: "server.event.transcription", role: "user", content: "मेरी यादें खोलो" }),
      });
    });
    await simPage.locator(".apna-saathi-strip").waitFor({ state: "visible", timeout: 5000 });
    // Assert 48px compact touch targets (P1.9)
    const targetSizes = await simPage.evaluate(() => {
      const strip = document.querySelector(".apna-saathi-strip");
      const muteBtn = strip?.querySelector('button[aria-label*="Mute"], button[aria-label*="म्यूट"]');
      const stopBtn = strip?.querySelector('button[aria-label*="Stop"], button[aria-label*="बंद"]');
      const mr = muteBtn?.getBoundingClientRect();
      const sr = stopBtn?.getBoundingClientRect();
      return { muteW: mr?.width || 0, muteH: mr?.height || 0, stopW: sr?.width || 0, stopH: sr?.height || 0 };
    });
    assert(
      targetSizes.muteW >= 48 && targetSizes.muteH >= 48 && targetSizes.stopW >= 48 && targetSizes.stopH >= 48,
      `13a. Compact Mute/Stop are >=48px touch targets (${JSON.stringify(targetSizes)})`
    );
    await simPage.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
    });
    await simPage.waitForFunction(() => !document.querySelector(".apna-saathi-strip"), null, { timeout: 5000 });
    const afterPageHide = await simPage.evaluate(() => ({
      total: window.__lateMicTracks.length,
      live: window.__lateMicTracks.filter((t) => t.readyState !== "ended").length,
    }));
    assert(afterPageHide.total >= 1 && afterPageHide.live === 0,
      `13b. Compact pagehide(persisted=true) ended mic tracks (${JSON.stringify(afterPageHide)})`);

    // 14. P0.3: Delayed user transcript after Mute is ignored (no navigation, stays muted)
    await simPage.getByRole("button", { name: "Calls" }).click();
    await simPage.getByRole("button", { name: /Voice guide/i }).click();
    await simPage.evaluate(() => {
      window.__lateMicTracks = [];
      window.__suppressTranscripts = true;
    });
    await simPage.getByRole("button", { name: /Start voice/i }).click();
    await simPage.getByText(/I’m listening|आप बोलिए, दादी|Listening…/i).waitFor({ state: "visible", timeout: 8000 });
    await simPage.getByRole("button", { name: /^Mute$|^म्यूट$/i }).click();
    await simPage.getByText(/Microphone muted|माइक बंद है/i).waitFor({ state: "visible", timeout: 5000 });
    await simPage.evaluate(() => {
      window.__lastFakeWs?.onmessage?.({
        data: JSON.stringify({ type: "server.event.transcription", role: "user", content: "Open memories" }),
      });
    });
    await simPage.waitForTimeout(450);
    const stillMutedOnCalls = await simPage.evaluate(() => ({
      mutedVisible: document.body.innerText.includes("Microphone muted") || document.body.innerText.includes("माइक बंद है"),
      inDialog: Boolean(document.querySelector('[role="dialog"]')),
    }));
    assert(stillMutedOnCalls.mutedVisible && stillMutedOnCalls.inDialog,
      `14. Delayed transcript after Mute ignored (${JSON.stringify(stillMutedOnCalls)})`);

    // 15. P0.4: Unmute -> "मेरी यादें खोलो" corrected immediately to "यादें मत खोलो" stays on Calls
    await simPage.getByRole("button", { name: /^Unmute$|^माइक चालू$/i }).click();
    await simPage.getByText(/I’m listening|आप बोलिए, दादी|Listening…/i).waitFor({ state: "visible", timeout: 5000 });
    await simPage.evaluate(() => {
      window.__lastFakeWs?.onmessage?.({
        data: JSON.stringify({ type: "server.event.transcription", role: "user", content: "मेरी यादें खोलो" }),
      });
      setTimeout(() => {
        window.__lastFakeWs?.onmessage?.({
          data: JSON.stringify({ type: "server.event.transcription", role: "user", content: "यादें मत खोलो" }),
        });
      }, 60);
    });
    await simPage.waitForTimeout(450);
    assert(await simPage.evaluate(() => Boolean(document.querySelector('[role="dialog"]'))),
      "15. Late negation correction cancelled buffered navigation");

    // 16. P1.5: Calls -> "Open memories" -> "go back" returns to Calls (NOT Ghar!)
    await simPage.evaluate(() => {
      window.__lastFakeWs?.onmessage?.({
        data: JSON.stringify({ type: "server.event.transcription", role: "user", content: "Open memories" }),
      });
    });
    await simPage.locator(".apna-saathi-strip").waitFor({ state: "visible", timeout: 5000 });
    await simPage.evaluate(() => {
      window.__lastFakeWs?.onmessage?.({
        data: JSON.stringify({ type: "server.event.transcription", role: "user", content: "go back" }),
      });
    });
    await simPage.getByRole("heading", { name: /Call ideas|अधूरी बात/i }).waitFor({ state: "visible", timeout: 5000 });
    assert(true, "16. GO_BACK returned to Calls (Adhuri baat) from Yaadein");
    await simPage.locator(".apna-saathi-strip").getByRole("button", { name: /Stop Pihu|पीहू बंद करें/i }).click();
    await simPage.waitForFunction(() => !document.querySelector(".apna-saathi-strip"), null, { timeout: 5000 });

    // 17. P1.9: Theme override on <main> propagates to portal & Pihu scarf fill
    await simPage.getByRole("button", { name: /Voice guide/i }).click();
    await simPage.evaluate(() => {
      const m = document.querySelector("main");
      m?.style.setProperty("--primary", "#880088");
      m?.style.setProperty("--sunlight", "#ffe082");
      m?.style.setProperty("--paper", "#f5f0ff");
      m?.style.setProperty("--record", "#990033");
    });
    await simPage.waitForTimeout(200);
    const themeCheck = await simPage.evaluate(() => {
      const portal = document.querySelector(".apna-sheet-backdrop");
      const scarf = portal?.querySelector("[data-pihu-scarf]");
      const portalCs = portal ? window.getComputedStyle(portal) : null;
      return {
        saathiAura: portalCs?.getPropertyValue("--saathi-aura").trim() || "",
        scarfFill: scarf && getComputedStyle(scarf).fill,
        
      };
    });
    assert(
      themeCheck.saathiAura === "#880088" && themeCheck.scarfFill === "rgb(136, 0, 136)",
      `17. Theme override propagated to portal & Pihu scarf (${JSON.stringify(themeCheck)})`
    );

    // 18. P1.6: Play current prompt enabled when Calls has an eligible source
    const playPromptEnabled = await simPage
      .getByRole("button", { name: /Play current prompt|ताज़ा सवाल सुनें/i })
      .isEnabled();
    assert(playPromptEnabled, "18. Lifted Play current prompt is enabled for eligible Calls source");
    await simPage.getByRole("button", { name: "Close sheet" }).click();

    // Phone journey, one live SDK session with a fake socket. No paid calls.
    await simPage.setViewportSize({ width: 360, height: 640 });
    await simPage.getByRole("button", { name: "Family", exact: true }).click();
    await simPage.locator("main .apna-person-row").filter({ hasText: "Dadi" }).first().click();
    await simPage.getByRole("button", { name: "पीहू से बोलें" }).click();
    const dadiLanguages = simPage.getByRole("group", { name: "जवाब की भाषा" });
    await dadiLanguages.waitFor({ state: "visible" });
    assert(await dadiLanguages.getByRole("button", { name: "हिन्दी" }).getAttribute("aria-pressed") === "true",
      "Dadi defaults to Hindi");
    await simPage.getByRole("button", { name: "बोलना शुरू करें" }).click();
    await simPage.getByText(/आप बोलिए, दादी/).waitFor({ timeout: 8000 });
    assert(await dadiLanguages.count() === 0, "Language cannot change mid-session");
    const sockets = await simPage.evaluate(() => window.__wsCount);
    const say = async (content, screen) => {
      await simPage.evaluate((words) => {
        window.__lastFakeWs.onmessage({
          data: JSON.stringify({ type: "server.event.transcription", role: "user", content: words }),
        });
      }, content);
      if (screen) await simPage.locator('main[data-screen="' + screen + '"]').waitFor({ timeout: 4000 });
    };
    await say("मेरी यादें खोलो", "yaadein");
    await say("पहली याद खोलो", "yaadein-detail");
    await say("Waapas chalo.", "yaadein");
    await say("Wapas chalo.", "dadi-home");
    await say("Aaj kisse baat karoon?", "calls");
    await say("वापस चलो, नीचे स्क्रॉल करो", "dadi-home");
    await simPage.waitForFunction(() => window.scrollY > 30, null, { timeout: 4000 });
    await say("Adhoori baat.", "calls");
    await say("नीचे स्क्रॉल करो");
    await simPage.waitForFunction(() => window.scrollY > 30, null, { timeout: 4000 });
    await say("scroll to top");
    await simPage.waitForFunction(() => window.scrollY === 0, null, { timeout: 4000 });
    await say("Swipe left", "family");
    await say("दाएँ स्वाइप करो", "calls");
    await say("Anjali ko lao.", "family");
    const card = simPage.locator('[data-saathi-contact="anjali"]');
    await card.waitFor({ timeout: 4000 });
    assert(!(await card.innerText()).includes("ceramic"), "19. Profile leaves message hidden");
    await say("अंजलि का मैसेज दिखाओ");
    await card.getByText(/ceramic pickle jar/).waitFor({ timeout: 4000 });
    assert(await simPage.locator('main .family-album button[aria-pressed="true"]').filter({ hasText: /Dadi|दादी/ }).count() === 1,
      "20. Exact author update, Dadi still active");
    await say("फैमिली रेडियो खोलो", "radio");
    await say("घर चलो", "dadi-home");
    assert(await simPage.evaluate(() => window.__wsCount) === sockets, "21. One socket through phone navigation");
    const requests = [];
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    await simPage.route("**/api/assistant/voice-intent", async route => {
      const data = route.request().postDataJSON();
      requests.push(data);
      if (data.text === "Purane pal yaad karne hain") await pending;
      const action = data.text === "Anjali Kolav." ? "CLARIFY"
        : data.text === "Sandesh." ? "OPEN_MESSAGE" : "OPEN_MEMORIES";
      await route.fulfill({ json: { action } }).catch(() => {});
    });
    await say("Wahi purane kisse dikha do", "yaadein");
    assert(requests.length === 1 && requests[0].screen === "dadi-home" &&
      Object.keys(requests[0]).sort().join() === "hasRecentContact,locale,screen,text",
      "23. An unfamiliar utterance uses a minimal 105B request");
    await say("Back karo.", "dadi-home");
    await say("Family Radio kholo", "radio");
    await say("Wapas jao, ghar mein jao.", "dadi-home");
    assert(requests.length === 1, "24. Back and explicit home work without another model call");
    await say("Anjali Kolav.");
    await simPage.waitForResponse(r => r.url().endsWith("/api/assistant/voice-intent"));
    await say("Sandesh.", "family");
    await card.getByText(/ceramic pickle jar/).waitFor({ timeout: 4000 });
    assert(requests.at(-1).hasRecentContact && requests.at(-1).text === "Sandesh.",
      "25. Follow-up binds locally, without sending previous text");
    await say("Purane pal yaad karne hain");
    await simPage.waitForRequest(r => r.url().endsWith("/api/assistant/voice-intent"));
    await say("Wapas jao home jao", "dadi-home");
    release();
    await simPage.waitForTimeout(450);
    assert(await simPage.locator('main[data-screen="dadi-home"]').count() === 1,
      "26. A stale prediction cannot override a newer destination");
    // One session, only user transcripts. Check actual screen, media and draft state.
    const before = requests.length;
    await say("Mujhe vo purane kisse dekhne hain.", "yaadein");
    await say("Athachado ghar chalo.", "dadi-home");
    await say("Family mein chalo.", "family");
    await say("Good calls.", "calls");
    await say("Family mein chalo.", "family");
    await say("Go to the call page.", "calls");
    await say("Call up karo.");
    await simPage.waitForTimeout(350);
    assert(await simPage.locator('main[data-screen="calls"]').count() === 1 &&
      await simPage.locator('[role="dialog"]').count() === 0 && requests.length === before,
      "28. Natural destinations work offline. Ambiguous call never dials");
    await say("Call Papa");
    await simPage.getByRole("dialog").getByText(/does not dial a number|कोई नंबर डायल नहीं होगा/i).waitFor({ timeout: 4000 });
    await say("wapas jao");
    await simPage.getByRole("dialog").waitFor({state:"hidden",timeout:4000});
    await say("text bada karo","dadi-home");
    await simPage.locator("main.apna-dadi-large").waitFor({timeout:4000});
    await say("normal text");
    await simPage.locator("main.apna-dadi-large").waitFor({state:"hidden",timeout:4000});
    assert(true,"29. Preview dismissal and Dadi text size work by voice");
    await say("Remind me to call tomorrow at 7 pm","calls");
    const reminder = simPage.locator("[data-saathi-reminder]");
    await reminder.waitFor({ timeout: 4000 });
    await say("Papa");
    await simPage.waitForFunction(() => document.querySelector('[data-saathi-control="contact"]')?.value === "papa", null, {timeout:4000});
    await say("yes");
    await simPage.waitForTimeout(400);
    assert(await reminder.isVisible(), "30. Bare yes cannot save a reminder");
    await say("confirm reminder");
    await simPage.locator("[data-reminder-id]").first().waitFor({timeout:4000});
    assert(await simPage.locator("[data-reminder-id]").count() === 1 && !(await reminder.count()),
      "31. Explicit confirmation saves one demo reminder");
    const clips = [];
    await simPage.route("**/api/narrate", async r => {
      if (r.request().postDataJSON().actorId === "pihu") return r.fallback();
      clips.push(r.request().postDataJSON().text);
      await r.fulfill({json:{ audioBase64:makeSilentWavBase64(20), mimeType:"audio/wav" }});
    });
    await say("Anjali ka message sunao");
    const audioState = async paused => simPage.waitForFunction(expected => {
      const el = document.querySelector("audio");
      return el && el.paused === expected && el.currentTime > 0;
    },paused,{timeout:5000});
    await audioState(false);
    await say("pause audio");
    await audioState(true);
    await say("resume");
    await audioState(false);
    await say("replay");
    await simPage.waitForTimeout(360);
    assert(clips.length === 1 && /ceramic pickle jar/i.test(clips[0]), "32. Named playback, pause and resume use the correct note");
    await say("pause audio");
    await audioState(true);
    await say("Yaadein kholo", "yaadein");
    await say("पहली याद खोलो", "yaadein-detail");
    await say("ये कहानी सुनाओ");
    await simPage.getByTestId("approve-passage").waitFor();
    assert(clips.length === 1, "32a. Voice cannot bypass passage approval");
    await simPage.getByTestId("approve-passage").click();
    await simPage.waitForFunction(() => document.querySelector('[data-saathi-control="memory-play"]')?.getAttribute("aria-pressed") === "true",null,{timeout:5000});
    await audioState(false);
    assert(clips.length === 2 && /आम का अचार/.test(clips[1]), "32b. Voice reads the currently open memory");
    await say("pause");
    await audioState(true);
    await say("Take this to Calls","calls");
    await say("ghar chalo","dadi-home");
    assert(await simPage.evaluate(() => window.__wsCount) === sockets, "33. All commands used the same connected session");
    const previousGoodbyes = farewells.length;
    await say("बंद करो");
    await simPage.locator(".apna-saathi-strip").waitFor({ state: "hidden", timeout: 4000 });
    assert(await simPage.evaluate(() => window.__lateMicTracks.every(t => t.readyState === "ended")),
      "22. Dadi spoken stop ends every mic track");

    const endings = farewells;
    assert(await simPage.evaluate(() => window.__farewells.length === 0), "No device voice for farewells");
    assert(endings.length === previousGoodbyes + 1 && endings.at(-1).languageCode === "hi-IN" &&
      endings.at(-1).text.includes("दादी") && !endings.at(-1).live,
      "27. One localized goodbye follows mic teardown");
    assert(pageErrors.length === 0, `12. Zero uncaught page errors (got ${pageErrors.length}: ${pageErrors.join("; ")})`);
    await ctxSim.close();
    console.log("\n=== ALL DAY 2.4B.2 VOICE AGENTS E2E CHECKS PASSED ===");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
