APNA + Living Pihu | Windows x64 developer preview

1. Exit any existing Pihu using the system tray. Install Node.js 22 or 24 LTS
   from nodejs.org if needed. Use Windows 10/11 with WebView2 and .NET 4.8.
2. Extract Living-Pihu beside your existing apna folder. The intended paths are
   Sarvam-Hackathon\apna\.env.local and Sarvam-Hackathon\Living-Pihu\Start.cmd.
   Keep secrets in the original .env.local. Never send it with the package.
3. Open Start.cmd. First launch installs locked npm dependencies. Choose mode
   1 or 2. The bundled APNA source builds locally. Keep the terminal open.
   This is an unsigned test build. Use the launcher, not the runtime EXE.
4. Click the sparrow. Choose APNA for the app or Pihu for voice, then start the
   microphone explicitly. Close the app to leave the bird on the taskbar.
   Exit Pihu from the tray before changing modes. Do not start two copies.

Mode 1 | Sarvam Voice Agents + demo profiles, http://127.0.0.1:43170
Uses SARVAM_API_KEY, SARVAM_VOICE_AGENT_API_KEY, SARVAM_VOICE_ORG_ID,
SARVAM_VOICE_WORKSPACE_ID, SARVAM_VOICE_APP_ID and optional numeric
SARVAM_VOICE_AGENT_VERSION. Try Rohan, Mili, Dadi and Paati. Live conversation
supports Hindi or English. The family selector changes fictional demo data.

Mode 2 | Real family, http://127.0.0.1:43171
Requires an existing configured Supabase project with APNA schema, RLS, auth
and Realtime. Uses SARVAM_API_KEY, NEXT_PUBLIC_SUPABASE_URL,
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and server-only SUPABASE_SECRET_KEY.
Sign in separately in APNA with your account. Use a second signed-in family
member to send a test update. Leave the first window closed with the bird running.
The desktop receives an anonymous unread flag. Click to see the inbox inside
APNA. Realtime is backed by periodic refresh. Elder behaviour follows the
member's simple view setting. Private mode uses short, consented Saaras commands
and Bulbul confirmations, not a continuous Voice Agent. Try “Family”, “Home”
or “Show updates”. Confirm the result on screen. Live audio uses Sarvam credits.
Avoid real personal content when testing. Sign out before sharing this computer.

The two modes use separate WebView profiles by origin. Demo and private records
never sync with each other. Local learning is optional per profile. It records
weighted choices across four daily time periods. Use the learning toggle and
Forget choices in the comic. Elder nudges run 9am–7pm local, one maximum per
India calendar day. Quiet today pauses them. There are no hosted flag changes.
If the local server stops, exit Pihu before restarting. The server is for your
own trusted Windows account only. Do not expose it or share the configured folder.
