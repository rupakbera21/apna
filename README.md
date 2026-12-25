# APNA

*Ghar ki awaaz, jahaan bhi ho.*

**Sarvam Year-End Hackathon 2026 · Track 06: Call Family More**

**Live Production Demo:** https://apna-home-radio.vercel.app *(signed-out public HTTPS access verified — no login required)*

APNA helps family members living apart hear a brief update in their own language, keep a story in the original speaker's voice with permission, and carry one concrete question into their next real phone call.

---

## Day 1 Complete (25 December 2026) — Design Frozen

### 1. Core Vertical Flow
- **Ghar (Home):** Official APNA wordmark header, time-aware EN/HI greeting (`Good morning/afternoon/evening` & `सुप्रभात / नमस्ते / शुभ संध्या`), elevated Family Radio centerpiece card with contextual subtitle, ambient playback glow & live `Playing…` state, `Adhuri baat` prompt row, Apple Messages-style `Ghar se` notes, and frosted 5-tab bottom navigation (`Ghar | Yaadein | Record | Calls | Family`) with gliding active indicator.
- **Record:** Apple Voice Memos-inspired bottom-up sheet using real `MediaRecorder` capture (tap to start/stop, 30 s cap, live audio-reactive waveform & pulse ring), denied-mic fallback (type or labelled sample note), and branded processing waveform while transcribing.
- **Review & Share:** Original clip replay, editable transcript (marks edits separately from original speech), tentative-word callout (`might` / `not confirmed`), retry-only-transcription on failure, and animated checkmark confirmation toast.
- **Family Radio:** Single shared `<audio>` player across the app with persistent docked mini-player (automatically pauses when entering Record), real seekable range scrubber, playback-linked radio signal arcs, language switch (`en-IN` / `hi-IN`), original-voice toggle, and an accurate voice source pill (`Original voice · <Speaker>` vs `<Language> edition · Bulbul` vs text preview).
- **Dadi Simple View:** Large, calm Hindi actions (`खबरें सुनें`, `जवाब भेजें`, `रोहन को फ़ोन करें`) with an accessible **`A / A+` Reading Mode** toggle persisted in `localStorage`.
- **Signature Launch & Interaction Polish (V1–V4):**
  - Soft, slow, breathing cold-launch splash (`SplashScreen.tsx`) on every reload (tap/key dismissible immediately, no audio, no spinner).
  - Choreographed first-load `Ghar` entrance, directional screen transitions, swipe-to-dismiss reusable iOS-style `BottomSheet` (safe Call Preview & Reset confirmation).
  - Non-destructive mobile pull-to-refresh on `Ghar` (refreshes `/api/health`; preserves playback, drafts & preferences).
  - Balanced 2-column desktop layout (`>= 960px`) with Sharma family companion rail & latest transcript preview.
  - Global keyboard shortcuts (`Space` Play/Pause on Radio, `Escape` close sheet / navigate back), polite `aria-live` announcements, and full `prefers-reduced-motion` support.
  - Warm, zero-jargon consumer empty states for `Yaadein` and `Calls`.

### 2. Official Brand Assets
Preserved unchanged from the approved brand kit:
- `public/brand/apna-logo.svg` (header & light surfaces) and `public/brand/apna-logo-light.svg` (dark surfaces)
- `public/brand/icon-192.png`, `public/brand/icon-512.png`, and `public/manifest.webmanifest`
- `src/app/favicon.ico`, `src/app/icon.svg`, and `src/app/apple-icon.png`
- Soft-3D shaded local SVG family portraits in `src/components/FamilyAvatar.tsx` (with automatic drop-in raster hook for `public/avatars/{rohan,dadi,anjali,papa}.png`).

### 3. Live Verified Sarvam AI Integrations
All four core Sarvam models are implemented in server-only modules and verified live (`200 OK`):

| Product | Model ID | Route & Module | Purpose |
| --- | --- | --- | --- |
| **Saaras** | `saaras:v4` | `POST /api/notes/transcribe` (`src/lib/server/sarvam/transcribe.ts`) | Speech-to-text transcription |
| **Mayura** | `mayura:v1` | `POST /api/edition` (`src/lib/server/sarvam/translate.ts`) | Pre-edition EN↔HI translation (`modern-colloquial`, native Hindi script, speaker gender, >1,000-char safe chunking, same-language bypass) |
| **Sarvam 105B** | `sarvam-105b` | `POST /api/edition` (`src/lib/server/sarvam/edition.ts`) | Grounded structured radio edition (Zod-validated, source-ID checked, script integrity guard) |
| **Bulbul** | `bulbul:v4-flash` | `POST /api/narrate` (`src/lib/server/sarvam/narrate.ts`) | Natural spoken WAV narration (`hi-IN`: `kavya_hi_conversational`, `en-IN`: `simran_en_customer`, RIFF/WAVE verified) |

Safe server configuration probe: `GET /api/health` (returns boolean config status & model IDs only; never exposes secrets).

---

## Sample vs Real Features
- **Real:** Browser microphone capture, original clip replay, live Saaras transcription, Sarvam 105B grounded edition generation, Bulbul WAV narration, persistent shared audio player & seekable scrubber.
- **Sandbox / Tab-scoped (Day 1):** Sharma family state lives in the current browser tab until Supabase persistence is connected (Day 2). Call button opens a safe dialler preview bottom sheet and never dials a real number.

---

## Quick Start

```bash
npm install
cp .env.example .env.local
# Add SARVAM_API_KEY in .env.local (never commit it)
npm run dev
```

Open `http://localhost:3000`.

## Environment Variables
See `.env.example` (placeholders only):
- `SARVAM_API_KEY` — server-only key for `https://api.sarvam.ai`
- `NEXT_PUBLIC_SUPABASE_URL` — pending Day 2 persistence
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — pending Day 2 persistence

## Verification Checks

```bash
npm run typecheck   # PASS
npm run lint        # PASS (0 errors)
npm run test        # PASS (17/17 deterministic unit tests across 2 files)
npm run build       # PASS (11/11 static pages, 4 dynamic API routes)
```

## Security & Privacy
- API keys stay strictly server-side in gitignored `.env.local` (and Vercel Production env vars when deployed).
- Mutating API routes validate same-origin requests, enforce strict payload/file-size/speaker allowlists, apply `Cache-Control: private, no-store, max-age=0`, and use soft in-process rate limiting (pair with project-scoped Vercel Firewall rules for multi-instance public traffic).
- No personal audio or transcripts are logged by server handlers.
- APNA never records phone calls or initiates calls automatically.

## Development Schedule
- **Dec 25 (Day 1 · Done):** Core vertical flow, live 3-model Sarvam round-trip, V1–V4 UI/UX refinements & **Design Freeze**.
- **Dec 26 (Day 2 · Antigravity):** `mayura:v1` translation bridge, Dadi reply & save-consent flows, Supabase persistence, protected deployment.
- **Dec 27 (Day 3 · Antigravity):** Opt-in Virasat archive, search, Adhuri Baat call handoff, full regression matrix & GitHub handover.
- **Dec 28–29 (Days 4–5 · Codex Cloud):** Clean-install verification, polish, demo video, README & final submission checks.
