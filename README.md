<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/brand/apna-logo-light.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./public/brand/apna-logo.svg" />
    <img alt="APNA" src="./public/brand/apna-logo.svg" width="180" />
  </picture>
</p>

<div align="center">
  <video src="https://github.com/user-attachments/assets/77e8a149-0547-4bb2-aea2-eeaec0c5c294" width="100%" controls autoplay muted loop></video>
</div>

*Ghar ki awaaz, jahaan bhi ho.*

[Try APNA](https://apna-home-radio.vercel.app/) *(no login required)* · [Watch on Jumpshare](https://jumpshare.com/share/AaLuwwVNvcd3brmnraLB) · [Download the full-resolution MP4](https://raw.githubusercontent.com/rupakbera21/apna/main/APNA-Demo.mp4)

---

## About APNA

**APNA** is a private family voice companion built for **Sarvam Year-End Hackathon 2026 (Track 06: Call Family More)**.

When families live in different cities, small everyday updates get lost and phone calls feel harder to start. APNA helps loved ones stay close across languages — share a short voice note, hear updates in your own language as a calm family bulletin, keep the speaker's real voice playable, make listening effortless for elders, and carry one grounded question into your next real phone call.

---

## Start at Ghar

1. As Rohan, read Dadi’s request about the spices. Select **Listen in English** and press Play, or use **Call Dadi** to preview a call. The demo never dials.
2. Tap **Reply**, type or record a note and confirm the recipient. Switch to Dadi via **Family** to see Rohan’s message. Returning to Rohan keeps Dadi’s update on his home screen.
3. Tap the family name to try Mili and Ma’s balcony tea or Kavin and Paati’s school play. The sample photos are illustrations of fictional stories. No family messages are sent to an image generator.

Demo updates stay in this tab. The New marker clears when that person opens the update in Radio. Run `node tests/e2e/day4-1-ghar.mjs` against a local public build with `APNA_BASE_URL`, `PW_CORE_PATH` and `CHROME_PATH` set to check the eight profiles.

## Try Virasat in 30 seconds

1. In the Sharma demo, choose **See recipe → Read line by line**. The prepared sample has four lines. The final instruction stops at drying the mangoes. APNA leaves the missing masala step for Dadi.
2. Go to line three, **नमक — ४ चम्मच**. Pick a listening language and press Listen. The sample uses prepared wording for this line because the original leaves spoon size open. Try line two to hear Mayura translation followed by Bulbul in another language. Bulbul reads it in an AI voice. Check quantities against the original, which remains available.
3. Type “Dadi, which spoon did you use?” and choose **Take to Calls**. Check the source quote and **Call Dadi (preview)**. The demo never dials or sends a message.
4. To use your own fictional example, open **Yaadein → Add a memory → Voice story**. Record a short story for Saaras transcription. **Suggest line breaks** sends the same recording to Sarvam Dictate only on request. APNA accepts spacing changes after review and keeps the original audio. If words or quantities differ, edit the text yourself.

The public demo remembers the last built-in household and profile on this browser, alongside that profile’s language preferences. Reset this demo returns to Sharma. Custom households, notes, recordings, reminders and new memories still disappear on reload. With storage blocked, the demo starts fresh.

From Ghar, choose a sender’s call preview, or follow the recipe question into Calls. Leave a note opens an editable draft addressed to that person. Remind me later opens a time picker for confirmation. Neither path dials, sends or schedules anything on its own.

Set `APNA_DEMO_ONBOARDING_ENABLED=false` before building to hide custom demo creation. Signed-out demo access does not enable private accounts. The reader offers ten Indian listening languages plus English. Choose Hindi, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi or Odia on Ghar. The line controls, question prompt and call preview disclosure follow your display language. Changing the listening language affects narration only. Some secondary screens still use English or Hindi.

For offline QA run `npm test -- tests/virasat.test.ts`. With Chromium and playwright-core installed, point `APNA_BASE_URL` to the local build and run `node tests/e2e/day3-4-virasat.mjs`. The browser test uses simulated microphone input and mocked provider responses.

For the mobile language checks, run `node tests/e2e/day3-5-languages.mjs` against the same public build. It follows the Sharma demo from Ghar through Radio and the recipe to a call preview in each Indian language. Mock WAV playback checks the browser audio path. It cannot assess pronunciation. `npm test -- tests/reader-locales.test.ts` also checks the script of each household’s sample bulletin.

## Local Setup

**Requirements:** Node.js 20+ (LTS) and a [Sarvam AI](https://www.sarvam.ai/) API key.

```bash
git clone https://github.com/rupakbera21/apna.git
cd apna
npm install
cp .env.example .env.local
```

Add your key in `.env.local` *(never commit this file)*:

```env
SARVAM_API_KEY=your_sarvam_api_key_here
```

Start the app:

```bash
npm run dev
```

Open http://localhost:3000.

---

## Live Features

- **Voice Recording & Transcription:** Record up to 30 seconds directly in the browser (`MediaRecorder`) with live **Saaras (`saaras:v4`)** transcription, or type/use a sample note if no mic is available.
- **Editable Review & Recipient Selection:** Replay your original clip, edit the transcript (edits are labelled separately), preserve tentative wording, and choose the right family member before sharing.
- **Multilingual Family Radio:** Automatically translates cross-language notes via **Mayura (`mayura:v1`)** before generating a grounded summary with **Sarvam 105B (`sarvam-105b`)** in the selected listening language. Ghar offers ten Indian languages and English.
- **Spoken Narration & Original Voice Toggle:** Play natural **Bulbul (`bulbul:v4-flash`)** WAV audio with a seekable scrubber and persistent mini-player, or switch back to the speaker's real recorded clip anytime.
- **Dadi Simple View (`A / A+`):** Large, high-contrast Hindi interface (`खबरें सुनें`, `जवाब भेजें`, `रोहन को फ़ोन करें`) with a persistent text-size toggle for elderly users.
- **Safe Call Preview & Adhuri baat Assistant:** Surfaces a grounded question from the latest note or Yaadein memory (`Take to Calls`), runs **Sarvam Prism (`sarvam-prism`)** follow-up analysis on demand with approved-text disclosure, pre-fills validated IST reminder proposals (with explicit confirm, reschedule, `We spoke`, `Undo`, and privacy-safe RFC 5545 `.ics` export), and previews the phone handoff without ever dialling automatically.
- **Three Fictional Demo Families:** Switch directly on **Ghar** (or **Family**) between **Sharma** (Jaipur ↔ Bengaluru, Hindi/English, mango pickle jar), **Chatterjee** (Kolkata ↔ Delhi, Bengali/English, balcony evening tea), and **Iyer** (Chennai ↔ Hyderabad, Tamil/English, school play programme). Each household keeps isolated members, story objects, opening bulletins, notes, audio, and call starters in this browser tab.

*Demo scope: Notes and recordings live in the current browser tab only (cleared on reload) and reset cleanly per household.*

---

## How to Use

1. Open **Ghar** and tap the center **red mic button**.
2. Record a short voice note (or type/pick a sample).
3. Review the transcript, pick the recipient (e.g. **Dadi**), and tap **Share & open radio**.
4. Choose a listening language, tap **Play** for spoken narration, or tap **Listen to original voice**.
5. Open **Yaadein → Dadi’s mango pickle → Take to Calls** to carry the grounded question into **Adhuri baat**, run **Find a follow-up (Sarvam Prism)**, and confirm a reminder with optional `.ics` export.
6. Open **Family → Dadi** to try the simplified Hindi view (`A / A+`).

---

## Environment Variables

| Variable | Required | Notes |
| --- | :---: | --- |
| `SARVAM_API_KEY` | Yes | Server-only key for Sarvam AI (`https://api.sarvam.ai`) |
| `APNA_DEMO_FAMILIES_ENABLED` | Optional | Defaults to `true`. Set `false` to hide the three fictional demo households |
| `APNA_VOICE_AGENT_ENABLED` | Optional | Set `true` only when configuring Voice Agents |
| `SARVAM_VOICE_AGENT_API_KEY` | Optional | Server-only key for optional Voice Agents proxy |
| `SARVAM_VOICE_ORG_ID` | Optional | Server-only org ID for optional Voice Agents |
| `SARVAM_VOICE_WORKSPACE_ID` | Optional | Server-only workspace ID for optional Voice Agents |
| `SARVAM_VOICE_APP_ID` | Optional | Server-only app ID for optional Voice Agents |
| `SARVAM_VOICE_AGENT_VERSION` | Required for hosted voice | Positive integer identifying a committed agent version |
| `APNA_VOICE_HOST` | Required for hosted voice | Exact HTTPS hostname for this deployment, without scheme, port or path |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional | Reserved for persistent family storage |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Optional | Reserved for persistent family storage |
| `SUPABASE_SECRET_KEY` | Optional | Server-only; never prefix with `NEXT_PUBLIC_` |

---

### Meet Pihu on Ghar

Tap the sparrow beside the incoming update. Open the sender’s Radio message, preview a call or choose **Busy? Draft a reply**. Edit the suggested text and check the person before you send. In the demo, only the current tab changes. Drag Pihu for a playful invitation to call.

- Pihu wears a different accessory in each of the three demo homes. Language changes keep the outfit. The guide has 10 Indian languages plus English. The speaker button can send fixed interface phrases to Bulbul. A matching local device voice is a fallback. No microphone is needed for this.
- **Float here** adds a draggable sparrow within APNA. At rest only Pihu is visible. A knock stays folded until you tap. Tap to expand, drag to play catch or select the speech bubble to open the guide. The desktop perch changes sides when idle. Reduced-motion settings disable autonomous flight.
- **Pin Pihu** uses Document Picture-in-Picture where supported. **Fly on desktop** opens a separate popup on wide screens with a fine pointer. Keep APNA open. Allow popups to try the travelling window. Browsers and window managers may restrict movement and stacking. Only the pinned option requests an always-on-top window. Both start small. Browsers control the minimum window size and can retain a solid background and window frame.
- **Quiet for today** pauses proactive prompts through the current IST day. The companion limits timed knocks to two per profile per day, at least an hour apart, using device storage when available. It pauses for APNA edits and dialogs. It never observes other apps. A visible radio or phone opens the update or a call preview. Busy replies always open for review.
- Catch speech is optional and uses an installed local voice for the selected language. Optional favourites remember three weighted action counts locally per household and profile, overall and across four six-hour periods in device time. A repeated busy preference delays casual prompts. With learning enabled, an unanswered knock gives four hours of quiet. Confirmed due reminders take priority when you open the bubble. Turn the setting off to clear the counts. The companion does not store message bodies or audio.
- [Android launcher widget](android-widget/README.md) is a separate offline demo. For browser checks run `node tests/e2e/day4-3-pihu.mjs` with APNA_BASE_URL set to your local server.
- Run `node tests/e2e/day4-2-pihu.mjs` against a local demo build for the mocked walkthrough. The guide never activates a live voice session automatically.

### Ask Pihu in the family demo

On Ghar tap the sparrow, then **Ask Pihu** in your display language. Hindi, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Odia and English have local prompts, examples and short question matching. The outfit belongs to the household. Simple View uses larger type and a respectful greeting.

Try **Who wrote to me?** followed by **Call them** or **I'm busy**. The previous suggestion only lasts inside the sheet. Changing the viewer, home, language or incoming note resets it. A suggestion needs a tap. Calls show a preview and the busy message opens an editable draft. A recognized name points to the family list instead of silently substituting the latest sender.

- Typing and the example buttons work without a key. For unrecognized wording the optional **Sarvam 105B** button sends the current question, locale and previous action label. The server only accepts a high-confidence action label. The model cannot send messages or pick a contact.
- With a configured general Sarvam key, **Speak** records one short question. Done or 12 seconds ends capture and sends the clip to Saaras. Cancel or close before finishing to discard. The speaker reads prepared guidance using Bulbul when available. Use fictional details. Submitted audio or questions may be retained by the provider.
- The separate **Hindi / English** live session below uses the committed V5 agent. Short recorded questions do not require a Voice Agents session.
- For offline QA run `node tests/e2e/day4-2b-turns.mjs` against a local public build with `APNA_BASE_URL`, `PW_CORE_PATH` and `CHROME_PATH` set as below. It uses fake microphone input and intercepts API traffic. Test real audio and pronunciation separately.

### Talk to Pihu

Open **Ghar → Talk to Pihu**, **Calls → Voice guide**, or Dadi’s **पीहू से बोलें**. The sheet offers tap shortcuts even without a voice key. Opening it checks configuration without starting the mic or requesting a signed session.

1. In your local `.env.local`, set the four server-only Voice Agents credentials above, `SARVAM_VOICE_AGENT_VERSION=5` for the committed APNA V5 agent and `APNA_VOICE_AGENT_ENABLED=true`. Keep both private flags off. The general Sarvam key supports intent classification and does not sign voice sessions.
2. Run `npm run dev` on localhost, choose Hindi or English, tap **Start voice**, then grant microphone access. Use fictional details only. Sarvam may retain voice and transcripts.
3. Try “मेरी यादें खोलो”, “वापस चलो” and “Open family radio”. Speech and Radio languages are separate. Check Mute and Stop. A call opens a preview and a reminder needs confirmation.
4. Test on a protected Vercel Preview first. Set the same server-only values, plus `APNA_VOICE_HOST` matching that preview's stable branch domain. Redeploy and visit that exact HTTPS origin. Keep private mode disabled. The host check and in-process throttles are not authentication or a spending limit. Set provider limits and Vercel rate limits before any public activation.
5. For offline tests use `npm test` and run `tests/e2e/day2-4b-voice-agents.mjs` with Node against a local flag-off production build. Set `APNA_BASE_URL`, `PW_CORE_PATH` (Playwright Core) and `CHROME_PATH` as needed. The test simulates the WebSocket and microphone with the real SDK.


## Sarvam AI Models Used

| Product | Model | Purpose |
| --- | --- | --- |
| **Saaras** | `saaras:v4` | Speech-to-text (`/api/notes/transcribe`) |
| **Mayura** | `mayura:v1` | EN ↔ HI translation (`/api/edition`) |
| **Sarvam 105B** | `sarvam-105b` | Grounded radio summary (`/api/edition`) |
| **Bulbul** | `bulbul:v4-flash` | Spoken WAV narration (`/api/narrate`) |
| **Prism** | `sarvam-prism` | Follow-up intent & sensitivity decision (`/api/assistant/follow-up`) |
| **Voice Agents** | `@sarvam/voice-agents-sdk@0.0.42` | Pihu in Hindi or English, with tap shortcuts when voice is off |

---

## Scripts

```bash
npm run dev         # Start local dev server
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint
npm run test        # Unit tests (Vitest)
npm run build       # Production build
npm run start       # Run production build locally
```

---

## Privacy

- All API keys stay server-side (`.env.local` is gitignored).
- Audio clips in demo mode stay in the browser tab until sent to Sarvam for transcription.
- APNA never records phone calls or dials real numbers automatically.
