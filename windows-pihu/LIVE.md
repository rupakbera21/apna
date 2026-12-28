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

### Portable Windows x64 launcher

The single EXE contains Node, the static APNA builds, local API handlers, the WPF companion and a WebView2 installer bootstrapper. It targets modern Windows with .NET Framework 4.8. A missing WebView2 runtime requires consent and internet. Exit the older tray app before starting. Use Explore offline without credentials. Voice Agent and My family are developer modes for trusted owners with their own local configuration. Never distribute the configuration or service secrets. Only choose a trusted APNA file. The launcher looks for apna/.env.local in the launch folder and four ancestors, then in Sarvam-Hackathon on the Windows Desktop. Choose .env.local manually if needed.

For packaging, use isolated checkouts without credentials. Build voice with NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED=false. Build family with NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED=true, APNA_DEMO_FAMILIES_ENABLED=false, NEXT_PUBLIC_SUPABASE_URL=https://desktop-config.invalid and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_APNA_DESKTOP_REPLACE. Supply those builds as STAGE/voice and STAGE/family and the native build as STAGE/native. See portable/package.sh for tool and runtime inputs. Compile tests/Portable.cs with portable/Paths.cs against .NET 8 and pass the final EXE path to verify the embedded archive. Verify both modes on Windows before distribution.

### Guest build

Use Try Pihu for the three public demo households. No file is read by the guest server. The desktop uses a ticket-checked loopback service on 43172 and calls the fixed HTTPS APNA backend for approved API paths. If the continuous voice readiness check fails, the widget voice action opens Ask Pihu for individual spoken questions. Only an explicit mic action starts capture. Guest mode does not contact private family routes.

My family on 43173 checks for an authentication challenge before loading the sign-in UI. With hosted private mode off, the launcher reports unavailability. With it enabled, signed-in sync uses authenticated inbox refresh on focus, reconnect and every 45 seconds. No Supabase service key or shared sign-in token belongs in this executable. Developer options retain the previous local services on 43170 and 43171. Test the hosted UI against mocked providers with APNA_TEST_PORTABLE=1 and windows-pihu/tests/live.mjs. Do not enable production features solely for a test.

The five-step intro on Ghar uses the actual controls. Elder home limits the tour to its available sender actions. The inactive-screen invitation appears once per browsing session after 45 seconds without input, only while the page is visible and focused. It can be dismissed or ignored.
