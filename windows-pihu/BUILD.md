# Building the Windows preview

Use a clean demo build of APNA from this branch. Do not package .env files or live credentials. The demo is copied from prerendered Next output with local static assets. Run the following from the repository root on Linux with Node, ImageMagick, Chromium, Playwright, .NET 8 and zip available.

- Set REF to the extracted Microsoft.NETFramework.ReferenceAssemblies.net48 1.0.3 build/.NETFramework/v4.8 directory.
- Set CSC to Microsoft.Net.Compilers.Toolset 4.10.0 tasks/netcore/bincore/csc.dll.
- Set WV to the extracted Microsoft.Web.WebView2 1.0.2903.40 package root.
- Set CHROME_PATH and PW_CORE_PATH to the Chromium executable and Playwright module if needed.

```sh
NEXT_PUBLIC_APNA_PRIVATE_FAMILY_ENABLED=false APNA_PRIVATE_YAADEIN_ENABLED=false APNA_VOICE_AGENT_ENABLED=false APNA_DEMO_FAMILIES_ENABLED=true npm run build
stage=$(mktemp -d)
bash windows-pihu/tests/flight.sh > "$stage/motion.csv"
bash windows-pihu/build.sh "$stage/LivingPihu"
node windows-pihu/tests/bridge.mjs "$stage/LivingPihu/demo"
(cd "$stage" && zip -qr LivingPihu.zip LivingPihu)
```

The motion test runs the same C# integrator against different frame rates. The browser test fakes only the native transport and offline responses, loading the staged frontend from a virtual HTTPS origin. Neither runs WPF on Windows. Follow README.md on the target machine before release.
