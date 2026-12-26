<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/brand/apna-logo-light.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./public/brand/apna-logo.svg" />
    <img alt="APNA" src="./public/brand/apna-logo.svg" width="180" />
  </picture>
</p>

*Ghar ki awaaz, jahaan bhi ho.*

**Live Demo:** https://apna-home-radio.vercel.app *(no login required)*

---

## About APNA

**APNA** is a private family voice companion built for **Sarvam Year-End Hackathon 2026 (Track 06: Call Family More)**.

When families live in different cities, small everyday updates get lost and phone calls feel harder to start. APNA helps loved ones stay close across languages — share a short voice note, hear updates in your own language as a calm family bulletin, keep the speaker's real voice playable, make listening effortless for elders, and carry one grounded question into your next real phone call.

---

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
- **Multilingual Family Radio:** Automatically translates cross-language notes via **Mayura (`mayura:v1`)** before generating a grounded summary with **Sarvam 105B (`sarvam-105b`)** in English (`en-IN`) or natural Devanagari Hindi (`hi-IN`).
- **Spoken Narration & Original Voice Toggle:** Play natural **Bulbul (`bulbul:v4-flash`)** WAV audio with a seekable scrubber and persistent mini-player, or switch back to the speaker's real recorded clip anytime.
- **Dadi Simple View (`A / A+`):** Large, high-contrast Hindi interface (`खबरें सुनें`, `जवाब भेजें`, `रोहन को फ़ोन करें`) with a persistent text-size toggle for elderly users.
- **Safe Call Preview & Adhuri baat Assistant:** Surfaces a grounded question from the latest note or Yaadein memory (`Take to Calls`), runs **Sarvam Prism (`sarvam-prism`)** follow-up analysis on demand with approved-text disclosure, pre-fills validated IST reminder proposals (with explicit confirm, reschedule, `We spoke`, `Undo`, and privacy-safe RFC 5545 `.ics` export), and previews the phone handoff without ever dialling automatically. *(Live Voice Agents are deferred; `Voice guide` provides honest tap shortcuts.)*

*Demo scope: Notes and recordings live in the current browser tab only (cleared on reload) and reset cleanly per session.*

---

## How to Use

1. Open **Ghar** and tap the center **red mic button**.
2. Record a short voice note (or type/pick a sample).
3. Review the transcript, pick the recipient (e.g. **Dadi**), and tap **Share & open radio**.
4. Switch between **English / हिन्दी**, tap **Play** for spoken narration, or tap **Listen to original voice**.
5. Open **Yaadein → Dadi’s mango pickle → Take to Calls** to carry the grounded question into **Adhuri baat**, run **Find a follow-up (Sarvam Prism)**, and confirm a reminder with optional `.ics` export.
6. Open **Family → Dadi** to try the simplified Hindi view (`A / A+`).

---

## Environment Variables

| Variable | Required | Notes |
| --- | :---: | --- |
| `SARVAM_API_KEY` | Yes | Server-only key for Sarvam AI (`https://api.sarvam.ai`) |
| `APNA_VOICE_AGENT_ENABLED` | Optional | Set `true` only when configuring Voice Agents |
| `SARVAM_VOICE_AGENT_API_KEY` | Optional | Server-only key for optional Voice Agents proxy |
| `SARVAM_VOICE_ORG_ID` | Optional | Server-only org ID for optional Voice Agents |
| `SARVAM_VOICE_WORKSPACE_ID` | Optional | Server-only workspace ID for optional Voice Agents |
| `SARVAM_VOICE_APP_ID` | Optional | Server-only app ID for optional Voice Agents |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional | Reserved for persistent family storage |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Optional | Reserved for persistent family storage |
| `SUPABASE_SECRET_KEY` | Optional | Server-only; never prefix with `NEXT_PUBLIC_` |

---

## Sarvam AI Models Used

| Product | Model | Purpose |
| --- | --- | --- |
| **Saaras** | `saaras:v4` | Speech-to-text (`/api/notes/transcribe`) |
| **Mayura** | `mayura:v1` | EN ↔ HI translation (`/api/edition`) |
| **Sarvam 105B** | `sarvam-105b` | Grounded radio summary (`/api/edition`) |
| **Bulbul** | `bulbul:v4-flash` | Spoken WAV narration (`/api/narrate`) |
| **Prism** | `sarvam-prism` | Follow-up intent & sensitivity decision (`/api/assistant/follow-up`) |
| **Voice Agents** | `@sarvam/voice-agents-sdk@0.0.42` | Optional Voice guide proxy *(live proof pending; off by default)* |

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
