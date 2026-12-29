<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/brand/apna-logo-light.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./public/brand/apna-logo.svg" />
    <img alt="APNA" src="./public/brand/apna-logo.svg" width="180" />
  </picture>
</p>

# APNA · A little reason to call home

*Ghar ki awaaz, jahaan bhi ho.*

**[Try APNA in your browser](https://apna-home-radio.vercel.app/)** · No login required · [Run locally](#run-locally) · [Explore features](#explore-features)

Rohan has Dadi’s handwritten mango pickle recipe, but it stops just before the spices go in. He could guess. Or he could call her.

APNA helps families living apart turn an update, an old photo or an unfinished story into a reason to pick up the phone.

## Watch the demo · From Dadi’s recipe to a family call

<div align="center">
  <video src="https://github.com/user-attachments/assets/77e8a149-0547-4bb2-aea2-eeaec0c5c294" width="100%" controls autoplay muted loop></video>
</div>

**3 min 29 sec** · Press play and unmute to hear Dadi, Pihu, Ma and Paati. The walkthrough includes a live Sarvam Voice Agents session with a synthetic spoken command.

[Download the full-quality MP4](https://raw.githubusercontent.com/rupakbera21/apna/main/APNA-Demo.mp4)

**Jump to a moment** · 0:07 Ghar · 0:23 Languages · 0:29 Recipe · 0:43 Calls · 1:07 Cowork · 1:15 Pihu · 1:40 Voice navigation · 2:10 Content Studio · 2:19 Reply · 2:53 Three homes

## Try it in one minute

1. Open the [public demo](https://apna-home-radio.vercel.app/), choose **Jaipur · Sharma**, then tap **Take me home → Explore the Sharma family**. For a guided tour, choose **60-second demo with Pihu** instead.
2. On **Ghar**, find Dadi’s update. Tap **Listen in English** or read the message on the card. The language button at the top changes your listening preference.
3. Tap **See recipe → Read line by line**. Use **Next** to find the instruction to dry the mangoes. Type “Dadi, when do the spices go in?” in **Your question**, then tap **Take to Calls**.
4. Open the **call preview** for Dadi. If you’re busy, choose **Leave a note** or **Remind me later**. The preview never dials a phone number.
5. To see the other side of the conversation, go to **Ghar → Reply → Or type**. Type a fictional note, review the recipient and choose **Send only**. From Radio, go **Back to Ghar → Family → Dadi** in the same tab to see what she receives.

> **Use fictional details.** The demo simulates both sides in one tab. A refresh clears new notes, clips, reminders, memories and custom households. The browser can remember your last built-in family, profile and language preferences. **Reset this demo** takes you back to the Sharmas.

### Meet the three families

Tap the family name on Ghar to switch households. Open **Family** to switch people or replay the introduction.

| Family | Who you can play | A reason to call |
| --- | --- | --- |
| Sharma · Jaipur ↔ Bengaluru | Rohan, Dadi, Anjali, Papa | Ask Dadi when to add the masala. |
| Chatterjee · Kolkata ↔ Delhi | Mili, Ma | Find a time for Thursday tea with Ma. |
| Iyer · Chennai ↔ Hyderabad | Kavin, Paati | Rehearse the first line of a school play with Paati. |

## Explore features

| Where to start | What you can do |
| --- | --- |
| **Ghar** | See the sender’s portrait, read an incoming update, listen, reply or preview a call from the same card. |
| **Centre microphone** | Record up to 30 seconds, type or pick a sample. Replay your clip, edit the transcript and check the recipient before sharing. |
| **Family Radio** | Hear an AI-narrated bulletin in your preferred language. Seek, use the mini-player or switch to the original recording when available. |
| **Yaadein** | Save a family photo, recipe, letter or voice story. Review suggested captions, extracted text or line breaks before keeping them. |
| **Virasat** | Read a handwritten page line by line alongside the original. Check names and quantities against the source and take an unanswered question into Calls. |
| **Calls · Adhuri baat** | Review a question grounded in a note or memory. Confirm or reschedule a reminder, export an `.ics` calendar file or mark **We spoke** and undo it. |
| **Family · Simple View** | Try Dadi, Ma or Paati for larger controls and familiar faces. Use **A / A+** to change text size. Night mode is available under Family. |
| **Your week at home** | Catch up on recent notes, pending replies and upcoming calls. Jump back to the item you want to follow up on. |

**Listening languages** include Hindi, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Odia and English. Some secondary screens still use English or Hindi. Continuous voice conversations support Hindi and English.

### Meet Pihu

- **Tap the sparrow** for a tour, help with the current update or a busy reply you can edit. Try **Ask Pihu → Who wrote to me?** followed by **Call them**. You can use typed shortcuts without a key.
- **Speak** records one question for up to 12 seconds when Sarvam is configured. For unfamiliar phrasing, you can choose to send the question to Sarvam 105B for intent matching.
- **Talk to Pihu → Start voice** starts a continuous session when enabled. Try “Open my memories”, “Go back” or “मेरी यादें खोलो”. Navigation can happen hands-free. Mute and Stop stay available as you browse. Sending a reply or saving a reminder still needs your confirmation.
- **Float here** keeps Pihu inside APNA. **Pin Pihu** uses Document Picture-in-Picture where supported. **Fly on desktop** opens a separate popup on supported desktops. Keep the app open for these browser features.

For separate companion builds, see [Windows setup](windows-pihu/BUILD.md), [Windows live preview](windows-pihu/LIVE.md) and the [offline Android widget](android-widget/README.md).

### Two optional Sarvam workflows

**Cowork** · Open **Your week at home → Sarvam Cowork**. Review the task with names removed, copy it into [Indus Cowork](https://indus.sarvam.ai/cowork) after signing in, then use a returned reference such as `N1` to find the matching note. You choose whom to contact.

**Content Studio** · In **Yaadein → Dub a family clip**, choose a short clip and check the speaker’s permission. In manual mode, you upload the clip to [Content Studio](https://indus.sarvam.ai/creator-studio/dubbing) yourself and bring the result back for review. Use a preset voice unless the speaker has explicitly agreed to voice cloning.


## Run locally

### 1. Start with the free sample families

Install [Git](https://git-scm.com/downloads) and [Node.js 24 LTS](https://nodejs.org/) with npm. Open Terminal or PowerShell in the folder where you want to keep APNA.

```sh
git clone https://github.com/rupakbera21/apna.git
cd apna
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) in a recent browser. If that port is busy, use the **Local** address printed by Next.js. Keep the terminal open while you explore.

**Check your setup without a key** in the Sharma demo. Choose **Take me home → Explore the Sharma family**. As Rohan, tap **Reply → Or type your note**, type “Dadi, can we talk on Sunday?” and review it. Look for **For Dadi** before you tap **Send only**. Return from Radio with **Back to Ghar → Family → Dadi**. You should see Rohan’s note in her simple view. You can also browse memories, preview calls and try Pihu’s typed shortcuts without an account, database or API key.

Without a key, Radio can display **Reviewed note · Text** and **Retry radio**. Your note is already in this demo tab. Generating new bulletins and spoken audio requires the next step.

### 2. Add live narration and transcription (optional)

Stop the server with **Ctrl+C**. If you don’t already have `.env.local`, copy [the example file](.env.example) once in the project root.

| Terminal | Command |
| --- | --- |
| Windows PowerShell | `Copy-Item .env.example .env.local` |
| macOS or Linux | `cp .env.example .env.local` |

1. Create a key in the [Sarvam dashboard](https://dashboard.sarvam.ai/). Replace the placeholder after `SARVAM_API_KEY=` in `.env.local`. Leave the other settings unchanged for now.
2. Restart with `npm run dev`. Visit `/api/health` on your local server. `"sarvamConfigured": true` means the server found a key. It does not verify access or credit balance.
3. On Ghar, choose **Listen in English → Play**. To test transcription, allow microphone access and record a short fictional update. Review the words before sharing.

> **Privacy and cost** · Live requests can consume credits. Sarvam may process and retain submitted audio, images or text. Use fictional material for testing. Never commit `.env.local` or put a secret in a `NEXT_PUBLIC_` variable.

### 3. Enable only the extras you need

<details>
<summary><strong>Continuous conversations with Pihu in Hindi or English</strong></summary>

Create a Voice Agent in Sarvam, configure its voice and greeting, and commit a version. Fill in these server-side values in `.env.local` using your own agent’s settings.

```dotenv
APNA_VOICE_AGENT_ENABLED=true
SARVAM_VOICE_AGENT_API_KEY=
SARVAM_VOICE_ORG_ID=
SARVAM_VOICE_WORKSPACE_ID=
SARVAM_VOICE_APP_ID=
SARVAM_VOICE_AGENT_VERSION=
```

Use the agent’s app ID and the integer version you committed. The Voice Agents key signs sessions. Keep the general Sarvam key for intent matching and Radio. Leave both private flags off.

Restart, open APNA on localhost and choose **Talk to Pihu → Start voice**. Allow microphone access, say “Open my memories”, then try **Mute** and **Stop**. Pihu’s conversation language is separate from Radio’s listening language.

For Vercel, start with a protected preview. Add the values above and set `APNA_VOICE_HOST` to its exact HTTPS hostname without scheme, port or path. Redeploy and use that domain. Configure authentication, rate limits and provider spending limits before granting wider access. The hostname check alone cannot control spending.

</details>

<details>
<summary><strong>Private family testing with Supabase</strong></summary>

Use a separate test project. Keep private features off in the public demo.

1. Apply all five [SQL migrations](supabase/migrations) in filename order using the Supabase SQL editor. Keep row-level security enabled.
2. Enable email authentication and configure the email template to send the sign-in code with `{{ .Token }}`.
3. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and the server-only `SUPABASE_SECRET_KEY` in `.env.local`. Remove the leading `#` on the secret key line.
4. Set `NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED=true` and `APNA_VOICE_AGENT_ENABLED=false`. Enable `APNA_PRIVATE_YAADEIN_ENABLED=true` only if you also want private memories.
5. Restart or rebuild. Test with two separate browser profiles and fictional notes. Verify the intended recipient can open a private reply and an unrelated account cannot.

</details>

<details>
<summary><strong>Demo settings and Content Studio</strong></summary>

- `APNA_DEMO_FAMILIES_ENABLED` and `APNA_DEMO_ONBOARDING_ENABLED` default to `true`. Set either to `false` before building to hide the family picker or custom demo creation respectively.
- Leave `APNA_STUDIO_ENABLED=false` for the manual Content Studio workflow. The paid API path is restricted to trusted local testing with a Sarvam key. Only enable it with permission to process the clip.

</details>

## How APNA uses Sarvam

| Task | Service |
| --- | --- |
| Transcribe spoken notes and dictation | Saaras (`saaras:v4`) and Dictate (`dictate-v1`) |
| Translate updates and prepare a bulletin from the source notes | Mayura (`mayura:v1`) and Sarvam 105B (`sarvam-105b`) |
| Narrate updates aloud | Bulbul (`bulbul:v4-flash`) |
| Find a follow-up question or flag sensitive topics to skip | Prism (`sarvam-prism`) |
| Read documents and suggest a story for a photo | Document AI and Gemma 4 vision through Token Factory |
| Guide hands-free navigation | Sarvam Voice Agents |
| Prepare a weekly briefing or dub a clip | Cowork and Content Studio through the review steps above |

## Troubleshooting

| What you see | What to check |
| --- | --- |
| Microphone unavailable | Open localhost or HTTPS, allow microphone access in the browser and check the OS permission. Use **Or type** meanwhile. |
| Radio won’t play | Check the general key, account credits and model access. Restart after editing `.env.local`. |
| Typed Pihu works but continuous voice is unavailable | Check the separate Voice Agents credentials, version, feature flag and hostname. Use Hindi or English. |
| Changes don’t appear after deployment | Set variables in the correct deployment environment and rebuild. Public flags are included at build time. |

## Developer checks

Stop the development server before building. From the project root, run these commands in order.

```sh
npm run typecheck
npm run lint
npm test -- --no-file-parallelism
npm run build
npm start
```

For a mobile layout check, keep the server running. In another terminal, install `playwright-core` with `npm install --no-save --package-lock=false playwright-core`. Use the standalone Node scripts directly. The `npm run e2e` script does not run these standalone checks. Set `APNA_BASE_URL` to `http://127.0.0.1:3000` (adjust the port if needed) and `CHROME_PATH` to your Chrome or Chromium executable. Run `node tests/e2e/day5-3-polish.mjs`. It checks all three homes and elder views with simulated API responses. Test real audio separately.

See [browser tests](tests/e2e) and [engineering notes](docs/HANDOFF.md) for more coverage.

---

Built for **Sarvam Year-End Hackathon 2026 · Track 06 — Call Family More**.
