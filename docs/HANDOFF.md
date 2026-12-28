# APNA — Session Handoff

## APNA family narration v4 · local review

The sender is identified by the demo family and the member slot together. The Chatterjee and Iyer homes reuse the two Sharma member slots. Only the demo family alias goes to the APNA narration endpoint. Sarvam receives the resolved speaker, language, text and synthesis settings. The alias and slot stay inside APNA. Private households retain the original selection path.

| Sender | Default demo listening language for this check | Bulbul v4 Flash preset to audition |
| --- | --- | --- |
| Dadi | English | aparna_en_companion |
| Rohan | Hindi | aditya_hi_conversational |
| Anjali | English | roopa_en_conversational |
| Papa | English | shubh_en_narration_gentle |
| Mili | Bengali | roopa_bn_conversational |
| Ma | Bengali | shalini_hi_companion (cross-language) |
| Kavin | Tamil | gokul_ta_narration |
| Paati | Tamil | meenakshi_ta_narration |

Individual opening notes have their own first-person scripts and one source. Mixed editions and suggested call questions use the radio narrator. The demo never clones a real family member's voice. The profile table in src/lib/voice-profiles.ts is authoritative for each target language.

Review the [Sarvam catalog](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/voices) before changing speaker IDs. Test offline with tests/voice-profiles.test.ts, tests/ghar.test.ts and tests/e2e/day4-1-ghar.mjs. The browser test plays a generated silent WAV and checks the request for every sender. It cannot assess accent, age or warmth. Listen to the eight fictional updates on a matching frontend and server before calling the voices live-verified. Check that Rohan's visit remains tentative and no time is added for Mili's tea or Kavin's rehearsal.


## Day 3.2B · Family-specific contacts, scoped voice fallback & elder navigation · 27 December 2026 IST · feature/day3-2-family-stories

Targeted QA remediation on draft PR #10 (`4e76a99` → current HEAD). Zero paid calls, zero real mic use, zero changes to `.env.local`, Supabase, Vercel settings, or production. Private flags and Voice Agents remain OFF for public builds.

### Root Causes Fixed
1. **User-created memory → call target (`src/features/ApnaApp.tsx`):**
   - Replaced `Object.values(SHARMA_MEMBERS)` in `YaadeinDetailView` `contactOptions` with `activeDemoMemberIds.filter(id => id !== activeActor).map(id => activeDemoMembers[id])`.
   - Hardened `onTakeToCalls` so an explicit invalid or foreign `chosenId` fails closed instead of falling back to another member.
2. **Saathi model fallback & true Sharma-Dadi identity (`src/lib/voice-intent.ts`, `src/lib/voice-navigation.ts`, `src/features/VoiceGuideSheet.tsx`, `src/features/ApnaApp.tsx`):**
   - Exported `buildScopedAliases` from `voice-intent.ts` and passed `VoiceNavScope` (`members`, `allowedMemberIds`, `memberAliases`) through `singleContact` and `asNavigation` across `CALL_PREVIEW`, `PLAY_UPDATE`, `PLAY_CURRENT`, `OPEN_CONTACT`, and `OPEN_MESSAGE`.
   - Separated true Sharma-Dadi check (`activeDemoFamilyId === SANDBOX_FAMILY_ID && activeActor === "dadi"`) from layout `simpleView` and passed `isSharmaDadi` to `VoiceGuideSheet` and `SaathiPersistentStrip` so Ma/Paati are never addressed as दादी.
3. **Household `RecordView` sample prompt (`src/features/ApnaApp.tsx`):**
   - Supplied active household/viewer/reply-aware `samplePrompt` to `<RecordView />` instead of falling back to `REFERENCE_ROHAN_NOTE` (mango pickle).
4. **Elder screen restoration & Tamil Paati header wrap (`src/features/ApnaApp.tsx`, `src/app/globals.css`):**
   - `switchDemoFamily` now restores `nextFam.members[nextActor]?.simpleView ? "dadi-home" : "ghar"` instead of unconditionally setting `"ghar"`.
   - Added `.apna-header-wrap` on the elder header so Tamil Paati's `வெளியே` (`Exit`) button never clips at 390px (`right=340px`).

### Verification (offline, `$0` API spend)
- `typecheck`: **PASS** (0 errors)
- `lint`: **PASS** (0 errors, **0 warnings**)
- `test --no-file-parallelism`: **19/19 files, 303/303 tests PASS** (incl. new red→green scoped `asNavigation` model-fallback test)
- Clean flag-OFF build (`298 kB` First Load JS): **PASS**
- All 6 public Playwright suites on final flag-OFF build (`127.0.0.1:3386`): `day3-2-family-stories.mjs`, `day3-1-multilingual.mjs`, `day2-4b-voice-agents.mjs`, `day2-4-assistant.mjs`, `day2-3-yaadein.mjs`, `day2-3b-regressions.mjs` — **ALL PASS**
- Live Sarvam audio proof for all three households and real mobile handset QA remain pending for the owner.

## Day 3.2A · Finish household routing on draft PR #10 · 27 December 2026 IST · feature/day3-2-family-stories

Targeted QA remediation on draft PR #10 (`fb31d64` → current HEAD). Zero paid calls, zero real mic use, zero changes to `.env.local`, Supabase, Vercel settings, or production. Private flags and Voice Agents remain OFF for public builds.

### Root Causes Fixed
1. **Household identity & send path (`RecordView.tsx`, `ReviewView.tsx`, `ApnaApp.tsx`):**
   - Passed active `familyName`, `members`, and `allowedMemberIds` through `RecordView` and `ReviewView` (recipient dropdown, Dictate names hint, suggestion, and disclosure).
   - Hardened `handleShareNote` to reject any recipient not in `activeDemoMemberIds` / `activeDemoMembers` (fail closed).
   - Removed implicit `SHARMA_MEMBERS` / `SANDBOX_FAMILY_ID` / `SANDBOX_FAMILY_NAME` fallbacks in `showEdition`, `changeActor`, `demoContact`, `replyToMember`, `editionSpeakerMember`, Ghar update rows, Family copy, and 1440px desktop rail.
   - `changeActor` now checks `activeDemoMemberIds.includes(actor)`, passes `activeDemoFamilyId` into `visibleNotes` / `selectEdition`, restores member `listeningLocale`, uses `activeDemoFamily.createOpeningEdition(...)` when empty, and routes via `member.simpleView`.
2. **Generalized elder view & Yaadein isolation (`ApnaApp.tsx`, `YaadeinView.tsx`):**
   - Replaced hardcoded Sharma/Dadi/Rohan elder screen with active member avatar, native Bengali/Tamil/Hindi/English greeting, `elder-family-switch`, localized `Listen` / `Reply` / `Call` / `Saathi` / `Calls` labels, and actual incoming author name (`Mili`/`Kavin`/`Rohan`).
   - Passed household-specific `familyName`, `storyArt`, `storyCaption`, and `showPickleSamples={activeDemoFamilyId === SANDBOX_FAMILY_ID}` to `YaadeinView`; passed `activeDemoFamilyId` to `YaadeinComposer`.
   - Fixed `selectedMemory` `Take to Calls` recipient validation to check `activeDemoMemberIds`.
3. **Scoped voice aliases, per-household media cleanup, picker sizing & scene motion (`voice-intent.ts`, `VoiceGuideSheet.tsx`, `CallsAssistantView.tsx`, `HomeScene.tsx`, `globals.css`):**
   - Scoped `matchContacts` and `resolveVoiceIntent` to `allowedMemberIds` + `memberAliases` (Bengali/Tamil/Hindi/English). Rejects absent `Papa`/`Dadi`/`Anjali` in Chatterjee/Iyer.
   - `confirmResetSampleData` now revokes only blob URLs belonging to the reset household's active notes instead of clearing all entries in `clips.current`.
   - Fixed `.apna-story-thumb` sizing so `56px` picker thumbnails fit cleanly inside their grid column.
   - Added subtle `.apna-jali-sweep` (Sharma) and `.apna-leaf-sway` (Iyer) animations alongside tea steam, all paused under `prefers-reduced-motion`.

### Verification (offline, `$0` API spend)
- `typecheck`: **PASS** (0 errors)
- `lint`: **PASS** (0 errors, **0 warnings**)
- `test --no-file-parallelism`: **19/19 files, 302/302 tests PASS** (incl. new red→green scoped voice alias test)
- Clean flag-OFF build (`298 kB` First Load JS): **PASS**
- All 7 public Playwright suites on final flag-OFF build (`127.0.0.1:3386`):
  - `day3-2-family-stories.mjs` (Run 1 & Run 2): **ALL PASS**
  - `day3-1-multilingual.mjs`, `day2-4b-voice-agents.mjs`, `day2-4-assistant.mjs`, `day2-3-yaadein.mjs`, `day2-3b-regressions.mjs`: **ALL PASS**
- Post-splash, `document.fonts.ready` screenshots inspected (`apna-day3-2-screenshots\01..07`).
- Live Sarvam audio proof for all three households and physical device QA remain pending for the owner.

## Day 3.2 · Three Families, Three Reasons to Call · 27 December 2026 IST · feature/day3-2-family-stories

Implemented in isolated worktree `apna-day3-2` branched from `origin/main` (`a6069ef87ad6fe00c6407aedefd343ecb98c9806`). Zero paid calls, zero real mic use, zero changes to `.env.local`, Supabase, Vercel settings, or production. Private flags and Voice Agents remain OFF for public builds.

### What Shipped
- **Typed three-household registry (`src/lib/demo-families.ts`):**
  - **Sharma (`sharma-sandbox`, default):** Jaipur ↔ Bengaluru · `hi-IN`/`en-IN` · mango pickle jar & handwritten recipe · `"दादी, मसाला कब डालना है?"` · target `dadi` (Dadi)
  - **Chatterjee (`chatterjee-sandbox`):** Kolkata ↔ Delhi · `bn-IN`/`en-IN` · balcony evening tea · `"মা, বৃহস্পতিবার কটা নাগাদ চা খাব?"` · target `dadi` (Ma)
  - **Iyer (`iyer-sandbox`):** Chennai ↔ Hyderabad · `ta-IN`/`en-IN` · folded school play programme · `"பாட்டி, முதல் வசனத்தை உங்களிடம் சொல்லிப் பார்க்கலாமா?"` · target `dadi` (Paati)
  - Includes all 3 × 11 locale opening bulletins (33 total), prepared replies (never auto-sent), `validateDemoRegistry()`, and server gate `isDemoFamiliesEnabled()` (`process.env.APNA_DEMO_FAMILIES_ENABLED !== "false"`).
- **Local SVG backdrops & story object art (`src/components/HomeScene.tsx`, `src/app/globals.css`):** Scoped `.apna-scene-sharma`, `.apna-scene-chatterjee`, and `.apna-scene-iyer` themes with `prefers-reduced-motion` support and zero external network assets.
- **Demo family switcher (`src/features/DemoFamilySheet.tsx`, `src/features/ApnaApp.tsx`):** Tappable kicker directly under the Ghar header (`data-testid="ghar-family-switch"`), Family tab switcher, unsent-draft Stay/Discard guard, per-family in-memory snapshot store, household-scoped `View as`, and `Reset this demo`.
- **Cross-family isolation fixes (`src/lib/selection.ts`, `src/features/ApnaApp.tsx`, `src/features/CallsAssistantView.tsx`):**
  - Scoped `visibleNotes`, `selectEdition`, and `suggestedRecipient` by `authorisedFamilyId` (fail closed for unknown/mismatched `familyId`).
  - `showEdition` uses explicit `isPrivateMode` instead of `source.familyId !== SANDBOX_FAMILY_ID` so Chatterjee and Iyer notes never enter private mode.
  - `CallsAssistantView` now receives active household `familyName`, `familyId`, and `members`, eliminating `Sharma family` / `Call Dadi` leaks on Chatterjee/Iyer Calls.
  - Truncated `evidenceQuote` cleanly on word boundaries instead of mid-word slices.
- **Tests (`tests/demo-families.test.ts`, `tests/e2e/day3-2-family-stories.mjs`, `tests/e2e/day2-3b-regressions.mjs`):** Added 6 unit tests and a full 3-family E2E suite; updated the `Reset this demo` locator in `day2-3b-regressions.mjs`.

### Verification (offline, zero paid calls)
- `npm run typecheck`: **PASS** (0 errors)
- `npm run lint`: **PASS** (0 errors, **0 warnings**)
- `npm run test -- --no-file-parallelism`: **19/19 files, 301/301 tests PASS**
- Clean offline flag-OFF build (`296 kB` First Load JS): **PASS**
- Public Playwright suites (`127.0.0.1:3386`): `day3-2-family-stories.mjs` (`1`–`7c`), `day2-3b-regressions.mjs`, `day2-4b-voice-agents.mjs`, `day3-1-multilingual.mjs`, `day2-4-assistant.mjs`, `day2-3-yaadein.mjs`: **ALL PASS**
- **Actual spend:** `$0`. Live Sarvam audio proof for all three households and physical device verification remain pending for the owner.

## Day 3.1 · Saathi V5 integration

Integrated Saathi V5 with multilingual Ghar. Speech stays Hindi or English independently of the app locale. Voice and tap use the same Radio edition selection. Live sessions require an explicit mic start. Hosted activation needs an exact host, a committed version and dedicated credentials. Private modes disable this integration. See README for setup. Offline browser checks simulate provider and mic. Real-device verification is still pending for this combined build.

## Day 3.1D · Capture locale sync & per-edition Radio picker scoping · 27 December 2026 IST · feature/day3-1-multilingual-apna

Applied the Day 3.1D candidate patch cleanly on `6ae8e3a` in draft PR #8 (`feature/day3-1-multilingual-apna`). Zero paid calls, zero real mic use, zero changes to `.env.local`, Supabase, Vercel settings, PR #7, `feature/saathi-v5`, or production.

### What Fixed (`src/features/ApnaApp.tsx`)
- **Recorder capture locale sync & `"auto"` preservation:**
  - Widened `demoCaptureLocale` to `SupportedLocale | "auto" | null` so explicit `"auto"` preferences survive listening-only changes.
  - Updated `selectAppLanguage` to set `demoCaptureLocale(next)` alongside `demoDisplayLocale` and `demoListeningLocale`.
  - Updated `confirmResetSampleData` to clear `demoCaptureLocale(null)` even when already on Rohan.
  - Resolved `RecordView` member locale as `demoCaptureLocale === "auto" ? activeDisplayLocale : (demoCaptureLocale ?? activeDisplayLocale)`.
- **Per-edition Radio picker scoping:**
  - Removed shared `radioOverrideLocale` state and derived `const radioItemLocale = pendingLanguage ?? edition.languageCode` directly from the active edition.
  - A temporary language choice on one item can no longer bleed into another item's picker, and `"Use as my default"` is hidden while `pendingLanguage` or `retryLanguage` is active so failed/in-flight targets are never saved.

### Verification (offline, zero paid calls)
- `npm run typecheck`: **PASS** (0 errors)
- `npm run lint`: **PASS** (0 errors, **0 warnings**)
- `npm run test`: **16/16 files, 206/206 tests PASS**
- `git diff --check`: **PASS**
- Clean offline flag-OFF build (`266 kB` First Load JS): **PASS**
- Public Playwright suites (`127.0.0.1:3384`): `day3-1-multilingual.mjs`, `day2-3-yaadein.mjs`, `day2-3b-regressions.mjs`, `day2-4-assistant.mjs`: **ALL PASS**
- Clean offline flag-ON build (`266 kB` First Load JS) & private regressions (`127.0.0.1:3385`): `day2-2g-receiver.mjs` (`1`–`7`), `day2-2h-regressions.mjs`: **ALL PASS**
- **Actual spend:** `$0`. Live Sarvam audio QA and native-speaker review remain pending for the owner. Keep PR #8 in draft.

## Day 3.1C · Per-note author isolation, Radio override isolation & zero lint warnings · 27 December 2026 IST · feature/day3-1-multilingual-apna

Narrow correctness pass on draft PR #8 (`feature/day3-1-multilingual-apna`, base `12d04a3`). Zero paid calls, zero real mic use, zero changes to `.env.local`, Supabase, Vercel settings, PR #7, `feature/saathi-v5`, or production.

### What Fixed
- **Aggregate bulletin isolation (`src/features/ApnaApp.tsx`):**
  - Restricted `createLocalizedSampleEdition(target)` strictly to the unmodified `note-sample-rohan` seed note when viewed by `rohan` or `dadi` (who are authorized to see all 3 seed notes).
  - Individual notes (Papa, Anjali, Anjali's view, and any user-approved note started from `"Use sample note"`) always preserve their exact author, text, source ID, audience, and reply parent.
  - `handleShareNote` now sets `isSample: false` on every user-approved demo note.
- **Per-item Radio language override & capture isolation (`src/features/ApnaApp.tsx`):**
  - Separated `radioOverrideLocale` from `demoDisplayLocale`, `demoListeningLocale`, and `demoCaptureLocale`.
  - Fixed `LanguageSheet` in `radio` mode so it **never** falls through to `selectAppLanguage(next)` when `latestNote` is absent.
  - `"Use as my default"` in Radio updates only `listeningLocale` (preserving `displayLocale` and `captureLocale`).
- **Truthful Yaadein narration label & clean lint (`src/features/YaadeinDetailView.tsx`, `src/features/ApnaApp.tsx`):**
  - Replaced hardcoded `"Listen in English"` for non-Hindi locales with `Listen in ${getLanguageMeta(viewLang).nativeName} · AI narration`.
  - Wrapped `clearPlayer` in `useCallback(..., [pauseSharedAudio])` — **0 ESLint errors, 0 ESLint warnings**.

### Verification (offline, zero paid calls)
- `npm run typecheck`: **PASS** (0 errors)
- `npm run lint`: **PASS** (0 errors, **0 warnings**)
- `npm run test`: **16/16 files, 206/206 tests PASS**
- `git diff --check`: **PASS**
- Clean offline flag-OFF build (`266 kB` First Load JS): **PASS**
- Public Playwright suites (`127.0.0.1:3384`):
  - `day3-1-multilingual.mjs` (incl. `10` Rohan → Papa individual note, `11` Anjali → Papa without leaking Rohan's Dadi note, `12` Radio Tamil override preserving Anjali's `bn-IN` display/capture prefs): **ALL PASS**
  - `day2-3-yaadein.mjs`, `day2-3b-regressions.mjs`, `day2-4-assistant.mjs`: **ALL PASS**
- Clean offline flag-ON build (`266 kB` First Load JS) & private regressions (`127.0.0.1:3385`): `day2-2g-receiver.mjs` (`1`–`7`), `day2-2h-regressions.mjs`: **ALL PASS**
- **Actual spend:** `$0`. Live Sarvam audio QA and native-speaker review remain pending for the owner. Keep PR #8 in draft.

## Day 3.1B · First Listen experience, 11-locale sample bulletins, Radio label & Back label · 27 December 2026 IST · feature/day3-1-multilingual-apna

Follow-up hardening pass on draft PR #8 (`feature/day3-1-multilingual-apna`, base `e78eca3`). Zero paid calls, zero real mic use, zero changes to `.env.local`, Supabase, Vercel settings, PR #7, `feature/saathi-v5`, or production.

### What Fixed
- **11-locale native sample bulletins (`src/lib/sample-data.ts`, `src/features/ApnaApp.tsx`):**
  - Added `SAMPLE_BULLETIN_BY_LOCALE` + `createLocalizedSampleEdition(locale)` with the same tentative Friday-visit facts in all 11 locales.
  - `selectAppLanguage` updates sample editions synchronously (zero API calls on language switch); `showEdition` resolves sample notes locally without paid `/api/edition` calls.
  - `openSelected` now re-resolves whenever `edition.languageCode !== activeListeningLocale` or `!edition.sourceIds.includes(latestNote.id)` so switching Ghar from Bengali to Tamil always requests a new Tamil edition instead of replaying cached Bengali audio.
- **Truthful Radio header & language picker (`src/features/RadioView.tsx`):**
  - Derived the spoken-language label from `getLanguageMeta(edition.languageCode)` (`"रेडियो · हिन्दी"`, `"Radio · বাংলা"`, `"Radio · தமிழ்"`, etc.) instead of hardcoding `"Radio · English"` for non-Hindi editions.
- **Shared source locale resolver (`src/lib/languages.ts`, `src/features/YaadeinComposer.tsx`, `src/features/ApnaApp.tsx`):**
  - Exported `resolveNoteSourceLocale` from `src/lib/languages.ts` and reused it in `YaadeinComposer.tsx` so Bengali danda `।` and Marathi Devanagari stories are preserved accurately.
- **Entry-aware Back label (`src/features/YaadeinDetailView.tsx`, `src/features/ApnaApp.tsx`):**
  - Ghar `See recipe` passes `backLabel="Back to Ghar"` while archive entry keeps `"Back to Yaadein"`.

### Verification (offline, zero paid calls)
- `npm run typecheck`: **PASS** (0 errors)
- `npm run lint`: **PASS** (0 errors, 1 minor `useCallback` suggestion on `clearPlayer`)
- `npm run test`: **16/16 files, 206/206 tests PASS**
- `git diff --check`: **PASS**
- Clean offline flag-OFF build (`266 kB` First Load JS): **PASS**
- Public Playwright suites (`127.0.0.1:3384`):
  - `day3-1-multilingual.mjs` (incl. `5a` real `handwritten-pickle-recipe` image load, `5a-back` `"Back to Ghar"`, `7a` `বাংলায় শুনুন`, `7b` `"Radio · বাংলা"`, `7c`–`7e` fresh Bengali Play → `/api/narrate` `bn-IN` + Bengali script, `8a`–`8c` Bengali danda `bn-IN`, `9` Tamil switch forcing a NEW `ta-IN` edition): **ALL PASS**
  - `day2-3-yaadein.mjs`, `day2-3b-regressions.mjs`, `day2-4-assistant.mjs`: **ALL PASS**
- Clean offline flag-ON build (`266 kB` First Load JS) & private regressions (`127.0.0.1:3385`): `day2-2g-receiver.mjs` (`1`–`7`), `day2-2h-regressions.mjs`: **ALL PASS**
- **Actual spend:** `$0`. Live Sarvam audio QA and native-speaker copy review remain pending for the owner. Keep PR #8 in draft.

## Day 3.1A · End-to-end language ownership, 121-pair Mayura routing, Bengali danda & See recipe · 27 December 2026 IST · feature/day3-1-multilingual-apna

Hardening pass on draft PR #8 (`feature/day3-1-multilingual-apna`, base `ff258fe`). Zero paid calls, zero real mic use, zero changes to `.env.local`, Supabase, Vercel settings, PR #7, `feature/saathi-v5`, or production.

### What Fixed
- **Bengali danda & active listening ownership (`src/features/ApnaApp.tsx`, `src/lib/i18n/messages.ts`):**
  - Replaced `/[\u0900-\u097F]/` script checks in `handleShareNote` and `handleSharePrivate` with `resolveNoteSourceLocale` backed by `detectScriptFamilyHint` so Bengali danda `।` (U+0964) never coerces Bengali to `hi-IN`.
  - Fixed `handleShareNote`, `openNote`, and `RecordView` to use `activeListeningLocale` instead of stale `currentMember.locale`.
  - Fixed Bengali grammar to **`বাংলায় শুনুন`**.
  - Stopped obsolete audio on language switch (`clearPlayer()`).
- **Real server path (`src/lib/server/sarvam/edition.ts`, `src/app/api/yaadein/document/route.ts`, `src/lib/family-contracts.ts`):**
  - `prepareNotesWithMayura`: respects declared locale when script family matches (e.g. Marathi in Devanagari targeted to `mr-IN` skips Mayura instead of `hi-IN → mr-IN`).
  - `generateEditionWithSarvam105B`: derives target language name, native script, and BCP 47 code from `getLanguageMeta` for all 11 locales (no longer instructs 105B to write English for the 9 additional targets).
  - `/api/yaadein/document`: rejects unsupported page languages with HTTP `400` instead of silently coercing to `hi-IN`.
  - `src/lib/family-contracts.ts`: introduced strict `PrivateStorageLocaleSchema` (`en-IN`/`hi-IN`) on all private write paths before DB calls.
- **Ghar `See recipe` & lint cleanup (`src/features/ApnaApp.tsx`, `src/features/YaadeinDetailView.tsx`):**
  - Ghar `See recipe` now opens Dadi's mango pickle **handwritten recipe page** first (`initialShowSecondaryPage`), and `Back` returns straight to **Ghar**.
  - Resolved both previous ESLint warnings (`activeDurationLabel` removed, `<img>` replaced with `<Image unoptimized>`).

### Verification (offline, zero paid calls)
- `npm run typecheck`: **PASS** (0 errors)
- `npm run lint`: **PASS** (0 errors, 1 minor hook-dep warning on `clearPlayer`)
- `npm run test`: **16/16 files, 206/206 tests PASS** (incl. all 121 `(src, tgt)` Mayura pairs: `11` skipped + `110` translated with `or-IN → od-IN`, dynamic 105B Bengali prompt, strict `PrivateStorageLocaleSchema` rejections, and `বাংলায় শুনুন`)
- `git diff --check`: **PASS**
- Clean offline flag-OFF build (`263 kB` First Load JS): **PASS**
- Public Playwright suites (`127.0.0.1:3384`): `day3-1-multilingual.mjs` (incl. `5a` recipe page first, `5a-back` back to Ghar, `7a` `বাংলায় শুনুন`, `7c` Bengali danda `bn-IN`, `7d` sender target `bn-IN`), `day2-3-yaadein.mjs`, `day2-3b-regressions.mjs`, `day2-4-assistant.mjs`: **ALL PASS**
- Clean offline flag-ON build (`263 kB` First Load JS) & private regressions (`127.0.0.1:3385`): `day2-2g-receiver.mjs` (`1`–`7`), `day2-2h-regressions.mjs`: **ALL PASS**

### Owner Live Smoke Checklist (Bengali ↔ Hindi, fictional only)
1. Start locally with your authorized `.env.local`: choose **বাংলা** → tap `বাংলায় শুনুন` → verify Bengali audio plays.
2. Record/type `"আমি দিদার পুরোনো আচারের বয়াম খুঁজে পেয়েছি।"` → Dadi → verify `bn-IN` preserved.
3. Switch persona to Dadi (`hi-IN`) → open note → verify Hindi translation & narration, send Hindi reply back to Anjali/Rohan.
4. Switch back → verify Bengali edition of the reply + original clip toggle.
- **Actual spend:** `$0`. Do not claim 10 live-verified languages or leaderboard points from mocked tests.

## Day 3.1 · Ten Indian languages + redesigned Ghar home · 27 December 2026 IST · feature/day3-1-multilingual-apna

Implemented in clean isolated worktree `apna-day3-1` branched from `origin/main` (`286bbbac330f1fc7005e2eaae72c80724e9a7221`). The original checkout (`apna/` on `feature/day2-4b-voice-agents` / PR #7) and `origin/feature/saathi-v5` were left untouched. Zero paid calls, zero real mic use, zero changes to `.env.local`, Supabase, Vercel settings, or production.

### What Shipped
- **11-locale client-safe registry (`src/lib/languages.ts`):** Canonical order `hi-IN`, `bn-IN`, `ta-IN`, `te-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `gu-IN`, `pa-IN`, `or-IN` (10 Indian languages) + `en-IN` companion. Maps Odia `or-IN` ↔ `od-IN` strictly at Mayura v1 and Bulbul v4 Flash adapters (`saaras:v4` keeps `or-IN`). Includes script-family hints (never assuming Devanagari === Hindi without metadata) and prepared fictional sample notes in every locale.
- **Complete local UI catalogs & scoped preferences (`src/lib/i18n/messages.ts`, `src/lib/language-prefs.ts`, `src/features/LanguageSheet.tsx`):** Zero-API-call native catalogs with full key/placeholder parity across all 11 locales; searchable vertical `LanguageSheet` supporting native names, English exonyms, and aliases (`Bangla`, `Oriya`, `Gurmukhi`); versioned local prefs scoped per `(familyId, actorId)`; `<html lang>` synced dynamically. Private storage (`PRIVATE_STORAGE_LOCALES`) remains strictly `en-IN`/`hi-IN`.
- **Redesigned Ghar home (`src/features/ApnaApp.tsx`, `src/app/globals.css`, `src/features/RadioView.tsx`):**
  - Compact header with persistent native-language pill (`ghar-lang-btn`) and single avatar/switch button.
  - Compact Family Radio card with dynamic summary, transistor artwork, and `Listen in {lang}` CTA.
  - Lightweight 3-verb quick actions row (`Send a note`, `Add a memory`, `Plan a call`).
  - Mango pickle story bridge (`ghar-story-bridge`) guarded by `canViewMemory(m, activeActor)` with `See recipe` (opens Yaadein detail) and `Ask Dadi` (validated memory-to-Calls handoff).
  - Persistent language pill on Dadi Simple View (`dadi-lang-btn`).
  - Private mode keeps direct EN/HI toggle in `RadioView` without exposing unsupported private locales.
- **Sarvam adapter widening (`src/lib/contracts.ts`, `src/lib/voice-profiles.ts`, `src/lib/server/sarvam/*`, `src/app/api/notes/*`):**
  - Checked official `docs.sarvam.ai` (27 Dec 2026): `saaras:v4` (23 langs incl. all 11), `mayura:v1` (all 11 bidirectional; `od-IN` for Odia), `bulbul:v4-flash` (all 11; `od-IN` for Odia; verified cross-lingual speakers explicitly marked `usedFallbackProfile: true` until live native-voice audition).
  - Zero invented speaker IDs; same-language Mayura bypass verified across all 11 locales.

### 11-Locale Status Matrix
| Locale | Script | UI Catalog | Mayura Code | Bulbul Code | Voice Status | Offline Tests | Live Audio Proof |
|---|---|---|---|---|---|---|---|
| `hi-IN` | Devanagari | Complete | `hi-IN` | `hi-IN` | Native verified | PASS | Previously verified (Day 1/2) |
| `bn-IN` | Bengali | Complete | `bn-IN` | `bn-IN` | Cross-lingual fallback | PASS | Pending owner live check |
| `ta-IN` | Tamil | Complete | `ta-IN` | `ta-IN` | Cross-lingual fallback | PASS | Pending owner live check |
| `te-IN` | Telugu | Complete | `te-IN` | `te-IN` | Cross-lingual fallback | PASS | Pending owner live check |
| `kn-IN` | Kannada | Complete | `kn-IN` | `kn-IN` | Cross-lingual fallback | PASS | Pending owner live check |
| `ml-IN` | Malayalam | Complete | `ml-IN` | `ml-IN` | Cross-lingual fallback | PASS | Pending owner live check |
| `mr-IN` | Devanagari | Complete | `mr-IN` | `mr-IN` | Cross-lingual fallback | PASS | Pending owner live check |
| `gu-IN` | Gujarati | Complete | `gu-IN` | `gu-IN` | Cross-lingual fallback | PASS | Pending owner live check |
| `pa-IN` | Gurmukhi | Complete | `pa-IN` | `pa-IN` | Cross-lingual fallback | PASS | Pending owner live check |
| `or-IN` | Odia | Complete | `od-IN` | `od-IN` | Cross-lingual fallback | PASS | Pending owner live check |
| `en-IN` | Latin (companion) | Complete | `en-IN` | `en-IN` | Native verified | PASS | Previously verified (Day 1/2) |

### Verification (offline, zero paid calls)
- `npm run typecheck`: **PASS** (0 errors)
- `npm run lint`: **PASS** (0 errors, 2 minor warnings in `ApnaApp.tsx`)
- `npm run test`: **16/16 files, 202/202 tests PASS** (incl. 8 new `tests/multilingual.test.ts` checks; normalized CRLF in `tests/family-sync.test.ts`)
- `git diff --check`: **PASS**
- Clean offline flag-OFF build (`262 kB` First Load JS): **PASS**
- Public Playwright suites (`127.0.0.1:3384`):
  - `day3-1-multilingual.mjs` (all 11 locales, Bangla alias search, 390×844 & 360×740 zero overflow, 0 paid calls, `See recipe`, `Ask Dadi`, 0 `/api/family`, 0 page errors): **ALL PASS**
  - `day2-3-yaadein.mjs`, `day2-3b-regressions.mjs`, `day2-4-assistant.mjs`: **ALL PASS**
- Clean offline flag-ON build (`262 kB`) & private regressions (`127.0.0.1:3385`): `day2-2g-receiver.mjs` (`1`–`7`), `day2-2h-regressions.mjs`: **ALL PASS**

### Saathi V5 Integration Notes & Remaining Gaps
- `feature/saathi-v5` and PR #7 were NOT merged or copied. Expected merge touchpoints later: `src/features/ApnaApp.tsx` (header/Ghar layout + lifted `VoiceGuideSheet`), `src/features/RadioView.tsx`, and `src/app/globals.css`. Keep Saathi voice-agent locale types (`"en-IN" | "hi-IN"`) separate from APNA's 11-locale `SupportedLocale`.
- Native-speaker copy review for the 9 newly added Indian locales, bundled Indic Noto Sans webfonts (currently falls back to system Indic fonts), and live Bengali → Hindi → Bengali provider verification remain pending for the owner.
- **Actual spend:** `$0`.

## Day 2.4C.3 · Unified Calls privacy suppression & wrapped farewell label · 26 December 2026 IST · feature/day2-4b-voice-agents

Applied the Day 2.4C.3 candidate diff cleanly on `aaba681` in draft PR #7 (`feature/day2-4b-voice-agents`). Zero paid calls, zero real mic use, zero changes to `.env.local`, hosted settings, Supabase, or production.

### What Shipped
- **Shared Calls + Saathi suppression & source state (`src/features/ApnaApp.tsx`, `src/features/CallsAssistantView.tsx`):**
  - Lifted `callsDecision` (`{ scopeKey, result }`) into `ApnaApp.tsx` and derived `resolvedSource`, `activeHandoff`, `scopedAnalysis`, `isSuppressed`, `activeQuestion`, and `playableText` once for both `CallsAssistantView` and `VoiceGuideSheet`.
  - Scoped suppression (`suppressedForSensitivity === true` or `nextStep === "skip"`) now survives tab switches (`Ghar ↔ Calls`), guards `onPlaySourceText` and `onPlayAuthorUpdate`, disables both Calls `Listen` and Voice guide `Play current prompt`, and clears on persona/reset/logout or source scope change.
  - Added cleanup abort (`reqSeqRef` + `abortRef`) in `CallsAssistantView` scope effect so late in-flight responses cannot reopen playback.
- **Wrapped compact farewell label (`src/app/globals.css`):**
  - `.apna-saathi-strip[data-saathi-status="ended"] .apna-saathi-strip-label` wraps cleanly (`white-space: normal`, `overflow-wrap: anywhere`, `line-height: 1.4`) instead of ellipsizing.
- **Regressions (`tests/e2e/day2-4-assistant.mjs`):**
  - Added `7f. Voice guide respects the suppressed Calls source` and `7g. Suppression survives tab changes`, switching to a fresh eligible source for step 10.

### Verification (offline, zero paid calls)
- `npm run typecheck`, `npm run lint`, `git diff --check`: **PASS**
- `npm run test`: **16/16 files, 202/202 tests PASS**
- Clean offline flag-OFF build (`261 kB` First Load JS): **PASS**
- Public Playwright suites (`127.0.0.1:3382`):
  - `day2-4-assistant.mjs` (incl. `7a`–`7g`, `8`–`10b`): **ALL PASS**
  - `day2-4b-voice-agents.mjs` (`1`–`18`, `0` console canaries, `0` page errors): **ALL PASS**
  - `day2-3-yaadein.mjs`, `day2-3b-regressions.mjs`: **ALL PASS**
- Clean offline flag-ON build (`261 kB` First Load JS) & private regressions (`127.0.0.1:3381`): `day2-2g-receiver.mjs` (`1`–`7`), `day2-2h-regressions.mjs`: **ALL PASS**
- **Actual spend:** `$0`. Live Samvaad verification remains **pending** for the owner. Keep PR #7 in draft.

## Day 2.4C.2 · Compact lifecycle, mute gating, turn buffer, GO_BACK history & scoped Aura theme · 26 December 2026 IST · feature/day2-4b-voice-agents

Implemented on `feature/day2-4b-voice-agents` from `af0d51a`. Zero paid calls, zero real mic use, zero changes to `.env.local`, hosted settings, Supabase, or production.

### What Shipped
- **P0.1 Permanent owner lifecycle listeners (`src/features/VoiceGuideSheet.tsx`, `src/features/ApnaApp.tsx`):**
  - Separated open-dependent readiness check from `visibilitychange` (`document.hidden`), `pagehide`, and unmount teardown listeners so minimizing the sheet never detaches exit protection.
  - Also stops active Saathi sessions immediately on `record` navigation, `changeActor`, `resetPrivateToDemo`, and `confirmResetSampleData`.
- **P0.3 Synchronous mute gate & P0.4 turn buffer (`src/lib/voice-agent-client.ts`, `src/features/VoiceGuideSheet.tsx`):**
  - Added synchronous `isMuted` / `mutedRef` gating before transcript forwarding, idle timer resets, or audio-level emission; `LISTENING` state updates never auto-unmute.
  - Added a 250ms buffered turn window for reversible navigation so immediate negation corrections (e.g. `"मेरी यादें खोलो"` → `"यादें मत खोलो"`) cancel cleanly while explicit `STOP` wins immediately.
- **P1.5 Bounded `GO_BACK` history & P1.6 real lifted `Play current prompt` (`src/features/ApnaApp.tsx`):**
  - Added bounded per-session `saathiHistoryRef` so `Calls → Open memories → go back` returns to Calls (`Adhuri baat`), cleared on persona/reset/logout.
  - Restored live `canPlayCurrentPrompt` & `onPlayCurrentPrompt` on the lifted `VoiceGuideSheet` using `resolveActiveCallsSource`.
- **P1.7 / P1.8 Explicit farewell state & idle timing (`src/lib/voice-saathi-constants.ts`, `src/lib/voice-agent-client.ts`, `src/features/SaathiPersistentStrip.tsx`):**
  - Added `ended` status shown immediately before socket/speech cleanup; both UI and `speechSynthesis` consume `getSaathiGoodbye(locale, isDadi)` (never addressing non-Dadi as Dadi); stuck synthesis cancelled on timeout.
  - Distinguished `session-cap` (110s) from connection `timeout`, wired `onIdleDeadlineChange` with a subtle `<= 15s` warning (`aria-live="off"`), and kept compact strip visible during farewell without live mic controls.
- **P1.9 Scoped theme tokens, SVG fallback & 48px targets (`src/app/globals.css`, `src/components/BottomSheet.tsx`, `src/components/ApnaVoiceAura.tsx`, `src/features/SaathiPersistentStrip.tsx`):**
  - Re-declared `--saathi-*` aliases at active scope (`main`, `.apna-shell`, `.apna-sheet-backdrop`, `.apna-saathi-strip`) and propagated overrides from `main`/`.apna-shell` into the body portal and Aura canvas (`canvas.dataset.auraFill`).
  - Added static SVG fallback when `getContext("2d")` returns `null` or throws, paused `requestAnimationFrame` when inactive/muted, and enlarged compact Mute/Stop touch targets to `48px × 48px`.

### Verification (offline, zero paid calls)
- `npm run typecheck`, `npm run lint`, `git diff --check`: **PASS**
- `npm run test`: **16/16 files, 202/202 tests PASS** (incl. `getSaathiGoodbye` identity assertion)
- Clean offline flag-OFF build (`261 kB` First Load JS, **+1 kB** over `260 kB` Day 2.4C.1 baseline): **PASS**
- `day2-4b-voice-agents.mjs` (`1`–`18` incl. `13a` 48px targets, `13b` compact `pagehide(persisted=true)`, `14` delayed transcript after mute, `15` late negation correction, `16` `GO_BACK` to Calls, `17` `<main>` theme override → portal + canvas `#880088`, `18` lifted `Play current prompt`, zero console canaries, zero page errors): **ALL PASS**
- `day2-4-assistant.mjs`, `day2-3-yaadein.mjs`, `day2-3b-regressions.mjs`: **ALL PASS**
- Clean offline flag-ON build (`261 kB` First Load JS) & private regressions (`day2-2g-receiver.mjs` Checks 1–7, `day2-2h-regressions.mjs`): **ALL PASS**

### Coverage Gaps (explicit)
- Live Samvaad verification (`SARVAM_VOICE_APP_ID`, real mic, real provider latency/greeting/idle playback) remains **pending** for the owner.
- **Actual spend:** `$0` (100% offline/faked transport & media). Keep PR #7 in draft.

## Day 2.4C.1 · Hands-free APNA Saathi, lifted session & theme-reactive Aura · 26 December 2026 IST · feature/day2-4b-voice-agents

Implemented on `feature/day2-4b-voice-agents` from `29db182`. Zero paid calls, zero real mic use, zero changes to `.env.local`, hosted settings, Supabase, or production.

### What Shipped
- **App-level session ownership & compact persistent strip (`src/features/ApnaApp.tsx`, `src/features/SaathiPersistentStrip.tsx`, `src/features/VoiceGuideSheet.tsx`, `src/features/CallsAssistantView.tsx`):**
  - Lifted `VoiceGuideSheet` and `SaathiPersistentStrip` into `ApnaApp.tsx` outside conditional `renderCalls()`.
  - Dadi home's `अपना साथी से बोलें` opens the Saathi sheet directly without requiring a note or navigating to Calls.
  - Auto-dispatches `STOP` immediately (zero review tap) and auto-dispatches reversible navigation (`OPEN_MEMORIES`, `GO_HOME`, `GO_BACK`, `OPEN_CONVERSATION`) while minimizing into `.apna-saathi-strip` (keeps the same mic stream and WebSocket alive).
  - Wired `pendingSaathiProposal` from `ApnaApp.tsx` to `CallsAssistantView.tsx` so `OPEN_CONVERSATION` focuses `Adhuri baat`, `PLAY_UPDATE` resolves strictly by author, and `DRAFT_REMINDER` opens the confirmation sheet with empty contact picker when unnamed.
  - Persona switch (`changeActor`), private sign-out/reset (`resetPrivateToDemo`), and sample reset (`confirmResetSampleData`) stop any active Saathi session and clear pending proposals.
- **Negation vs Stop & monotonic idle timer (`src/lib/voice-intent.ts`, `src/lib/voice-agent-client.ts`, `src/lib/voice-saathi-constants.ts`):**
  - Split explicit `STOP` (`"रुको"`, `"बस"`, `"बंद करो"`, `"stop"`, `"stop listening"`) from negation `CANCEL_ACTION` (`"यादें मत खोलो"`, `"don't remind me"` — cancels action without tearing down the session).
  - Switched idle deadline to monotonic `performance.now()`; armed after transport and capture are ready, paused while `SPEAKING`, re-armed on `SPEAKING -> LISTENING` or new user transcript.
  - Added `getSaathiGoodbye(locale, isDadi)` so `"दादी"` is used only for Dadi.
- **Live theme propagation & softer Aura halo (`src/components/BottomSheet.tsx`, `src/components/ApnaVoiceAura.tsx`):**
  - Propagated resolved CSS tokens (`--paper`, `--primary`, `--sunlight`, `--ink`, `--record`, `--saathi-*`) into the `document.body` portal and Aura canvas palette via `MutationObserver`.
  - Softened Aura outer halo to use transparent `rgba(255,250,241,0)`.

### Verification (offline, zero paid calls)
- `npm run typecheck`, `npm run lint`, `git diff --check`: **PASS**
- `npm run test`: **16/16 files, 202/202 tests PASS**
- Clean offline flag-OFF build (`260 kB` First Load JS, **+5 kB** over `255 kB` Day 2.4C baseline): **PASS**
- `day2-4b-voice-agents.mjs` (`1`–`12`, incl. hands-free `6`, `10`, `11`, `11b` late signing, `11c` retry, zero console canaries, zero page errors): **ALL PASS**
- `day2-4-assistant.mjs`, `day2-3-yaadein.mjs`, `day2-3b-regressions.mjs`: **ALL PASS**
- Clean offline flag-ON build (`260 kB` First Load JS) & private regressions (`day2-2g-receiver.mjs` Checks 1–7, `day2-2h-regressions.mjs`): **ALL PASS**
- **Status:** **Implementation ready, live Samvaad verification pending for owner.** Keep PR #7 in draft.

## Day 2.4C · APNA Saathi greeting overrides, 60s idle goodbye & theme-aware fluid Aura · 26 December 2026 IST · feature/day2-4b-voice-agents

Implemented on `feature/day2-4b-voice-agents` from `337612f`. Zero paid calls, zero real mic use, zero changes to `.env.local`, hosted settings, Supabase, or production.

### What Shipped
- **Greeting & 60s farewell constants (`src/lib/voice-saathi-constants.ts`, `src/lib/voice-agent-client.ts`):**
  - Sends exact `initial_language_name` (`"Hindi"` / `"English"`) and `initial_bot_message` (`"नमस्ते, मैं अपना का एआई सहायक हूँ। क्या मदद करूँ?"` / `"Hello, I’m APNA’s AI assistant. How can I help?"`) into `new ConversationAgent({ config })`.
  - Replaced 15s idle / 45s cap with **60s monotonic idle wait** (`SAATHI_IDLE_TIMEOUT_MS = 60_000`) reset *only* on genuine user transcripts, plus **110s safety cap** (`SAATHI_SAFETY_CAP_MS = 110_000`).
  - On 60s expiry: immediately releases mic & provider session, displays localized farewell (`SAATHI_GOODBYE`), plays once via cancellable `speechSynthesis` when available (graceful silent text fallback if unavailable).
- **Real `audioLevelCallback` & theme-aware fluid Aura (`src/components/ApnaVoiceAura.tsx`, `src/app/globals.css`, `src/features/VoiceGuideSheet.tsx`):**
  - Zero-dependency local HTML5 Canvas fluid Aura inspired by LiveKit's Agent Audio Visualizer Aura (no LiveKit room, credentials, WebRTC, or extra mic).
  - Resolves semantic CSS tokens (`--saathi-surface: var(--paper)`, `--saathi-aura: var(--primary)`, `--saathi-glow: var(--sunlight)`, `--saathi-ink: var(--ink)`, `--saathi-stop: var(--record)`) dynamically via `MutationObserver` (zero per-frame `getComputedStyle`).
  - Ships calm SVG fallback for `prefers-reduced-motion` and pauses `requestAnimationFrame` when tab is hidden.
- **Navigation intents & Dadi entry (`src/lib/voice-intent.ts`, `src/features/CallsAssistantView.tsx`, `src/features/ApnaApp.tsx`):**
  - Added `GO_HOME`, `GO_BACK`, `"बस"`, and `"stop listening"` (stop always takes priority).
  - Added prominent **`अपना साथी से बोलें`** button on Dadi Simple View even with zero incoming notes.
  - Wired localized status labels (`"जुड़ रहा है…"`, `"आप बोलिए, दादी"`, `"अपना साथी बोल रहा है"`, `"माइक बंद है"`, `"बातचीत समाप्त"`).

### Verification (offline, zero paid calls)
- `npm run typecheck`, `npm run lint`, `git diff --check`: **PASS**
- `npm run test`: **16/16 files, 202/202 tests PASS**
- Clean offline flag-OFF build (`255 kB` First Load JS, **+3 kB** over `252 kB` baseline): **PASS**
- `day2-4b-voice-agents.mjs` (`1`–`12` incl. `11b` late signing & `11c` retry): **ALL PASS**
- `day2-4-assistant.mjs`, `day2-3-yaadein.mjs`, `day2-3b-regressions.mjs`: **ALL PASS**

### Owner Prerequisites Before Live Paid Test
- Set `SARVAM_VOICE_APP_ID` to the Samvaad agent's `app_id` (and optional `SARVAM_VOICE_AGENT_VERSION` to a committed numeric version).
- Ensure provider max call duration allows greeting + 60s idle wait + wrap-up (a 1-minute hard cap is too short).
- **Status:** **Implementation ready, live proof pending.** Keep PR #7 in draft.

## Day 2.4B.2 · Remote-close teardown, pre-acquired mic, empty draft picker & focus restore · 26 December 2026 IST · feature/day2-4b-voice-agents

Review follow-up on draft PR #7 (`5d81358`). Zero paid calls, zero real mic use, zero changes to `.env.local`, hosted settings, Supabase, or production.

### Before → After Fixes
- **Remote socket close `1011` left mic live + 100 ms interval leak (`src/lib/voice-agent-client.ts`, `scripts/strip-sdk-logs-loader.cjs`, `src/features/VoiceGuideSheet.tsx`):**
  - *Before:* Closing remotely with code `1011` (no `interaction_end`) left mic live and leaked the SDK's bare 100 ms `flushSendQueue` interval.
  - *After:* Replaced async handle creation with synchronous `createVoiceAgentSession` controller; subscribed to `agent.waitForDisconnect()` right after `start()` for immediate teardown and localized `"disconnected"` state (well before 15s idle timeout); transformed bare `setInterval(() => this.flushSendQueue(), 100)` into a self-clearing `_apnaFlushInterval`.
- **`NotAllowedError` retried 3× with open socket (`src/lib/voice-agent-client.ts`):**
  - *Before:* SDK constraint fallback retried `getUserMedia` 3× with an open socket and page error.
  - *After:* Pre-acquires **one** `MediaStream` *before* minting any session or opening a socket; `NotAllowedError` / `SecurityError` is immediately terminal (`1` call, `0` sockets, `0` page errors).
- **Unnamed/ambiguous reminder defaulted to Dadi (`src/features/CallsAssistantView.tsx`):**
  - Separated voice draft mode (`proposalMode`) from ordinary source reminders. Missing/ambiguous contact renders an accessible non-self `<select>` and keeps `Confirm reminder` **disabled** until explicitly chosen. Prism promise banner passes `source.contactId` explicitly.
- **`OPEN_CONVERSATION` focus lost on dismissal (`src/features/CallsAssistantView.tsx`):**
  - Deferred focus/scroll via `window.setTimeout(..., 0)` so it runs *after* `BottomSheet` cleanup restores `prevActive`, leaving `document.activeElement` on `DIV.apna-empty-card`.

### Verification (offline, zero paid calls)
- `npm run typecheck`, `npm run lint`, `git diff --check`: **PASS**
- `npm run test`: **16/16 files, 201/201 tests PASS**
- Clean offline flag-OFF build (`252 kB` First Load JS): **PASS**
- `day2-4b-voice-agents.mjs` (**2/2 sequential runs** on real bundled SDK + fake WebSocket + fake media): **ALL PASS** (`6a/6b/6c` zero console canaries, `7` late mic `total=1, live=0`, `8` remote `1011` `total=1, live=0`, `9a` `gumCalls=1`, `9b` `wsCount=0`, `10` unnamed reminder disabled, `11` focus on `DIV.apna-empty-card`, `12` `0` page errors)
- `day2-4-assistant.mjs`, `day2-3-yaadein.mjs`, `day2-3b-regressions.mjs`: **ALL PASS**
- Isolated offline flag-ON build & private regressions (`day2-2g-receiver.mjs`, `day2-2h-regressions.mjs`): verified in current session
- Live Samvaad verification remains **pending** for the owner.

## Day 2.4B.1 · Late-mic teardown, SDK transcript log sanitization & exact action routing · 26 December 2026 IST · feature/day2-4b-voice-agents

Review fixes on draft PR #7 (`4c8eff0`). Zero paid calls, zero real mic use, zero changes to `.env.local`, hosted settings, Supabase, or production.

### Before → After Fixes
- **Late `getUserMedia` mic leak (`src/lib/voice-agent-client.ts`, `src/features/VoiceGuideSheet.tsx`):**
  - *Before:* Stopping while `getUserMedia` was pending left a live `MediaStreamTrack` open after resolution.
  - *After:* Wrapped `BrowserAudioInterface` per session to cancel synchronously, track every returned `MediaStream`, stop every track immediately on late grant or failure, guard `Listening`/`Mute` until capture is ready, add explicit `stopping` state, and bind `visibilitychange` + `pagehide` teardown.
- **SDK transcript console leakage (`scripts/strip-sdk-logs-loader.cjs`, `next.config.ts`):**
  - *Before:* `dist/utils/message.js` logged `"[SDK] Full message:"` + JSON for `server.event.transcription` (leaking user and bot transcripts).
  - *After:* Extended webpack loader strictly to `socket-manager.js`, `voice-agent.js`, `message.js`, and `audio-queue.js`, stripping signed URL, WS URL, request URL, full message JSON, unknown type, and raw error logs. Verified against the real compiled SDK bundle with `CANARY_SOCKET_7`, `CANARY_USER_OPEN_MEM`, and `CANARY_BOT_REPLY_9`.
- **Exact `PLAY_UPDATE` identity (`src/features/ApnaApp.tsx`, `src/features/CallsAssistantView.tsx`):**
  - Added `onPlayAuthorUpdate(authorId)` resolving strictly from `visibleNotes(notes, activeActor)` authored by `proposal.contactId`; returns `false` with an honest localized notice and zero `/api/narrate` calls when no eligible update exists.
- **Exact `DRAFT_REMINDER` recipient (`src/features/CallsAssistantView.tsx`):**
  - Threaded `draftContactId` into `openReminderSheet`, reminder summary (`Reminder for: Papa`), and confirmation without substituting Dadi or fabricating a source note.
- **`OPEN_CONVERSATION` dispatch (`src/features/CallsAssistantView.tsx`):**
  - Wired `OPEN_CONVERSATION` to scroll & focus the current visible `Adhuri baat` card via `conversationCardRef`.
- **Capability gate (`src/lib/server/sarvam/voice-agent-config.ts`, `voice-runtime/.../route.ts`):**
  - Fails closed on **both** `VERCEL_ENV === "production"` and `VERCEL_ENV === "preview"`; allows only explicitly opted-in loopback (`127.0.0.1` / `localhost` / `::1`) QA. Rejects non-numeric `version` query parameters.

### Verification (offline, zero paid calls)
- `npm run typecheck`, `npm run lint`, `git diff --check`: **PASS**
- `npm run test`: **16/16 files, 201/201 tests PASS**
- Clean offline flag-OFF build (`252 kB` First Load JS): **PASS**
- `day2-4b-voice-agents.mjs` (real bundled SDK + fake WebSocket + delayed `getUserMedia`): **ALL PASS** (`6a/6b/6c` zero console canaries, `7` zero live mic tracks after Stop + late `getUserMedia`)
- `day2-4-assistant.mjs`, `day2-3-yaadein.mjs`, `day2-3b-regressions.mjs`: **ALL PASS**
- Isolated offline flag-ON build (voice OFF) & private regressions (`day2-2g-receiver.mjs`, `day2-2h-regressions.mjs`): verified in current session
- Live Samvaad verification remains **pending** for the owner.

## Day 2.4B · Sarvam Voice Agents (Samvaad) safe integration · 26 December 2026 IST · feature/day2-4b-voice-agents

Implemented on `feature/day2-4b-voice-agents` from `origin/main` (`286bbba`, PR #6 merged). Production, Vercel settings, hosted Supabase, private flags, and Voice Agents remain **OFF** (zero paid API calls made).

### Architecture & Fixes
- **Pinned browser SDK (`package.json`, `package-lock.json`):** Installed exact `@sarvam/voice-agents-sdk@0.0.42`, imported lazily from `@sarvam/voice-agents-sdk/browser` only when starting a session (`/` First Load JS: `251 kB`, **+4 kB** over `247 kB` Day 2.4 baseline).
- **SDK log sanitization (`scripts/strip-sdk-logs-loader.cjs`, `next.config.ts`):** Narrow webpack loader scoped strictly to `@sarvam/voice-agents-sdk/dist/modules/socket-manager.js` removing `signedUrl`, `wsUrl`, `requestUrl`, raw `message`, and raw WS error `console.*` logs without patching `node_modules` or overriding global `console`.
- **Fail-closed server boundary (`src/lib/server/sarvam/voice-agent-config.ts`, `src/app/api/assistant/voice-session/route.ts`, `src/app/api/assistant/voice-runtime/orgs/apna/workspaces/demo/apps/guide/url/route.ts`):**
  - `POST /api/assistant/voice-session` repurposed as a **readiness-only** check returning `{ enabled: boolean }` with zero upstream fetch, zero mic access, and zero spend.
  - Exact single-route `GET /api/assistant/voice-runtime/orgs/apna/workspaces/demo/apps/guide/url` proxy uses `https://apps.sarvam.ai/api/app-runtime/orgs/{org}/workspaces/{workspace}/apps/{app}/url?interaction_type=call` with server-only `X-API-Key`, requires `X-APNA-Voice-Request: 1`, strict same-origin + Fetch Metadata checks, query allowlist, rejects non-empty inbound `X-API-Key`, rejects redirects, validates `wss://*.sarvam.ai` + `reference_id`, returns only `{ url, reference_id }` with `private, no-store`.
  - Fails closed when disabled, missing any dedicated env var, using regular `SARVAM_API_KEY`, private flags ON, or `VERCEL_ENV === "production"`.
- **Deterministic intent resolver & UI (`src/lib/voice-intent.ts`, `src/lib/voice-agent-client.ts`, `src/features/VoiceGuideSheet.tsx`, `src/features/CallsAssistantView.tsx`):**
  - Allowlisted 4 actions: `OPEN_MEMORIES`, `PLAY_UPDATE`, `OPEN_CONVERSATION`, `DRAFT_REMINDER` (plus `STOP` / `CLARIFY` / `NONE`).
  - Supports Hindi, Devanagari digits, Hinglish, and English; rejects bare `"yes"`/`"हाँ"`, negation, stop, tentative, conditional, and multi-intent utterances.
  - Explicit consent disclosure before `Start voice / बोलना शुरू करें`; 15s idle / 45s max cap; idempotent teardown on stop, close, hide, or unmount.
  - Cancels pending/active Calls audio immediately before starting a voice session.

### Verification (offline, zero paid calls)
- `npm run typecheck`, `npm run lint`, `git diff --check`: **PASS**
- `npm run test`: **16/16 files, 201/201 tests PASS** (includes `tests/voice-agents.test.ts`: config fail-closed, proxy security, SDK log stripper canary, and intent resolver)
- Clean offline flag-OFF build (`251 kB` First Load JS): **PASS**
- `day2-4b-voice-agents.mjs`: **ALL PASS** (0 runtime calls on load/open, 1 readiness check, no overflow at 390px/320px, `Open Yaadein` shortcut, 0 `/api/family` calls)
- `day2-4-assistant.mjs`, `day2-3-yaadein.mjs`, `day2-3b-regressions.mjs`: **ALL PASS**
- Private flag-ON build & regressions (`day2-2g-receiver.mjs`, `day2-2h-regressions.mjs`): verified in current session

### Live Verification Status & Rollback
- **Status:** **Implementation ready, live proof pending.** Owner has not yet configured dedicated Samvaad credentials in local/protected Preview.
- **Env var names (empty placeholders in `.env.example`):** `APNA_VOICE_AGENT_ENABLED`, `SARVAM_VOICE_AGENT_API_KEY`, `SARVAM_VOICE_ORG_ID`, `SARVAM_VOICE_WORKSPACE_ID`, `SARVAM_VOICE_APP_ID`, optional `SARVAM_VOICE_AGENT_VERSION`.
- **Manual live smoke (after owner opts in):** Set those vars on loopback or protected Preview only, open `Calls → Voice guide`, tap `Start voice`, say `"मेरी यादें खोलो"`, verify audible reply, `Finish & review`, tap `Open memories`, and verify mic indicator clears.
- **Rollback:** Set `APNA_VOICE_AGENT_ENABLED=false` and restart/redeploy.

## Day 2.4A.2 · Calls suppression audio guard, focused reminder card & alternative-time rules · 26 December 2026 IST · feature/day2-4-family-assistant

Closing regression pass on draft PR #6 (`e907bc7`). Zero paid credits spent; production, flags, Supabase, Voice Agents, `.gitignore`, and `e2e-out/` untouched.

### Fixes completed
- **Suppression audio cancel & double-tap guard (`src/features/ApnaApp.tsx`, `src/features/CallsAssistantView.tsx`):**
  - Added owner-token `callsAudioTokenRef` + `pendingCallsAudioToken` state (independent of `activeAudioKey`) so both `Listen` buttons (main & Voice guide) stay busy during generation and release only when their own token finishes.
  - `handleFindFollowUp` immediately invokes `onCancelCallsAudio?.()` when accepting a `suppressedForSensitivity || nextStep === "skip"` decision for the **same** `scopeKey`, preventing delayed WAV playback and pausing active Calls-only audio without disturbing unrelated Radio/Yaadein playback.
  - Replaced the 60-character approved-text disclosure with neutral privacy copy (`"This update is kept quiet for privacy."` / `"यह संदेश गोपनीय रखा गया है।"`) after suppression.
- **Focused reminder navigation (`src/features/ApnaApp.tsx`, `src/features/CallsAssistantView.tsx`):**
  - Tapping Ghar's reminder row stores `focusedReminderId`, highlights that exact reminder card, and keeps the primary Call button bound to `focusedReminder.contactName` (never showing `Call Papa` when focused on Dadi's reminder).
  - Refreshes Ghar due status via 30s interval + `focus` + `visibilitychange`.
- **Promise & timing rules (`src/lib/assistant-selectors.ts`, `src/lib/assistant-time.ts`):**
  - Normalized curly apostrophes (`\u2019` -> `'`), rejected `"if the train is on time"` style conditionals, stripped negated times *before* checking alternatives, and required clarification for `"4 pm or at 7 pm"` and `"4 or 7 pm"`.

### Verification
- `npm run typecheck`, `npm run lint`, `git diff --check`: **PASS**
- `npm run test`: **15/15 files, 194/194 tests PASS**
- Clean offline flag-OFF build (`247 kB` First Load JS): **PASS**
- `day2-4-assistant.mjs` (flag-OFF `127.0.0.1:3382`): **ALL PASS** including `7a` (0 playing events after delayed WAV released post-suppression), `7b` (sensitive excerpt hidden), `7c` (1 narrate request), `7d` (Remind me disabled)
- `day2-3-yaadein.mjs` & `day2-3b-regressions.mjs` (flag-OFF): **ALL PASS**
- Zero live provider calls made in 2.4A.2 (previous 2.4A live Prism smoke preserved below).

## Day 2.4A.1 · False-promise hardening, Calls audio cancellation, Ghar reminder binding & Dadi entry · 26 December 2026 IST · feature/day2-4-family-assistant

Focused finishing pass on draft PR #6 (`3dddc11`). Zero paid credits spent; production, Vercel settings, hosted Supabase, private flags, and Voice Agents remain untouched (**OFF**).

### Fixes completed
- **Strict first-person promise & time parsing (`src/lib/assistant-selectors.ts`, `src/lib/assistant-time.ts`):**
  - Added `hasConditionalClause` and `hasExplicitFirstPersonCallCommitment` shared across both Prism policy overrides and local fallback. Rejects third-party statements (`"Dadi, Papa will call..."`, `"Papa said he will call..."`), generic `"will call"`, and conditional clauses (`"if I can"`).
  - Updated `parseRelativeTimeInIst` to require clarification on alternative clock times (`"4 pm or 7 pm"`) and strip negated clock phrases (`"not at 4 pm but at 7 pm"` -> `19:00 IST`, never `4 pm`).
  - Included the full `approvedText` string in `scopeKey` (never just length + 32 chars).
- **Calls narration lifecycle & Hindi TTS (`src/features/ApnaApp.tsx`, `src/features/CallsAssistantView.tsx`):**
  - Added `pendingCallsAudioRef` and `onCancelCallsAudio` so clearing source, deleting, suppressing, editing, or switching viewer immediately bumps `narrationReqSeqRef`, clears `isGeneratingAudio`, and stops any `calls:*` audio without disturbing unrelated Radio/Yaadein playback.
  - Detects Devanagari script in Calls narration text (`hi-IN` + `family-radio` voice) so Hindi questions are never sent with `en-IN` or presented as Dadi's own speech.
- **Ghar bound to earliest active reminder (`src/features/ApnaApp.tsx`):**
  - When active reminders exist, Ghar's `Adhuri baat` row displays `vr.active[0]`'s own `contactName`, avatar, `purpose`, and IST due time (independent of `latestNote`).
- **User-created Yaadein contact picker (`src/features/YaadeinDetailView.tsx`, `src/features/ApnaApp.tsx`):**
  - When `recipientId` is null on a user-created memory with a saved question, shows an explicit non-self contact `<select>` for a personal call prompt without altering the memory's audience. Rechecks `canViewMemory` in detail and Calls; clears `callsHandoff` on persona switch.
- **Direct Dadi entry into Calls (`src/features/ApnaApp.tsx`, `src/features/CallsAssistantView.tsx`):**
  - Kept the large accessible **`अधूरी बात देखें`** button visible on Dadi Simple View whenever an incoming note or active reminder exists, with a safe `← वापस` return button in Calls.

### Verification
- `npm run typecheck`, `npm run lint`, `git diff --check`: **PASS**
- `npm run test`: **15/15 files, 193/193 tests PASS** (added third-party, conditional, alternative-time, negated-time, and full-revision `scopeKey` tests)
- Offline flag-OFF (`246 kB`) & isolated offline flag-ON builds: **PASS**
- `day2-4-assistant.mjs` (flag-OFF `127.0.0.1:3382`): **Checks 1a–9 ALL PASS**
- `day2-3-yaadein.mjs` & `day2-3b-regressions.mjs` (flag-OFF): **ALL PASS**
- `day2-2g-receiver.mjs` & `day2-2h-regressions.mjs` (flag-ON `127.0.0.1:3381`): verified in current session
- No live provider calls made in 2.4A.1 (zero credit spend); 2.4A live Prism evidence remains recorded below.

## Day 2.4A · Calls journey repair, local WOFF2 fonts & IST rollover · 26 December 2026 IST · feature/day2-4-family-assistant

Follow-up repair pass on draft PR #6 (`4faa8f1`). Production, Vercel settings, hosted Supabase SQL, and both private flags + Voice Agents remain untouched (**OFF**).

### Fixes completed
- **Local WOFF2 fonts (`src/app/layout.tsx`, `package.json`, `package-lock.json`):** Replaced `next/font/google` (which failed Vercel Preview `8XMRyuXpZ8Lc7tt6m1nB5oMWrAct` inside `loader.js:122`) with pinned SIL OFL `@fontsource/dm-sans`, `@fontsource/fraunces`, and `@fontsource/noto-sans-devanagari` latin/devanagari CSS imports preserving exact weights (`400/500/600/700`, `500/600`), `font-display: swap`, and CSS font families. Verified with **cold offline builds** (`.next` deleted, no network).
- **Authoritative source & role resolution (`src/lib/assistant-selectors.ts`, `src/features/ApnaApp.tsx`, `src/features/CallsAssistantView.tsx`):** Added `resolveActiveCallsSource` so Rohan typing `"Dadi, I will call tomorrow at 4 pm."` sends `speakerRole: "self"`, `speakerLabel: "Rohan"`, `listenerLabel: "Dadi"` (never assigning Rohan's promise to Dadi), Dadi receiving it sees `other / Rohan / Dadi`, memories use `memory.savedAt` and `approvedText` (never `latestNote.createdAt` or `originalText`), and self-reminders are blocked. Added approved-text disclosure before explicit analysis.
- **IST calendar rollover & time proposals (`src/lib/assistant-time.ts`, `src/lib/assistant-contracts.ts`, `src/lib/server/sarvam/follow-up.ts`, `src/features/CallsAssistantView.tsx`):** Added shared `addIstDays`, `buildIstPresetDate`, `parseCustomIstDateTime`, and `toIstDateTimeLocalValue`. Fixed year-end (`2026-12-31T05:00:00Z` -> `2027-01-01T13:30:00Z`) and leap-day rollover. Carried `dueAtIso` and `needsClarification` through API, offline fallback, and proposal review UI so `"tomorrow at 4 pm"` pre-fills `16:00 IST` (never hardcoded `19:00`). Disabled expired `"This evening"` preset, added strict custom date validation, duplicate-confirm guard, `Reschedule`, and 30s/visibility due-state refresh.
- **Stale state & Listen (`src/features/CallsAssistantView.tsx`, `src/features/ApnaApp.tsx`):** Keyed analysis state strictly to `source.scopeKey` with `AbortController` cleanup on delete, clear, revision change, viewer switch, and mode switch. Deleting a memory clears `callsHandoff` and dependent reminders. Wired `Listen` directly to the shared narration player with Stop support. Wired Ghar `Adhuri baat` teaser and Dadi simple-view reminder badge straight to Calls.
- **Honest 105B client (`src/lib/server/sarvam/follow-up.ts`):** Aligned `/v2/chat/completions` (`reasoning_effort: "low"`, `response_format: { type: "json_object" }`, `max_tokens: 800`) with `edition.ts`, added non-secret warning logs on invalid/failed output, and kept `modelsUsed` strictly truthful (`["sarvam-prism"]` when fallback runs).

### Verification
- `npm run typecheck`, `npm run lint`, `git diff --check`: **PASS**
- `npm run test`: **15/15 files, 191/191 tests PASS** (added year-end rollover, leap day, `2026-02-30` rejection, `4 pm` parsing, quoted third-party blocking, self vs other role resolution, and deleted-memory fallback tests)
- Cold offline flag-OFF build (`245 kB` First Load JS) & isolated offline flag-ON build (`248 kB` First Load JS): **PASS**
- `node tests/e2e/day2-4-assistant.mjs` (flag-OFF `127.0.0.1:3382`): **Checks 1a–9 ALL PASS** (including live outgoing payload assertions, `4:00 pm IST` proposal/sheet screenshots, deleted memory non-resurfacing, `Clear selected source`, sensitive skip, Voice guide fallback, 0 `/api/family` calls)
- `day2-3-yaadein.mjs` & `day2-3b-regressions.mjs` (flag-OFF): **ALL PASS**
- `day2-2g-receiver.mjs` & `day2-2h-regressions.mjs` (flag-ON `127.0.0.1:3381`): verified in current session
- **Live Sarvam Prism smoke (2 fictional inputs, local flag-OFF):**
  - `"Dadi, I will call tomorrow at 4 pm."` (`self / Rohan / Dadi`): HTTP `200`, `intent: "promise"` (`0.933`), `nextStep: "offer"` (`0.900`), `question: "Add a reminder to call Dadi?"`, `dueAtIso: "2026-12-27T10:30:00.000Z"` (`16:00 IST`), `proposeReminder: true`, `origin: "prism-only"`, `modelsUsed: ["sarvam-prism"]`
  - `"I might come home on Friday. My ticket isn't confirmed yet."` (`other / Rohan / Dadi`): HTTP `200`, `intent: "tentative"` (`0.907`), `nextStep: "check"` (`0.683`), `dueAtIso: null`, `proposeReminder: false`, `origin: "prism-only"`, `modelsUsed: ["sarvam-prism"]`

### Deferred / Honest Notes
- Real **Sarvam Voice Agents** client & credentials remain deferred; `Voice guide` stays an honest tap-fallback sheet in EN/HI.
- Private durable Yaadein persistence remains deferred / disabled.
- Both live Prism smoke cases returned `origin: "prism-only"` (no 105B claim made when 105B did not return valid JSON).

## Day 2.4 · Intelligent Family Assistant (Sarvam Prism + Adhuri baat) · 26 December 2026 IST · feature/day2-4-family-assistant

Draft PR created from `main` (`13eb96fcab0a3b6cd4a84f54d68bdaa641c94ff4`). Production (`https://apna-home-radio.vercel.app/`), Vercel settings, hosted Supabase SQL, and both private flags (`NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED`, `APNA_PRIVATE_YAADEIN_ENABLED`) remain untouched (OFF).

### Features completed
- **Domain layer (`src/lib/assistant-contracts.ts`, `src/lib/assistant-time.ts`, `src/lib/assistant-selectors.ts`):**
  - Zod schemas for Sarvam Prism decisions (`intent`, `sensitive` noul, `next_step`), `CallReminder`, and `ActiveCallsHandoff`.
  - IST-safe relative time parser supporting English and Hindi Devanagari digits (e.g. `"कल शाम सात बजे"`, `"कल शाम ७ बजे"`) with past, negation, and ambiguity guards.
  - RFC 5545 `.ics` calendar export with UTC timestamps and generic `"Call home"` title (no transcripts, phone numbers, or URLs).
  - Policy overrides suppressing sensitive, negated, cancelled, or tentative items from becoming scheduled promises.
- **Server adapters & routes (`src/lib/server/sarvam/prism.ts`, `src/lib/server/sarvam/follow-up.ts`, `src/app/api/assistant/follow-up/route.ts`, `src/app/api/assistant/voice-session/route.ts`):**
  - `POST /api/assistant/follow-up`: Same-origin, rate-limited, no-store endpoint running **1 Sarvam Prism** (`POST /v2/systemone`, `model: "sarvam-prism"`) call followed by **at most 1 grounded Sarvam 105B** call when policy allows (zero 105B calls when sensitive, skipped, or negated). Fixed `"self"` promise fallback copy to address `listenerLabel` instead of `speakerLabel`.
  - `POST /api/assistant/voice-session`: Fail-closed (`503`) proxy boundary for optional Voice Agents requiring `APNA_VOICE_AGENT_ENABLED=true` plus server-only `SARVAM_VOICE_AGENT_API_KEY`, `SARVAM_VOICE_ORG_ID`, `SARVAM_VOICE_WORKSPACE_ID`, and `SARVAM_VOICE_APP_ID`.
- **UI (`src/features/CallsAssistantView.tsx`, `src/features/YaadeinDetailView.tsx`, `src/features/ApnaApp.tsx`, `src/components/BottomSheet.tsx`, `src/app/globals.css`):**
  - Upgraded the existing **Calls / "Adhuri baat"** tab with contact portrait, `"Why this?"` source excerpt, explicit **`Find a follow-up (Sarvam Prism)`** button, **`Call {name} (preview)`**, **`Remind me`** sheet (quick presets + custom IST picker + explicit confirm + `.ics` download), **`We spoke`** / **`Undo`** / **`Remove`**, and honest **`Voice guide` (`APNA से बोलें`)** tap-fallback sheet (zero fake listening UI).
  - Added **`Take to Calls` / `अगली बात में पूछें`** handoff from `YaadeinDetailView` carrying the exact Hindi pickle question into Calls.
  - Cleared `reminders` and `callsHandoff` in both `resetPrivateToDemo` and `confirmResetSampleData`.
  - Fixed a mobile stacking-context bug discovered during E2E testing by portaling `BottomSheet` to `document.body` and adding `max-height: 92dvh; overflow-y: auto;`.

### Verification
- `npm run typecheck`: PASS (0 errors)
- `npm run lint`: PASS (0 errors, 0 warnings)
- `npm run test`: PASS (**15 files, 187/187 tests**)
- `git diff --check`: PASS
- Clean flag-OFF (`242 kB` First Load JS) and flag-ON (`244 kB` First Load JS) builds both PASS
- `node tests/e2e/day2-4-assistant.mjs` (flag-OFF `127.0.0.1:3382`, **2/2 back-to-back runs**): **7/7 PASS** (visual inspection of `01-calls-handoff.png`, `02-reminder-sheet.png`, `03-calls-with-reminder.png`)
- `node tests/e2e/day2-3-yaadein.mjs` & `day2-3b-regressions.mjs` (flag-OFF `127.0.0.1:3382`): **ALL PASS**
- `node tests/e2e/day2-2g-receiver.mjs` & `day2-2h-regressions.mjs` (flag-ON `127.0.0.1:3381`): **ALL PASS**
- **Live Sarvam Prism smoke (local flag-OFF server, `SARVAM_API_KEY` present, 2 fictional inputs):**
  - Tentative visit (`"I might come home on Friday. My ticket isn't confirmed yet."`): HTTP `200`, `intent: "tentative"` (0.915), `nextStep: "check"` (0.674), `proposeReminder: false`, `modelsUsed: ["sarvam-prism"]`
  - Explicit call promise (`"I will call tomorrow at 7 pm."`): HTTP `200`, `intent: "promise"` (0.911), `nextStep: "offer"` (0.910), `proposeReminder: true`, `timePhrase: "tomorrow 7 pm"`, `modelsUsed: ["sarvam-prism"]`

### Remaining / Deferred
- Optional **Sarvam Voice Agents** credentials (`APNA_VOICE_AGENT_ENABLED`, `SARVAM_VOICE_AGENT_API_KEY`, `SARVAM_VOICE_ORG_ID`, `SARVAM_VOICE_WORKSPACE_ID`, `SARVAM_VOICE_APP_ID`) are not configured locally; `/api/assistant/voice-session` returns `503` and the UI shows the honest tap-fallback sheet.
- Private durable Yaadein persistence (`20261226000005_yaadein.sql`, `APNA_PRIVATE_YAADEIN_ENABLED`) remains deferred / disabled.
- Browser E2E tests use deterministic mocks; live Preview verification and merge decision remain with Rupak.

## Day 2.3D · Mid-story Retry & one-tap single-part replay · 26 December 2026 IST · feature/day2-3-yaadein

Tiny follow-up on draft PR #5 (`99926e8`). Production, Vercel settings, hosted SQL, and private mode remain untouched (OFF).

### Fixes completed
- **Mid-story retry (`src/features/ApnaApp.tsx`):** Removed default `= 0` from `chunkIndex` destructuring in `requestNarration` so `chunkIndex === undefined` matches `failedNarrationChunkRef` (scoped strictly to `assetKey`, `sourceKey`, and `languageCode`). Also cleared stale queue/retry state on `onPlayOriginal`.
- **One-tap single-part cached replay (`src/features/ApnaApp.tsx`):** Inside the `cachedUrl` branch of `requestNarration`, if the shared `<audio>` element already has `cachedUrl` loaded, reset `currentTime = 0` and call `el.play()` directly instead of relying on the URL-change effect.

### Verification
- `npm run typecheck`: PASS (0 errors)
- `npm run lint`: PASS (0 errors, 0 warnings)
- `npm run test`: PASS (**13 files, 175/175 tests**)
- `git diff --check`: PASS
- Clean flag-OFF (`236 kB` first load JS) and flag-ON builds both PASS
- `node tests/e2e/day2-3b-regressions.mjs` (flag-OFF `127.0.0.1:3382`, real `<audio>` `playing`/`ended` listeners): **ALL PASS** (`single-part-replay` fired 2nd `ended` on same cached clip with 0 extra `/api/narrate` calls; `mid-story-retry` fired exactly 1 `playing` event after retry — chunk 2 only, zero cached chunk 1 replay; `1501-chars`, `4000-chars`, `retry-after-503`, `replace-and-clear`, `hindi-on-english-ui`, `reset-clears-yaadein`)
- `node tests/e2e/day2-3-yaadein.mjs`: **ALL PASS**
- `node tests/e2e/day2-2g-receiver.mjs` & `day2-2h-regressions.mjs` (flag-ON `127.0.0.1:3381`): verified after flag-ON build

## Day 2.3C · Sample reset, 4,000-char multi-line recipe packing, replay/mid-story retry & source language detection · 26 December 2026 IST · feature/day2-3-yaadein

Follow-up fixes for draft PR #5 (`96ab724`). Production, Vercel settings, hosted SQL, and private mode remain untouched (OFF).

### Fixes completed
- **Reset sample data (`src/features/ApnaApp.tsx`):** `confirmResetSampleData()` now bumps `sessionScopeEpochRef`, clears `narrationQueueRef` and `failedNarrationChunkRef`, revokes deduplicated blob URLs owned by `demoMemories`, `clips`, `narrationCacheRef`, and active `draft`, and resets `demoMemories` to `[createSamplePickleMemory()]`, `selectedMemoryId`, `yaadeinPreset`, `draft`, `replyParentNoteId`, and `callSheetTarget`.
- **4,000-char multi-line recipe translation (`src/lib/server/sarvam/translate.ts`):** When Yaadein's `maxChunks` (6) is exceeded by line-by-line splits (such as 8 × 499-char lines + newline), added a bounded word-packing fallback up to 990 chars per chunk (≤ 5 chunks for any 4,000-char input). Radio's default 4-chunk limit and Zod's 4,001 rejection remain intact.
- **Full replay & mid-story chunk retry (`src/features/ApnaApp.tsx`, `src/features/YaadeinDetailView.tsx`):** Passed `isCompleted` into `YaadeinDetailView` so replaying after natural end starts back at index 0. Added `failedNarrationChunkRef` so retrying after a mid-story 503 resumes directly at the failed segment without re-requesting/replaying earlier segments.
- **Composer source language detection (`src/features/YaadeinComposer.tsx`):** Non-document stories now detect clearly Hindi (`hi-IN`) or clearly English (`en-IN`) approved text instead of blindly inheriting the UI locale, so Hindi typed on an English screen translates via Mayura before English Bulbul narration.

### Verification
- `npm run typecheck`: PASS (0 errors)
- `npm run lint`: PASS (0 errors, 0 warnings)
- `npm run test`: PASS (**13 files, 175/175 tests**, including exact 8-line 4,000-char newline & period fixtures + 4,001 rejection)
- `git diff --check`: PASS
- Clean flag-OFF (`236 kB` first load JS) and flag-ON builds both PASS
- `node tests/e2e/day2-3b-regressions.mjs` (flag-OFF `127.0.0.1:3382`): **ALL PASS** (`1501-chars`, exact `4000-chars`, `mid-story-retry`, `retry-after-503`, `replace-and-clear`, `hindi-on-english-ui`, `reset-clears-yaadein`)
- `node tests/e2e/day2-3-yaadein.mjs` (**2/2 back-to-back runs**): **ALL PASS**
- `node tests/e2e/day2-2g-receiver.mjs` & `day2-2h-regressions.mjs` (flag-ON `127.0.0.1:3381`): verified after flag-ON build

### Remaining / Deferred
- Private durable Yaadein persistence (`20261226000005_yaadein.sql`, `APNA_PRIVATE_YAADEIN_ENABLED`) remains intentionally deferred / disabled in PR #5.
- Local browser suites use deterministic mocks + playable PCM WAV; live Preview re-verification and merge decision remain with Rupak and Codex.

## Day 2.3B · Ordered long-text narration, 4,000-char Mayura, retry ownership, replace-clear & Demo reply consent · 26 December 2026 IST · feature/day2-3-yaadein

Follow-up fixes for real-Preview findings on draft PR #5 (`398377b`). Production (`https://apna-home-radio.vercel.app/`), both private flags, and hosted Supabase remain untouched (OFF).

### Fixes completed
- **4,000-char translation (`src/lib/server/sarvam/translate.ts`, `POST /api/yaadein/translate`):** Added optional `maxChunks` to `TranslateInput` (default `4` preserved for Radio; Yaadein passes `6` so 4,000-char recipes no longer return HTTP `413`).
- **Ordered multi-chunk narration (`src/features/ApnaApp.tsx`, `src/lib/yaadein-selectors.ts`):** Added `narrationQueueRef` so `<audio onEnded>` automatically fetches and plays every segment in order through the single shared audio element; fixed `cut + 1` boundary in `chunkTextForNarration`. Clears queue on `clearPlayer`, navigation, removal, and logout.
- **Pending vs playable retry ownership (`src/features/ApnaApp.tsx`):** `activeAudioKey` is no longer set until a narration response succeeds (or hits cache). On 503/timeout/malformed audio, `activeAudioKey` and `narrationAudioUrl` clear so tapping Listen again retries the exact same approved memory instead of falling back to `edition.spokenScript` (`"Namaste from Ghar ki khabar."`).
- **Complete photo replacement (`src/features/YaadeinComposer.tsx`):** `hasMeaningfulEdits` now covers recorded audio, active recording, title, date, and place. Validates & decodes the new image **first** (preserving the draft on invalid file), then detaches `recorder.onstop`, stops tracks, revokes old URLs, discards recording, and clears title/date/place/question/story/OCR/provenance.
- **Demo reply consent (`src/features/ReviewView.tsx`, `src/features/ApnaApp.tsx`):** Public Demo reply review now shows **`Send only` / `सिर्फ़ जवाब भेजें`** as default and **`Send & save to Yaadein` / `भेजें और यादों में सहेजें`** as explicit opt-in, linking one memory to the exact note/parent and protecting shared audio blob revocation on memory removal. Private `Send & save` stays disabled/hidden while durable private Yaadein persistence is deferred.

### Verification
- `npm run typecheck`: PASS (0 errors)
- `npm run lint`: PASS (0 errors, 0 warnings)
- `npm run test`: PASS (**13 files, 174/174 tests**, including new 4,000-char translate route test)
- `git diff --check`: PASS
- Clean builds: flag-OFF (`236 kB` first load JS) and flag-ON both PASS
- `node tests/e2e/day2-3b-regressions.mjs` (flag-OFF `127.0.0.1:3382`): **ALL PASS** (`1501-chars` 2 chunks, `4000-chars` 4 chunks with `"Add the spices last."`, `retry-after-503` exact memory retry, `replace-and-clear`)
- `node tests/e2e/day2-3-yaadein.mjs` (**2/2 back-to-back runs**): **ALL PASS**
- `node tests/e2e/day2-2g-receiver.mjs` & `day2-2h-regressions.mjs` (flag-ON `127.0.0.1:3381`): verified after flag-ON build

### Remaining / Deferred
- Private durable Yaadein persistence (`20261226000005_yaadein.sql`, `APNA_PRIVATE_YAADEIN_ENABLED`) remains **deferred / disabled** in this public PR.
- Hosted `20261226000004`, migration-history reconciliation, real Email OTP, WebSocket, and physical handset QA remain separate activation items.

## Day 2.3A · Bilingual narration, Voice story, safe replace & fail-closed private Yaadein · 26 December 2026 IST · feature/day2-3-yaadein

Follow-up fixes for draft PR #5 (`899574e`). Production (`https://apna-home-radio.vercel.app/`), `NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED`, and hosted Supabase remain untouched (OFF).

### Fixes completed
- **Real bilingual narration & asset-keyed shared player:**
  - Added `POST /api/yaadein/translate` reusing `translateWithMayura` (verbatim translation preserving quantities/negation/dates, same-language bypass, never summarizes).
  - `YaadeinDetailView` now translates approved text via `/api/yaadein/translate` **before** passing the translated text to Bulbul (`/api/narrate`), shows `"Show original"` alongside translated text, and cancels stale fetches on language switch/back/remove.
  - `ApnaApp` keys playable assets strictly (`yaadein:<id>:narration:<lang>:<len>` / `yaadein:<id>:original`) and uses `overrideAudioUrl` on the single shared `<audio>` element so switching memories never reuses another memory's clip.
  - `requestNarration` chunks text safely via `chunkTextForNarration` (avoiding silent truncation above 1,500 chars).
- **Voice story & Photo voice recording:**
  - Added real Record / Stop / Play clip / Re-record / Discard / Saaras transcription review controls inside `YaadeinComposer` for both `voice` and `photo` modes (never auto-requests mic permission; typed fallback stays available).
  - Grounded `"Ask ... next time"` never targets the viewer themselves.
- **Safe file replacement & server hardening:**
  - Replacing an edited/analysed image now shows an explicit confirmation banner before clearing prior draft text, observation, OCR, checkbox, provenance, and generating a fresh operation ID.
  - `vision.ts`: `maxRetries: 0` (no automatic paid retries) and rejects truncated `finish_reason === "length"` output.
  - `document-ai.ts`: refuses hardcoded fallback secret outside test env; `secure` flag set on scope cookie for HTTPS requests.
- **Fail-closed private Yaadein:**
  - When `isPrivateMode` is true and server-side `APNA_PRIVATE_YAADEIN_ENABLED` is not enabled, `YaadeinView` hides creation/saving with an honest unavailable notice and `ApnaApp` refuses in-memory private saves.

### Verification
- `npm run typecheck`: PASS (0 errors)
- `npm run lint`: PASS (0 errors, 0 warnings)
- `npm run test`: PASS (**13 files, 173/173 tests**; 6 new route/adapter tests in `tests/yaadein-routes.test.ts`)
- `git diff --check`: PASS
- Clean builds: flag-OFF (`235 kB` first load JS) and flag-ON (`238 kB` first load JS) both PASS; all 4 `/api/yaadein/*` routes compiled.
- `node tests/e2e/day2-3-yaadein.mjs` (observable waits, run **2/2 back-to-back** on flag-OFF `127.0.0.1:3382`, mocked APIs + real PCM WAV): **ALL PASS** (including replace-draft confirmation, Voice story Record button, Mayura translate → Bulbul Hindi text, fresh narration per memory, grounded question, search/reset, remove, cold reload).
- `node tests/e2e/day2-2g-receiver.mjs` (flag-ON `127.0.0.1:3381`): **Checks 1–7 ALL PASS** (`currentTime=0.47s`).
- `node tests/e2e/day2-2h-regressions.mjs` (flag-ON `127.0.0.1:3381`): **`expiry`, `withdraw`, `withdraw-207`, `page-limit-49`, `page-limit-50` ALL PASS**.

### Remaining / Unverified
- Preview `/api/health` reported `sarvamConfigured=false` on PR #5 during independent review — live unmocked Gemma 4 + Document AI + Mayura + Bulbul smoke remains **BLOCKED** until tested against an environment with `SARVAM_API_KEY` configured.
- Hosted `20261226000004` + `20261226000005` migrations, real Email OTP, WebSocket, and physical handset QA remain open.

## Day 2.3 · Yaadein + Virasat · 26 December 2026 IST · feature/day2-3-yaadein

Built from `origin/main` (`8c5a88f7c0014524bf3fa059e0201b9adb004114`, PR #4 merged). Production `https://apna-home-radio.vercel.app/` and `NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED` remain untouched (OFF). No hosted SQL applied and migrations 1–4 untouched.

### What was added
- **Contracts, selectors & image normalization:**
  - `src/lib/yaadein-contracts.ts` — typed `YaadeinMemory`, `PhotoAnalysisResponse`, `DocumentJobStartResponse`, `DocumentJobStatusResponse`, server-only `isPrivateYaadeinEnabled()` gate (default OFF).
  - `src/lib/yaadein-selectors.ts` — strict `Asia/Kolkata` date-only `isOnThisDay` (earlier year only, leap-day safe), `getOnThisDayCandidate` (respects `hide-for-today`, `resurfaceEnabled`, revocation), audience-scoped `filterYaadeinMemories`, `canViewMemory` / `canRemoveMemory`, magic-byte `validateImageSignature`, `validateIncomingImageFile`, `chunkTextForNarration`, `sanitizePlainText`, and `createSamplePickleMemory()`.
  - `src/lib/image-normalize.ts` — client-side orientation/downscale (`1600px` max edge, JPEG ≤ 3 MiB, EXIF/GPS stripped, clear HEIC/empty/oversized recovery errors).
- **New Sarvam integrations (server-side only):**
  - `src/lib/server/sarvam/vision.ts` + `POST /api/yaadein/photo` — **Sarvam Token Factory Gemma 4 vision** (`POST /v2/chat/completions`, `model: "gemma4"`). One short, editable observation about visible objects only.
  - `src/lib/server/sarvam/document-ai.ts` + `POST /api/yaadein/document` + `POST /api/yaadein/document/status` — **Sarvam Document AI Parse** (`POST /doc-ai/v1/job/parse` using `language`, polling `status` and `results`, HMAC-signed expiring opaque job handles bound to an HttpOnly session scope cookie, default 45-day retention disclosure).
- **UI (preserving APNA V4 design system):**
  - `src/features/YaadeinView.tsx` — archive list, labelled fictional *"Dadi's mango pickle"* sample with `"Try this photo"` / `"Try this recipe"`, `"Add a memory"` bottom sheet, local search with no-match reset, single `"On this day"` card (`Hide for today` / `Don't show this again`).
  - `src/features/YaadeinComposer.tsx` — Photo & Virasat composers with pre-upload disclosure, cancel/abort, zoomable original comparison, editable text, and mandatory *"I've checked the text"* / *"मैंने लिखावट से मिला लिया है"* checkbox for Virasat before save.
  - `src/features/YaadeinDetailView.tsx` — full uncropped photo + recipe page toggle, provenance pill, English / हिन्दी toggle, shared-player narration, genuine original recording control (when present), grounded `"Ask Dadi next time"` question → safe Calls preview, author-only Remove confirmation.
- **Fixtures (local, rights-cleared):**
  - `public/samples/mango-pickle-jar.jpg` (still-life glass jar + spices, zero text/logos/faces).
  - `public/samples/handwritten-pickle-recipe.jpg` (clean blue-ink Devanagari Hindi notebook page fixture — visually verified; real messy handwriting QA remains separate).
- **Private persistence candidate (NOT applied):**
  - `supabase/migrations/20261226000005_yaadein.sql` (strict RLS, author-only updates/revocation, idempotent `client_op_id`, `check (kind <> 'document' or text_checked = true)`). Gated behind `APNA_PRIVATE_YAADEIN_ENABLED=true`.

### Verification (`feature/day2-3-yaadein`)
- `npm run typecheck`: PASS (0 errors)
- `npm run lint`: PASS (0 errors, 0 warnings)
- `npm run test`: PASS (**12 files, 167/167 tests**; 13 new tests in `tests/yaadein.test.ts`)
- `git diff --check`: PASS
- Clean builds: flag-OFF (`232 kB` first load JS) and flag-ON (`235 kB` first load JS) both PASS; all 3 `/api/yaadein/*` routes compiled.
- `node tests/e2e/day2-3-yaadein.mjs` (flag-OFF `127.0.0.1:3382`, mocked APIs): **ALL PASS** (no auto-upload, Gemma 4 observation, Document AI polling + OCR `७`→`२` correction + checkbox gate, grounded Hindi question → Call preview, search/reset, remove, cold reload clears demo state).
- `node tests/e2e/day2-2g-receiver.mjs` (flag-ON `127.0.0.1:3381`): **Checks 1–7 ALL PASS** (`currentTime=0.62s`).
- `node tests/e2e/day2-2h-regressions.mjs` (flag-ON `127.0.0.1:3381`): **`expiry`, `withdraw`, `withdraw-207`, `page-limit-49`, `page-limit-50` ALL PASS**.

### Pending / Not Verified in This Session
- Live unmocked Gemma 4 vision & Document AI Parse smoke calls against Sarvam API (requires live provider check on authorized dev/preview).
- Real messy handwritten-page Document AI QA (fixture is clean blue-ink Devanagari).
- Applying `20261226000004` + `20261226000005` in an isolated DB sandbox, migration-history reconciliation, real Email OTP, WebSocket, and physical handset QA.

## Day 2.2I · Full 50-note page eviction & deterministic expiry test · 26 December 2026 IST · feature/day2-family-sync

Fixes the 50-note boundary edge case found on `c3c08ba`. Demo mode, V4 layout, sender UUID routing, and all five Sarvam integrations remain unchanged. No merge, hosted SQL, or production flag change performed.

- **Full-page eviction (`src/features/ApnaApp.tsx`):** Removed the `!privateFamily.inboxHasMore` guard from selected-note reconciliation and removed stale `selectedPrivateNote` fallbacks in `activePrivateNote`, `resolvedClipNoteId`, and `handleSharePrivate` reply-parent validation once a newer successful `GET /api/family/notes` completes (`inboxSyncVersion > selectedPrivateSyncVersion`). When omitted on a full 50-note page, the app clears the selection immediately with neutral copy (does not falsely claim withdrawal). Transient network failures and freshly sent optimistic notes remain safe.
- **Deterministic `expiry` + `49`/`50` regressions (`tests/e2e/day2-2h-regressions.mjs`):** `expiry` now establishes the household first, triggers a later 401 refresh held open via a Promise gate until after sign-out, releases it, verifies `localStorage` remains `null`, and reloads without reinjecting. Added `page-limit-49` and `page-limit-50` browser checks verifying hero/inbox clear, CTA reset, and no cached Hindi radio reopen.
- **Verification:**
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors, 0 warnings)
  - `npm run test`: PASS (**11 files, 154/154 tests**)
  - `git diff --check`: PASS
  - Clean builds: flag-ON (`224 kB` first load JS) and flag-OFF both PASS
  - `node tests/e2e/day2-2g-receiver.mjs`: **Checks 1–7 ALL PASS** (`currentTime=0.62s`)
  - `node tests/e2e/day2-2h-regressions.mjs`: **`expiry`, `withdraw`, `withdraw-207`, `page-limit-49`, `page-limit-50` ALL PASS**
- **Remaining live activation items (separate from local mocks):** Real multi-context Supabase + Email OTP + WebSocket QA, `20261226000004_limit_family_table_grants.sql` + migration-history reconciliation, and physical phone handset QA.

## Day 2.2H · Pending refresh race & removed-note reconciliation · 26 December 2026 IST · feature/day2-family-sync

Follow-up fixes for the two reproducible client-state issues found on `730bdd2`. Demo mode, V4 layout, sender UUID routing, and all five Sarvam integrations remain unchanged. No merge, hosted SQL, or production flag change performed.

- **Pending refresh vs sign-out (`src/features/usePrivateFamily.ts`):** `refreshSession` now tracks `sessionEpochRef`, `expectedUserId`, `refreshAbortRef`, and `refreshEpochRef`. Sign-out and account switching synchronously cancel/abort any in-flight refresh. Late responses are ignored before `persistSession`, request replay in `authFetch`, and state cleanup while preserving single-flight rotation within the same session epoch.
- **Removed-note reconciliation (`src/features/usePrivateFamily.ts`, `src/features/ApnaApp.tsx`):** Added `inboxSyncVersion` (incremented only on successful `GET /api/family/notes` responses) and `inboxHasMore` (`notes.length >= 50`). Added `evictPrivateNoteState(noteId)` to abort in-flight edition/TTS requests, revoke clip/narration blob URLs, clear matching cache entries, clear hero/selection/reply target, and return to Ghar if currently on Radio. Transient network errors and freshly saved optimistic notes are preserved. HTTP `207` partial-cleanup responses (`withdrawn: true, storageCleaned: false`) still evict the note immediately while displaying the honest cleanup-pending notice.
- **Verification:**
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors, 0 warnings)
  - `npm run test`: PASS (**11 files, 154/154 tests**)
  - `git diff --check`: PASS
  - Clean builds: flag-ON (`224 kB` first load JS) and flag-OFF both PASS
  - `node tests/e2e/day2-2g-receiver.mjs` (flag-ON `127.0.0.1:3381`, mocked APIs + real PCM WAV): **Checks 1–7 ALL PASS** (`currentTime=0.55s`)
  - `node tests/e2e/day2-2h-regressions.mjs` (flag-ON `127.0.0.1:3381`): **`expiry`, `withdraw`, and `withdraw-207` ALL PASS**
- **Note:** Browser tests use deterministic mocked APIs and local fixtures, not live Supabase/OTP/WebSocket/Sarvam. Real multi-context Supabase/OTP/WebSocket QA, `20261226000004_limit_family_table_grants.sql` + migration-history reconciliation, and physical phone handset QA remain separate activation items before enabling Private Mode in production.

## Day 2.2G · Private receiver, reply and logout isolation · 26 December 2026 IST · feature/day2-family-sync

Fixes the 7 reproducible client-state and receiver issues found on PR #4 (`017afa3`). Demo mode, V4 layout, sender UUID routing, and all five Sarvam integrations are preserved. No merge, hosted SQL, or production flag change performed.

- **Session-scoped teardown (`src/features/usePrivateFamily.ts`, `src/features/ApnaApp.tsx`):** `signOut()` bumps `sessionEpochRef` and clears local session, family, members, notes, edition, active selection, reply target, drafts, request IDs, caches, object URLs, and playback state **synchronously before** awaiting `/api/family/auth/logout`. Account/family scope transitions trigger the same reset. Delayed/failed remote logout cannot leak private content into demo Ghar or signed-out Listen.
- **Private note selection & locale (`src/lib/selection.ts`, `src/features/ApnaApp.tsx`, `src/features/RadioView.tsx`):** Added `isAuthorisedPrivateNote` and `canReplyToPrivateNote` (separate from demo `visibleNotes` sandbox guard). Opening an incoming private note requests the member's `preferred_locale` first (`hi-IN` for Dadi), fetches signed audio URL safely with error/retry state, enables bidirectional language switching on the same source, hides sample/Sharma content across Ghar, Calls, Family, Yaadein, MiniPlayer, and desktop rail, and prevents Sharma `hindiName` overrides on private speaker labels.
- **Locked private reply:** Replying locks `parentNoteId` and sender `recipientUserId` through Record → Review → Retry → POST, passes `replyRecipientUserId` to `ReviewView`, blocks sends if the parent is withdrawn or sender is removed, and hides demo/tab-expiry wording.
- **Automated checks:**
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors, 0 warnings)
  - `npm run test`: PASS (**11 files, 154/154 tests**; 8 tests in `tests/private-routing.test.ts`)
  - `git diff --check`: PASS
  - Clean builds: `NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED=true` PASS (`223 kB` first load JS), `NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED=false` PASS
- **Playwright UI verification (`tests/e2e/day2-2g-receiver.mjs`, local flag-ON build on `127.0.0.1:3381`, deterministic mocked APIs + real playable PCM WAV):**
  - Checks 1–7: **ALL PASS** (Fixture Home isolation, initial `/api/edition` `hi-IN`, Reply visible, original recording visible & `currentTime=0.57s`, `hi-IN` ↔ `en-IN` switch, delayed/failing remote logout clears `"Private train update"` immediately, signed-out Listen does not expose `"The train is late."`).
  - Locked reply POST verified: `recipientId === Rohan UUID`, `parentNoteId === TRAIN_NOTE_ID`, reload persistence confirmed.
  - Note: These Playwright checks use mocked API responses and local fixtures; they are distinct from real Supabase/OTP/WebSocket/Sarvam testing. The earlier Day 2.2D `861 ms` Realtime result belongs to `a47d4ea`, not this revision.
- **Remaining activation items (before enabling Private Mode in production):**
  - Real multi-context Supabase + Email OTP + WebSocket QA on this exact SHA
  - Apply `20261226000004_limit_family_table_grants.sql` on hosted DB and reconcile migration history
  - Physical phone handset QA (mic + audio playback)
  - Verify HTTP `207` partial storage-cleanup handling end to end

## Production verification · 25 December 2026 IST

Antigravity's post-merge report confirms [the public demo](https://apna-home-radio.vercel.app) served `fb8209094d9dbb1c1e3333e3489d51c32dbf7912`. The prior healthy deployment remained available. This closes the alias check below. The following results are from the owner's report.

- Signed-out home and health returned 200. A simulated Chromium microphone produced WebM/Opus on the live site. Saaras returned 200 in 3,720 ms. Correcting the greeting from “Dottie” to “Dadi” selected the right recipient. English and Hindi editions returned 200 in 1,224 and 3,580 ms. The Hindi edition preserved the possible visit and unconfirmed ticket.
- A separate production Bulbul request returned a 241,070-byte RIFF/WAV in 3,237 ms. The browser capture showed generation in progress. Confirm generated Hindi audio actually starts in the production player on the next demo. Original voice playback was observed at 0.48 s. No overlapping players, page exceptions, console errors or overflow at 390 × 844 and 1280 × 800. Reload cleared the demo. A physical phone remains untested.
- All four expected Production variable names were reported present. Before private development, match the configured Supabase target to the connected project without logging values. Presence alone does not verify auth or household isolation. No private delivery, schema or storage changes in this checkpoint.
- Post 4 screenshots were captured separately from the same app code locally with fictional audio and a simulated transcript. Use them as demo illustrations. They do not establish production timing or provider results.

## Live WebM acceptance · 25 December 2026 IST

**Release** — [PR #1](https://github.com/rupakbera21/apna/pull/1) was merged into main as `fb8209094d9dbb1c1e3333e3489d51c32dbf7912`. GitHub reported zero file differences from the tested head, and the Vercel status on the merge commit succeeded. For this release the exact-SHA local live test was accepted in place of hosted Preview live audio. This follow-up on feature/updates only updates the handoff.

**Next check** — Have Antigravity verify the production alias [apna-home-radio.vercel.app](https://apna-home-radio.vercel.app) serves the merge SHA. Check signed-out home, health, one fictional browser recording, review, Hindi narration, original replay and sample reset. Keep actual handset results separate. If a regression is confirmed, report it before any rollback. The previous healthy baseline is `7212da38a5ffa4d0de07ca1f603826e39780be0f`. No database rollback is needed for this release.

Rupak supplied Antigravity's report on `ad3cbeedb2d0753964b6f50d39b6ed1f94ae701e`. This supersedes the open live WebM item below. The app still runs as a tab-only demo.

- **Passed locally with real Sarvam.** A clean production build passed 52 tests. Chromium used synthetic English speech as mic input and recorded it via MediaRecorder. Two WebM/Opus clips (127,922 and 127,902 bytes) reached live Saaras through APNA. Both returned HTTP 200 in 1,132 and 935 ms respectively. Friday and the unconfirmed ticket survived transcription.
- **Recipient safety and playback passed.** The greeting was heard as “Dottie”. Sharing stayed blocked until the greeting was corrected or a recipient chosen. After editing, the app selected Dadi and replayed the original. The Hindi edition kept the uncertainty (4,438 ms). Bulbul responded in 1,797 ms. Switching back to the original worked. The report recorded zero console errors or page exceptions and at most one active player.
- **Scope.** Antigravity verified the Ready Preview SHA and reported that the Sarvam key was scoped only to Production. Hosted Preview live recording and physical phone audio remain untested. The previous signed-out production home and health returned 200 with Sarvam configured. Prior known baseline on main was `7212da3`. Do not equate its health check with a new release check.
- **Private mode.** Read-only Supabase inventory found the connected apna project healthy, with no public tables, recorded migrations, buckets or public/storage policies. No migration was applied. This coding environment has no application keys. Confirm the deployment's target matches the connected project before any database writes. Keep the public demo isolated while developing and testing private delivery, consent and revocation.
- **Quality follow-up.** Check natural Hindi for weekday and food names, the C story's aggregate certainty tag and time to first audio on future demo runs. No V4 layout changes in this checkpoint.

## PR 1 recording and live QA · 25 December 2026 IST · feature/updates

Test and documentation checkpoint only. App code, dependency lock and V4 are unchanged from `56315b6`. PR #1 was open in draft and main was `7212da3` at the last GitHub check. The current demo is isolated to one tab. No database, deployment settings or secrets changed here.

| Evidence | Result |
| --- | --- |
| Owner's Antigravity report on a clean local production build of `56315b6` with live Sarvam | EN and HI returned 200 for all three stories. A kept the visit possible and the ticket unconfirmed. B moved the interview from Monday to Wednesday with no A details. C kept Tuesday definite and Sunday possible. Hindi C had incorrect aggregate certainty (`tentative` instead of `mixed`). |
| Provider audio in that report | Bulbul produced a 395,644-byte Hindi WAV in 15.48 s on one request. Saaras transcribed that WAV in 839 ms. Browser WebM acceptance by live Saaras is still open. |
| Local Chromium 158, 390 × 844, synthetic mic, real MediaRecorder and Next production server, mocked Saaras | Recorded about five seconds. Browser sent `audio/webm;codecs=opus`. The serialized provider part was `audio/webm`, `note.webm`, `en-IN`, `saaras:v4`. All 85,441 bytes matched on the forced 400 and manual retry 200. ffprobe identified mono Opus at 48 kHz. The transcript populated and the original played after an edit. |
| Hosting and device coverage | Antigravity reported the Sarvam variable present only in Production. Preview build success alone cannot confirm live APIs. Authenticated preview recording and physical phone checks remain untested. |

Regression coverage in `tests/transcribe-mime.test.ts` runs the client helper through the actual route, serializes both multipart requests and checks Hindi locale, payload and manual retry with a mocked provider. No credentials are required. Local Node 24 checks passed with 52/52 Vitest cases, typecheck, lint (two existing font/logo warnings) and a production build (123 kB first load on Ghar).

**Next check** — Match the deployed preview to the latest PR head. Use normal authenticated access and a trusted server-side configuration. Record one fictional sentence through the app in Chromium. Confirm the WebM request, live Saaras result, review, edit, recipient, Hindi playback and original replay. If Preview is unavailable, collect live local evidence on the same SHA and keep the hosted result open. Keep protection on and do not use automation bypasses. Record the device type separately. Verify the signed-out demo and previous healthy deployment before promotion.

**Follow-up** — Improve conversational Hindi for weekday names and familiar foods. Check mixed certainty on unseen phrasings. The radio displays the certainty note, which retained both claims in this run. Measure time to first audio again during the next normal demo before attributing a cause. Private pairing and consent remain the next development milestone.

Earlier entries below describe their own revisions.

## PR 1 QA follow-up · 25 December 2026 IST · feature/updates

Base `13e8ca8`. Production remains on `7212da3`. Keep this PR in draft while the new preview awaits a live recording. Older status entries are historical.

- Optional script artifacts no longer discard good speech. A malformed headline uses the opening of the verified narration. Unsafe optional text is dropped. A separate Latin name next to a Hindi danda is valid. Numerals and punctuation alone do not establish language.
- The editor has one extra 105B call in total, shared between 429/5xx backoff and output correction. Invalid credentials, exhausted credits and timeouts do not trigger automatic retries. Translation is prepared once before the editing loop.
- If the spoken script remains unusable, the server can return a single checked Mayura translation with the original source ID. This requires valid source aliases, matching language metadata, correct script and a length within the edition limit. Radio names Mayura. No generated question or certainty note is reused. Invalid provenance still fails closed to the reviewed source in the app.
- Client schema validation now loads in parallel with the first edition request. The V4 layout and controls remain unchanged.
- Local verification on Node 24.24.0 and Linux: 51 Vitest tests passed, typecheck passed, lint had the two existing font and logo warnings. The production build passed with 123 kB initial JS on Ghar, down from 137 kB on the prior feature commit. The validator still downloads when needed.
- Local Chromium with synthetic audio and mocked providers: verified the translation label through the Next route, correct source ID and no leaked follow-up. Rechecked mic capture, retry, denial, rapid language changes, original playback, Dadi reply, Papa preview and Ghar widths 360, 390, 430 and 1280. Actual provider behavior and physical devices remain untested on this revision.
- Owner QA on the previous preview reported that the Sarvam key was production-only and preview authentication blocked live testing. For the next check, use a trusted preview with a scoped server-side key and normal authenticated access. No automation bypass or production changes. Supabase is unnecessary for this tab-only demo. Keep any local real-provider evidence separate from preview results.

## Radio checkpoint · 25 December 2026 IST · feature/updates

This is a tab-only demo. No private delivery, archive or real dialler is enabled. Prior entries are historical.

- Base `29aaf1f`, microphone fix `15444ed` (Vercel check successful), then sync of main's README at `7212da3`. This checkpoint follows that sync. Production is unchanged by the feature branch. Use the latest branch SHA for preview verification.
- Share, language change and retry now select one note. The cache includes viewer, recipient, family, parent, source, text and target locale. The initial labelled sample roundup is separate. Review requires a recipient, fixes the parent for replies and keeps manual edits on transcription retry. Selecting a person clears the player. Original clips are indexed by note ID. Sample role switching is not an access-control boundary.
- The server maps compact aliases back to real IDs and permits one correction for invalid model output. No repeat translation on correction. Invalid responses fall back to reviewed text with a radio-only retry. Structural checks cannot guarantee factual accuracy. Verify mixed certainty by ear.
- Dadi has Hindi recorder and review copy, including send only. Replies have no archive question. Calls uses the selected counterparty and stays preview-only. V4 brand, artwork, navigation and layout retained. Local time text waits for splash dismissal to avoid a server/browser hydration mismatch.
- Reproduce locally with Node 24, `npm ci`, `npm run test`, `npm run typecheck`, `npm run lint`, `npm run build` then `npm start -- -H 127.0.0.1`. The repo's e2e script still requires separate Playwright tooling.
- PASS on Linux, Node 24.24.0. 39/39 Vitest tests, typecheck, lint with the two existing font/logo warnings, Next build. Tests include MIME and byte preservation, alias failure, missing credentials, 429, offline, timeout, wrong language, changed audience, mixed claims and locale switching inputs.
- PASS in local Chromium with simulated microphone and mocked API responses. A failed transcription preserved clip bytes and manual edits through retry. Denied mic left typing available. A stream granted after leaving was released. The interview note retained its ID through radio retry, rapid EN → HI → EN ignored stale output, one play started a synthetic WAV and switching to the original used one player. Papa appeared on Calls. The reduced-motion toast stayed inside the viewport and clear of the mini-player. Dadi A+ could reply to her selected source and send only without a saved question. Checked Ghar at 360, 390, 430 and 1280 px. No physical device or live provider claims.
- UNTESTED on the new preview with real Sarvam. The feature alias redirected to Vercel SSO. Check that preview deployment matches the PR head. Keep protection enabled. No database writes or new environment variables. Supabase project access confirmed, app environment wiring still unverified.

### Next acceptance check

Use an authenticated preview of the exact branch SHA. Check the configuration boolean at `/api/health`. If enabled, use one fictional 5–8 second recording about a possible visit and an unconfirmed ticket. Confirm transcription, original replay after an edit, recipient, Hindi uncertainty, first play and Dadi reply. Type the unrelated Papa interview update, switch languages twice and confirm the correct date and call preview. Record platform, HTTP statuses, SHA and pass/fail only. Stop on missing configuration, auth failure, quota exhaustion or repeated errors. Never capture keys, cookies, signed URLs or private recordings.

Next engineering milestone is private pairing, two independent sessions, a third excluded session, private audio and consent/revocation. Keep the signed-out demo isolated. Do not enable a private path until access tests pass. For a regression, revert the affected feature commit through a new commit. No database rollback is needed.

## Microphone checkpoint · 25 December 2026 IST · feature/updates

This section supersedes older status claims below. Keep the V4 visuals frozen.

- Base `29aaf1f` includes CODEOWNERS. Production branch `7212da3` has two additional README changes. Both had successful Vercel checks. Public health reported Sarvam configured. This only proves configuration.
- Mic upload: remove MIME parameters on the outbound Saaras file, preserving bytes, container, filename and language. No change to playback or route validation.
- PASS on Node 24.24.0, Linux: baseline 17 tests, typecheck, lint (two existing font/logo warnings), Next build. Before the change the new WebM/Opus test failed. After the change 24/24 tests including MP4, AAC, Ogg, WAV and a binary retry passed, as did typecheck and targeted lint. Provider mocked. UNTESTED on physical phones and live preview.
- Supabase read-only inventory: project healthy, publishable key available. Zero public tables, migrations, buckets or public/storage policies. No database changes. No local credentials here. Preview and production Supabase variables and Auth settings unverified. Demo remains tab-only.
- Next: verify preview with a fictional mic clip, guard cancellation and edits, then isolate note selection and fix wrong-person Calls. Do not promote an unverified preview.

## Historical notes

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

---

## Day 1 Release Sprint Addendum — 25 December 2026 (IST)
**UI V4 Design Freeze strictly preserved.** Zero CSS, class-name, DOM hierarchy, or animation changes.

### What Was Added
1. **Real Mayura (`mayura:v1`) translation adapter (`src/lib/server/sarvam/translate.ts`):**
   - Runs **BEFORE `sarvam-105b`** inside `POST /api/edition` (no standalone public text translation proxy).
   - `en-IN → hi-IN`: uses `mode: "modern-colloquial"`, `output_script: "fully-native"`, and speaker gender (`Male` for Rohan/Papa, `Female` for Dadi/Anjali).
   - `hi-IN → en-IN`: reverses source/target and omits Hindi-specific options.
   - Safe sentence/word chunking for Mayura's 1,000-character limit (`splitTextForMayura`, max 4 chunks/note).
   - Same-language bypass (`skipped: true`, 0 network calls).
   - Script detection (`detectScriptLocale`) and fused mixed-script word guard (`hasMixedScriptWord`, e.g., catching `"रohan"`).
2. **Edition & Narration Hardening (`edition.ts`, `narrate.ts`, `client.ts`):**
   - Compatible Bulbul v4 Flash speakers per locale: `hi-IN` → `kavya_hi_conversational`, `en-IN` → `simran_en_customer`.
   - Switched to `output_audio_codec: "wav"` with `RIFF`/`WAVE` header verification (`isValidWavBuffer`).
   - Preserves `speakerId` (`authorId`) so family avatars and original-voice matching never break when names appear in Hindi.
   - Tracks safe metadata on edition responses: `usedModels`, `translatedCount`, `sourceLocales`.
3. **Route Safety Guards (`src/lib/server/sarvam/security.ts`):**
   - Same-origin validation (`rejectCrossOrigin`), `Cache-Control: private, no-store, max-age=0`, Bulbul speaker allowlist, soft per-IP rate limiting (defense-in-depth; pair with Vercel Firewall rules for multi-instance production deployments).
4. **Frontend Hindi & State Hardening (`src/features/ApnaApp.tsx`):**
   - Fixed `handleSwitchLanguage` rollback bug (never relabels old text on failure).
   - Stale-response sequence guards (`editionReqSeqRef`, `narrationReqSeqRef`).
   - Tab-local edition cache keyed by `(targetLanguage + ordered note IDs + transcripts)`.
   - Dadi's `खबरें सुनें` auto-requests the latest `hi-IN` edition if missing (never auto-plays).
   - Reply `parentNoteId` preserved from Radio / Dadi's `जवाब भेजें` and cleared for fresh notes.
   - Original voice toggle scoped strictly to matching `latestOriginalAuthorId`.

### Verified Results (25 Dec 2026)
- `npm run typecheck`: **PASS**
- `npm run lint`: **PASS** (0 errors, 1 intentional `<img>` warning in `BrandLogo.tsx`)
- `npm run test`: **PASS** (**17/17** across `tests/sarvam-contracts.test.ts` & `tests/mayura-and-safety.test.ts`)
- `npm run build`: **PASS** (11/11 static pages, 4 dynamic API routes, First Load JS `121 kB`)
- **Live 4-model smoke test (`POST /api/edition`, `POST /api/narrate`, `GET /api/health`):** **ALL 4 CASES PASS (`200 OK`)**
  - Case 1 (Rohan EN → Dadi HI): `usedModels: ["mayura:v1", "sarvam-105b"]`, `translatedCount: 1`, `speakerId: "rohan"`, `certainty: "tentative"`, pure Devanagari `"रोहन"` headline, masculine `"आ सकता हूँ"`, `3476 ms`
  - Case 1 Bulbul HI WAV: `kavya_hi_conversational`, `307,760` bytes (`RIFF`), `1087 ms`
  - Case 2 (Unrelated interview note): `usedModels: ["sarvam-105b"]`, `translatedCount: 0`, `leakDetected: false`, `569 ms`
  - Case 3A (Dadi HI → HI bypass): `usedModels: ["sarvam-105b"]`, `translatedCount: 0`, `speakerId: "dadi"`, `364 ms`
  - Case 3B (Dadi HI → EN): `usedModels: ["mayura:v1", "sarvam-105b"]`, `translatedCount: 1`, `speakerId: "dadi"`, `1181 ms`
  - Case 3B Bulbul EN WAV: `simran_en_customer`, `311,000` bytes (`RIFF`)

### Optional / Future Sarvam Products (Plan Only — Not Built Today)
- **Sarvam Prism (`sarvam-prism`):** Deferred cleanly until after production URL is live and verified, to protect release stability.
- **Dictate:** Turn opted-in story interviews into structured recipe steps in Virasat (no invented ingredients). Go/No-Go: Day 3 if archive flow passes.
- **Token Factory (`embeddinggemma-2`):** Semantic search across saved Virasat stories (*"दादी की रसोई"*). Go/No-Go: only once persisted household memory archive exists.
- **Document AI:** Optional handwritten family recipe scan import with attribution. Go/No-Go: post-hackathon / Day 4 stretch.
- **Content Studio:** Optional authorised family video dubbing with stock voices (no cloning). Go/No-Go: defer unless video input flow is approved.
- **Voice Agents:** Consented user-initiated phone bulletin for non-smartphone relatives. Go/No-Go: defer (requires telephony & cost approval).
- **Cowork:** Private weekly family digest draft for human review. Go/No-Go: defer if it duplicates Family Radio.

### 45-Second Demo Shot List (Synthetic / Consented Data Only)
1. **0–6s:** Fresh load → soft breathing splash → `Good morning, Rohan` on Ghar.
2. **6–16s:** Tap terracotta mic → record Rohan's Friday mango pickle note → review transcript & tap **Share & open radio**.
3. **16–28s:** Switch to **हिन्दी** → hear Bulbul Hindi edition (`kavya_hi_conversational`) with source pill `Hindi edition · Bulbul` & animated radio glow.
4. **28–36s:** Tap **Listen to Rohan's original voice** → show honest source pill swap (`Original voice · Rohan`).
5. **36–45s:** Switch to **Dadi** (`A+` Reading Mode) → tap **जवाब भेजें** → short Hindi reply → end on clean Call Preview bottom sheet.

### Vercel Production Release (Verified Signed-Out)
- **Team / Project:** `rupak-bera-s-projects/apna` (connected to `rupakbera21/apna` `main`)
- **Production URL:** `https://apna-home-radio.vercel.app` *(only active public production domain on project `apna`; `apna-beige.vercel.app` alias removed)*
- **Deployment ID:** `dpl_GmXhvVMNVAXwhrCH6dwSurc4EQM5` (from commit `d4a7123`)
- **Fix applied for Vercel build:** Replaced `next/font/google` loader with Google Fonts stylesheet `<link>` in `src/app/layout.tsx` (preserving exact `Fraunces`, `DM Sans`, and `Noto Sans Devanagari` fonts/weights) to resolve a Linux `next@15.5` font loader crash.
- **Env vars configured on Production:** `SARVAM_API_KEY` (Secret type; never printed or committed).
- **Signed-out live checks (no cookies, no auth):**
  - `GET /` → `200 OK`
  - `GET /icon.svg` & `GET /apple-icon.png` → `200 OK`
  - `GET /api/health` → `200 OK` (`sarvamConfigured: true`)
  - `POST /api/edition` (Rohan EN → Dadi HI) → `200 OK`, `3458 ms`, `usedModels: ["mayura:v1", "sarvam-105b"]`, `translatedCount: 1`, `speakerId: "rohan"`, `certainty: "tentative"`
  - `POST /api/narrate` (`bulbul:v4-flash`, `kavya_hi_conversational`) → `200 OK`, `3202 ms`, `362,290` bytes (`RIFF`/WAV)
  - `POST /api/notes/transcribe` (`saaras:v4`) → `200 OK`, `3161 ms`, Hindi round-trip transcript matched
- **Security note for public traffic:** Routes enforce same-origin checks, `Cache-Control: private, no-store`, payload/speaker limits, and soft per-IP rate limiting. For multi-instance public spend caps, add a project-scoped Vercel Firewall rate-limit rule in the Vercel dashboard.
- **30-second manual phone check (pending physical device):** Open `https://apna-home-radio.vercel.app` on phone → tap mic → record 5s English note → review → share → switch to **हिन्दी** → tap Play → tap **Listen to original voice**.

## Day 4.4 · Family clips in Yaadein

Branch `feature/day4-4-content-studio` starts at Day 4.3 commit d71a49c. Keep PR #16 separate. No database changes.

- Open a demo family's Yaadein → Dub a family clip. Choose a short, authorised WAV, MP3 or MP4 up to 4 MB. Compare the original and AI export before deciding whether to share outside APNA. APNA does not send these clips to family or save them to the archive. Closing the sheet clears its local preview.
- Hosted/manual path opens [Sarvam Content Studio](https://indus.sarvam.ai/creator-studio) in another tab. No file, settings or credentials pass through the link. Repeat the language and voice settings there, disable cloning for a preset, export, then select the export back in APNA. The external editor controls its own consent and billing. APNA cannot verify the identity of imported clips or speakers.
- For a trusted local test only, provide a server-side SARVAM_API_KEY with Dubbing access and APNA_STUDIO_ENABLED=true in .env.local, restart with `npm run dev -- --hostname 127.0.0.1`. Never expose this local service through a tunnel. The server blocks Vercel deployments. Only a deliberate upload starts a paid job. Use a short recording of your own voice. Preset Ishita is the default. Voice preservation requires explicit permission from every speaker in addition to upload consent. These confirmations are self-attestations.
- [API contract](https://docs.sarvam.ai/creative/api/dubbing/overview) uses one target and one export per job. APNA checks file signatures, not duration or content. Signed Azure upload never receives API credentials. A one-hour HttpOnly ticket scopes polling. Status retries only check the existing job. Closing does not cancel billing or erase files held by Sarvam. Keep temporary export links private. For a hosted automatic flow first add authentication, durable spend limits and a retention/withdrawal policy.
- Offline QA with `npm run test` and `node tests/e2e/day4-4-studio.mjs` against 127.0.0.1:3444. Live provider, audio quality and export playback require an authorised real clip. Language selectors cover APNA's 11 locales. Sheet instructions currently use Hindi or English.

### Day 5 voice refinement
- Preserve familiar Bengali address in Mili's message. Expected “মিলি বলছে, মা কেমন আছো তুমি?” Avoid mixing “আছেন” with “তুমি”. Compare approved input, translation, narration and playback separately.
- Review Pihu tap narration cadence and warmth separately from household character voices. Keep Day 4.3 voice profiles unchanged during the audition.

## Day 4.5 · Your week at home

Local branch feature/day4-5-family-briefing builds on f4d5b45. In the public demo, tap Pihu’s weekly row on Ghar or the elder home. It uses seven IST calendar dates including today through now. Review incoming notes, event mentions, tentative plans, linked replies and call reminders. Active plans are shown independently of the seven-day note window. The selected contact opens the existing call preview, note composer or editable reminder. No automatic dial, send or calendar write. Demo state is session-only.

The summary is a local rules-based view. Question and event keywords are hints, not a complete language classifier. Only explicit parent-linked responses to the author mark an item answered. The current Calls suppression and household/member visibility checks apply. Excluded private mode. Titles cover all APNA locales. Detailed labels use English, Hindi, Bengali or Tamil. The optional Cowork panel is English.

Cowork is an optional manual handoff. Inspect a task containing only numbered category, age and reminder-state rows (up to 12), copy it deliberately, sign in to Indus Cowork separately, then paste there. Enter a suggested N-number back in the same sheet to locate the local contact for review. These references are temporary. No remote API, login, content transfer, background schedule or provider execution is implied. Never paste transcripts, credentials or phone numbers. Test offline with tests/weekly.test.ts and tests/e2e/day4-5-weekly.mjs on 127.0.0.1:3445.
