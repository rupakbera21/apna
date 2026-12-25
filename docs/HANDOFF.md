# APNA — Session Handoff

## Date & Session
- **Date:** Dec 25, 2026 (Asia/Kolkata) — Day 1 Kickoff
- **Primary tool:** Antigravity
- **Workspace:** `c:/Users/RUPAK/Desktop/Sarvam-Hackathon/apna` (sibling to `APNA-Kit/` and `assets/`, kept outside the repo)
- **Branch:** `main`
- **Remote:** `https://github.com/rupakbera21/apna.git` (`origin`, tracking `main`)

## Completed Flow (Day 1)
1. Scaffolded Next.js 15 App Router + TypeScript strict + Vitest + ESLint + Zod + Lucide (`package-lock.json` committed).
2. Integrated **exact approved official APNA brand assets** from parent `assets/`:
   - `public/brand/apna-logo.svg` (header / light surfaces)
   - `public/brand/apna-logo-light.svg` (dark surfaces)
   - `public/brand/icon-192.png`, `public/brand/icon-512.png` (manifest icons)
   - `src/app/favicon.ico`, `src/app/icon.svg`, `src/app/apple-icon.png` (browser & iOS icons)
3. Built the approved visual system matching `01-Ghar.png`, `04-Record.png`, `05-Review.png`, `06-Dadi.png`, `07-Radio.png`:
   - Warm ivory `#FFFAF1`, ink `#203C32`, deep green `#165846`, terracotta `#B33C20`, sunlight `#FFDB94`
   - Self-hosted Fraunces, DM Sans, and Noto Sans Devanagari via `next/font/google`
   - Original flat vintage transistor SVG illustration & circular illustrated family portraits
   - 5-tab bottom nav (`Ghar`, `Yaadein`, prominent mic, `Calls`, `Family`), hidden during record/review/playback
4. Implemented server-only Sarvam AI API adapters & route handlers:
   - `POST /api/notes/transcribe` → `saaras:v4` (`src/lib/server/sarvam/transcribe.ts`)
   - `POST /api/edition` → `sarvam-105b` (`src/lib/server/sarvam/edition.ts`) with Zod validation & source-ID grounding check
   - `POST /api/narrate` → `bulbul:v4-flash` (`src/lib/server/sarvam/narrate.ts`) returning playable WAV audio
   - `GET /api/health` → safe configuration boolean & model IDs (never exposes secret values)
5. Implemented full Day 1 vertical flow UI:
   - `Ghar` (today's edition hero, Adhuri baat prompt, Ghar se recent notes)
   - `Record` (`MediaRecorder`, 30s cap, real level meter, denied-mic text/sample fallback)
   - `Review` (actual clip replay, editable transcript with edit label, certainty callout, retry transcription)
   - `Radio` (play/pause/replay, progress bar, original voice toggle, language switch, text fallback)
   - `Dadi` Simple view preview (`नमस्ते दादी`, 3 large Hindi actions) via Family role switch in sandbox

## File Map
- `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`
- `src/app/api/health/route.ts`
- `src/app/api/notes/transcribe/route.ts`
- `src/app/api/edition/route.ts`
- `src/app/api/narrate/route.ts`
- `src/components/BrandLogo.tsx`, `FamilyAvatar.tsx`, `TransistorHero.tsx`, `WaveformBars.tsx`, `BottomNav.tsx`
- `src/features/ApnaApp.tsx`, `RecordView.tsx`, `ReviewView.tsx`, `RadioView.tsx`
- `src/lib/contracts.ts`, `sample-data.ts`, `audio.ts`
- `src/lib/server/sarvam/client.ts`, `transcribe.ts`, `edition.ts`, `narrate.ts`
- `tests/sarvam-contracts.test.ts`

## Environment Variables (Names Only)
- `SARVAM_API_KEY` — **CONFIGURED** locally in ignored `apna/.env.local` (never committed or logged)
- `NEXT_PUBLIC_SUPABASE_URL` — pending Day 2
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — pending Day 2

## Migrations
- None applied yet (Day 1 uses tab-scoped Sharma family sandbox mode; Supabase migrations planned for Day 2).

## Day 1 UI/UX Refinement (Apple-Inspired Polish)
- **Design tokens (`src/app/globals.css`):** Centralized spacing scale (`4/8/12/16/20/24/32 px`), radii (`12/16/20/26/999 px`), subtle warm shadows, hairline separators, frosted ivory bottom nav (`rgba(255, 250, 241, 0.86)` + `backdrop-filter: blur(18px)`), spring tactile micro-interactions (`150–320 ms`), tabular numeric timers, `prefers-reduced-motion` support, and 320px/768px/1280px responsive rules.
- **Brand preservation:** Exact palette (`#FFFAF1`, `#203C32`, `#165846`, `#B33C20`, `#FFDB94`), official `apna-logo.svg` / `apna-logo-light.svg`, `TransistorHero`, and typography (`Fraunces`, `DM Sans`, `Noto Sans Devanagari`) preserved unchanged.
- **Family avatars (`src/components/FamilyAvatar.tsx`):** Upgraded to original soft-3D shaded vector portraits (radial clay lighting, blush warmth, specular eye highlights, hair sheen, Dadi's round glasses & bindi, Anjali's earrings, Papa's silver temples & moustache). Built-in hook also supports future drop-in raster 3D PNGs in `public/avatars/{rohan,dadi,anjali,papa}.png` with automatic vector fallback. *(Note: AI raster generation via `gemini-nano-banana-3` returned HTTP 503 capacity unavailable during this session, so original local dimensional SVG portraits were shipped instead.)*
- **Screen refinements:**
  - `Ghar`: tighter greeting hierarchy, elevated deep green radio hero with sunlight tactile button, Apple Messages-inspired `Ghar se` rows with right-aligned timestamps & inset hairline dividers.
  - `Record`: Voice Memos-inspired pulse ring (only while recording), tabular live timer, subtle transcribing shimmer.
  - `Review`: clean `.apna-clip-card` audio replay container and refined focus rings.
  - `Radio`: subtle elevated sunlight radio card, refined play/replay circles, generating-voice shimmer.
- **Sarvam backend:** Untouched — all 3 live integrations (`saaras:v4`, `sarvam-105b`, `bulbul:v4-flash`) preserved cleanly.

## Day 1 UI/UX Refinement V2 (Motion & Interaction Design)
- **Zero extra dependencies:** Pure 60fps CSS `transform`/`opacity` choreography + React state.
- **Signature cold-launch splash (`src/components/SplashScreen.tsx`):** Plays once per tab session (`sessionStorage`), official unmodified `apna-logo.svg` fade/scale, terracotta animated voice bars, tagline *"Ghar ki awaaz, jahaan bhi ho."*, auto-dismisses at ~1.35s or immediately on tap/Enter/Space/Escape. No audio, no spinner, no white flash.
- **Choreographed Ghar entrance:** Staggered `12px` upward settle across header → greeting → radio hero → Adhuri baat → Ghar se on first mount only (never replayed on return).
- **Fluid directional screen transitions:** Forward slide-right (`apna-trans-forward`), back slide-left (`apna-trans-back`), bottom-up record sheet (`apna-trans-sheet`), subtle tab crossfade (`apna-trans-tab`).
- **Dynamic BottomNav (`src/components/BottomNav.tsx`):** Gliding terracotta active-tab indicator bar (`translateX` spring transition), selected icon spring scale, frosted ivory surface.
- **Radio playback-linked motion (`TransistorHero.tsx` + `RadioView.tsx`):** Subtle signal-arc breathing **strictly during active audio playback** (settles immediately on pause/end), warm completion state, branded `<ProcessingWave />` while generating voice.
- **Immersive Record & Review:** Real-time audio-reactive waveform + expanding pulse ring only while recording; `<ProcessingWave />` during actual Saaras transcription & Sarvam 105B edition build; checkmark `<ToastNotice />` after sharing.
- **Consumer Empty States:** Warm, zero-jargon `Yaadein` empty state (*"Some voices deserve to stay forever."*) and grounded `Calls` question view with honest dialler preview.
- **Balanced Desktop Layout (`>= 960px`):** Centered 2-column layout pairing the primary app surface with a quiet Sharma family companion rail (no stretched mobile UI, no lonely phone mockup).
- **Accessibility:** Full `prefers-reduced-motion: reduce` support disables animations cleanly across splash, entrances, transitions, signal arcs, loaders, and toasts.

## Day 1 — 25 December 2026
### UI Refinement V3 — Premium Interaction Enhancements
- **Checkpoint before V3:** `1ab39b2` (`chore(ui): checkpoint soft breathing splash screen on every reload`).
- **All 8 upgrades implemented (zero new dependencies, Sarvam backend untouched):**
  1. **Time-aware greetings (`src/lib/sample-data.ts`):** `getTimeAwareGreeting()` uses local device time and actual member names in both English (`Good morning/afternoon/evening`) and Hindi (`सुप्रभात/नमस्ते/शुभ संध्या`).
  2. **3D Memoji-inspired portraits (`src/components/FamilyAvatar.tsx`):** Soft-3D dimensional local SVG portraits active as fallback; drop-in raster PNG hook ready at `public/avatars/{rohan,dadi,anjali,papa}.png`. *(Pending asset: AI raster generation via `gemini-nano-banana-3` returned HTTP 503 capacity unavailable.)*
  3. **Persistent shared-audio Mini-Player (`src/components/MiniPlayer.tsx` + `ApnaApp.tsx`):** Single shared `<audio>` instance owned at app root (no duplicate audio elements), preserves playback position across tabs, expands back to full Radio, and **immediately pauses when entering Record**.
  4. **Seekable audio scrubber (`src/features/RadioView.tsx`):** Accessible `<input type="range">` scrubber with live filled track, hover/active thumb, accurate `tabular-nums` timestamps, and keyboard seeking.
  5. **Contextual Radio hero subtitle (`src/features/ApnaApp.tsx`):** Displays actual `edition.headline` / `latestNote.summaryLine` on the Ghar Family Radio card without fabricating facts.
  6. **Reusable iOS-style Bottom Sheet (`src/components/BottomSheet.tsx`):** Backdrop fade, spring slide-up, drag-handle pill, backdrop & `Escape` dismissal, focus restoration. Wired for safe **Call Preview** (never dials) and **Reset sample family confirmation**.
  7. **Desktop Rail latest transcript (`src/features/ApnaApp.tsx`):** Shows latest family note speaker, timestamp, language, and quoted transcript beside the primary app view on `>= 960px` screens.
  8. **Keyboard shortcuts & accessibility:** `Space` toggles Play/Pause on Radio (never hijacking inputs/textareas/buttons), `Escape` closes sheets or navigates back from Record/Review/Radio, polite `aria-live` status announcements, tactile press states, and full `prefers-reduced-motion: reduce` support.

## 25 December 2026 — Day 1
### Final UI/UX Refinement V4 — Design Freeze
**Visual design system is now FROZEN.** Future screens (Day 2–5) must inherit the established tokens, components, and interaction patterns below without cosmetic redesigns.

- **Consolidated V1 → V4 summary:**
  - **V1 (Apple-inspired visual refinement, `748a2d6`):** Exact palette (`#FFFAF1`, `#203C32`, `#165846`, `#B33C20`, `#FFDB94`), spacing scale, radii, subtle shadows, frosted bottom nav, soft-3D local SVG avatars (drop-in PNG hook at `public/avatars/`).
  - **V2 (Motion & interaction design, `da45343` + `1ab39b2`):** Soft, slow breathing cold-launch splash (`SplashScreen.tsx`, runs on every reload, tap/key dismissible), choreographed first-load Ghar entrance, directional screen transitions, gliding bottom-nav indicator, playback-linked radio signal arcs, branded `<ProcessingWave />`, checkmark `<ToastNotice />`, zero-jargon empty states, balanced 2-column desktop rail.
  - **V3 (Navigation & audio experience, `ff59a40`):** Time-aware EN/HI greetings (`getTimeAwareGreeting`), single shared `<audio>` instance + persistent `<MiniPlayer />` (pauses immediately on Record), real seekable range scrubber, contextual hero subtitle, reusable `<BottomSheet />`, desktop rail latest transcript, `Space`/`Esc` shortcuts + `aria-live` announcements.
  - **V4 (Final interaction & accessibility polish):**
    1. Live `Listen` button transforms to `Playing…` + 3 mini dancing bars during real playback (consistent width).
    2. Subtle warm amber ambient radial glow behind radio card strictly during playback (calm when idle).
    3. Non-destructive mobile pull-to-refresh on Ghar using APNA waveform indicator (refreshes `/api/health`; preserves playback, drafts & state).
    4. Dadi Reading Mode (`A / A+` toggle persisted in `localStorage`) with generous Hindi typography and larger touch targets.
    5. Swipe-to-dismiss gesture on `BottomSheet.tsx` (drag handle, spring-back, backdrop/close/`Esc` preserved).
    6. Voice source & language indicator pill above Radio transcript accurately distinguishing `Original voice · <Speaker>` from `<Language> edition · Bulbul` and text preview.
- **Schedule unchanged:** Dec 26 Antigravity Day 2 → Dec 27 Antigravity Day 3 & GitHub handover → Dec 28 Codex Day 4 → Dec 29 Codex Day 5.

## Verification Results
- `npm run typecheck`: PASS
- `npm run lint`: PASS (0 errors)
- `npm run test`: PASS (7/7 deterministic unit tests)
- `npm run build`: PASS (compiled cleanly, 11/11 static pages generated, 4 dynamic API routes, `/icon.svg` & `/apple-icon.png` emitted)
- **Live Sarvam API round-trip test:** **PASS (all 3 core models verified live)**
  - `GET /api/health` → `200 OK` (`sarvamConfigured: true`)
  - `POST /api/edition` (`sarvam-105b`) → `200 OK` (`certainty: "tentative"`, `sourceIds: ["note-smoke-1"]`, Devanagari Hindi `spokenScript`)
  - `POST /api/narrate` (`bulbul:v4-flash`, `kavya_hi_conversational`) → `200 OK` (`411,200` bytes real `RIFF`/WAV audio)
  - `POST /api/notes/transcribe` (`saaras:v4`) → `200 OK` (word-for-word Hindi transcription of the generated WAV audio)

## Pending / Blockers
1. **Deployment:** Not deployed to Vercel yet (planned once target URL & env vars are authorized).
2. **Supabase persistence:** Pending Day 2 (currently using tab-scoped Sharma family sandbox mode).
3. **Minor polish for Day 2:** Add `mayura:v1` dedicated translation bridge so `headline` is always pure Devanagari Hindi (observed slight mixed script `"रohan"` in the first live smoke test).

## Next Three Tasks (Day 2 · Dec 26)
1. Add `SARVAM_API_KEY` in `.env.local` and verify a fresh live English recording → Hindi edition (`mayura:v1` language bridge) → Bulbul spoken playback → Dadi reply.
2. Complete Dadi's dedicated reply flow (`08-Reply.png`) and consent-gated save (`09-Save.png`).
3. Connect isolated Supabase persistence (or retain explicit disposable sandbox if cloud setup is deferred) and run Playwright visual/flow checks at 320, 390, 430, and 1280 px.
