# APNA

*Ghar ki awaaz, jahaan bhi ho.*

**Sarvam Year-End Hackathon 2026 · Track 06: Call Family More**

APNA helps family members living apart hear a brief update in their own language, keep a story in the original speaker's voice with permission, and carry one concrete question into their next real phone call.

## What Works Today (Day 1 · Dec 25, 2026)

- **Ghar home screen** matching the approved warm ivory/green/terracotta visual system with the official APNA brand logo, vintage transistor radio hero, Adhuri baat prompt row, recent family notes, and 5-tab bottom navigation.
- **Record (`MediaRecorder`)** with tap-to-start/stop, 30-second cap, live audio level bars, denied-mic fallback (type or labelled sample), and server-side **Saaras (`saaras:v4`)** transcription (`POST /api/notes/transcribe`).
- **Review & Share** with original clip playback, editable transcript (clearly marking edits from original speech), tentative-word callout (`"might"`, `"not confirmed"`), and retry-on-failure draft preservation.
- **Family Radio** powered by **Sarvam 105B (`sarvam-105b`)** structured editions (`POST /api/edition`) and **Bulbul (`bulbul:v4-flash`)** audio playback (`POST /api/narrate`), plus original-voice toggle and text fallback when API keys are absent.
- **Dadi Simple view preview** (`नमस्ते दादी`, three large Hindi actions) accessible from the Family tab in the isolated Sharma family sandbox.

## Sample vs Real Features

- **Real:** Browser microphone capture, audio replay, `/api/notes/transcribe` (`saaras:v4`), `/api/edition` (`sarvam-105b`), `/api/narrate` (`bulbul:v4-flash`).
- **Sample / Tab-scoped (Day 1):** Sharma family household state lives in the current browser tab until Supabase persistence is connected (Day 2). Call button shows an honest dialler preview with no real phone number.

## Quick Start

```bash
npm install
cp .env.example .env.local
# Add SARVAM_API_KEY in .env.local (never commit it)
npm run dev
```

Open http://localhost:3000.

## Environment Variables

See `.env.example`:

- `SARVAM_API_KEY` — server-only key for `https://api.sarvam.ai`
- `NEXT_PUBLIC_SUPABASE_URL` — optional on Day 1 (Day 2 persistence)
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — optional on Day 1 (Day 2 persistence)

## Sarvam AI Products Used

| Product | Model ID | File |
| --- | --- | --- |
| Speech to Text | `saaras:v4` | `src/lib/server/sarvam/transcribe.ts` |
| Chat Completions | `sarvam-105b` | `src/lib/server/sarvam/edition.ts` |
| Text to Speech | `bulbul:v4-flash` | `src/lib/server/sarvam/narrate.ts` |

## Checks

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

## Privacy & Brand Assets

- API keys stay server-side in ignored `.env.local`.
- Official APNA brand assets live in `public/brand/` and `src/app/` (`favicon.ico`, `icon.svg`, `apple-icon.png`).
- No personal audio or transcripts are logged by server handlers.
