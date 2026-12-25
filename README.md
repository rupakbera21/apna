<a href="https://apna-home-radio.vercel.app/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/apna-logo-light.svg">
    <img src="public/brand/apna-logo.svg" width="154" alt="APNA">
  </picture>
</a>

# APNA · Family Radio

*Ghar ki awaaz, jahaan bhi ho.*

**[Open APNA on Vercel](https://apna-home-radio.vercel.app/)** · No sign-in required · Hindi and English

Sarvam Year-End Hackathon 2026 · Track 06 · Call Family More

> “Dadi, I might come home on Friday. My ticket isn’t confirmed yet. Can we make your mango pickle together?”

Rohan can leave that message in English. Dadi can hear the family news in Hindi, then record a reply. When they finally find time to call, they already have something to talk about.

## Try both sides in one browser tab

1. On **Ghar**, tap the centre microphone and choose **Use sample note**. To try speech recognition, record a short fictional update instead (up to 30 seconds). **Or type your note** works without microphone access.
2. Review the transcript, check who it is for and tap **Share & open radio**. Editing the transcript leaves the recording intact. If the radio is unavailable, **Retry radio** rebuilds the edition without adding a second note.
3. Switch to **हिन्दी**, wait for the edition and tap play. If the browser blocks playback after generation, tap play again. In the sample, listen for a possible visit and a ticket that is still unconfirmed. With a recording, you can also switch back to the original voice.
4. Return to **Ghar** and open **Family → Dadi**. Try **A+** for larger text, **खबरें सुनें** to open the Hindi radio, or **जवाब भेजें** to record a reply.
5. From Dadi’s home, tap **बाहर** to return to Rohan. Open **Calls** to preview a call with the other person on the selected note. An open question appears only when available. Send-only replies do not create a memory or follow-up prompt. The call button opens a preview. It never dials a number.

**Demo scope.** The Sharma family is fictional. The opening bulletin is a sample roundup. Each new edition uses only the selected note. All roles share one disposable tab, with the latest 12 added notes plus sample data. Role switching simulates delivery and provides no authentication or private access control. Reloading clears new notes, recordings and replies. Reading size is saved locally. Cross-device delivery and a saved **Yaadein** collection are still in development.

## How the radio works

The browser records audio with `MediaRecorder`. The Next.js server handles the four Sarvam integrations. A typed or sample note starts at transcript review.

| Step | Sarvam model | What it does |
| --- | --- | --- |
| [Transcribe](src/lib/server/sarvam/transcribe.ts) | Saaras · `saaras:v4` | Turns a microphone recording into an editable transcript through `/api/notes/transcribe`. |
| [Translate](src/lib/server/sarvam/translate.ts) | Mayura · `mayura:v1` | Translates notes into the listener’s language when needed. Same-language notes skip this step. |
| [Write the edition](src/lib/server/sarvam/edition.ts) | `sarvam-105b` | Creates a short script and a follow-up question through `/api/edition`. The server checks structure, script and source aliases, with one correction attempt for invalid model output. Check the reviewed transcript for exact facts. |
| [Narrate](src/lib/server/sarvam/narrate.ts) | Bulbul · `bulbul:v4-flash` | Produces Hindi or English WAV audio through `/api/narrate` when the listener presses play. |

To check routing, type “Papa, my interview moved from Monday to Wednesday.” Confirm Papa on review, switch languages, then open Calls. The call preview should show Papa and the edition should contain no sample story.

The [radio player](src/features/RadioView.tsx) labels generated narration separately from original recordings. A shared audio player keeps playback available across screens. Press **Space** on Radio to play or pause and **Escape** to go back or close a sheet.

## Run locally

Use Node.js 22 or newer, npm and a Sarvam API key with access to the models above.

```bash
git clone https://github.com/rupakbera21/apna.git
cd apna
npm ci
cp .env.example .env.local
```

Set `SARVAM_API_KEY` in `.env.local`, then run `npm run dev` and open [localhost:3000](http://localhost:3000). The Supabase placeholders in [`.env.example`](.env.example) are optional for this demo.

### Verify and deploy

```bash
npm run test
npm run typecheck
npm run lint
npm run build
```

On Vercel, import the repository as a Next.js project, set `SARVAM_API_KEY` as a server-side environment variable and deploy. Use HTTPS for microphone access. [The health endpoint](https://apna-home-radio.vercel.app/api/health) reports key configuration and model IDs. To check live model access, record a note and play it in the other language.

## Privacy and safeguards

- Use fictional updates in the public demo. Recordings submitted for transcription and text used for translation, summarisation or narration are sent to Sarvam for processing.
- Keep the API key out of client code and version control. The [server handlers](src/app/api) apply origin checks, input limits and private, no-store responses.
- Rate limits are per server process. Use a shared limit or Vercel Firewall rules before opening the demo to heavier traffic.
