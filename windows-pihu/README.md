APNA   /   Living Pihu   ·   Windows x64 offline demo
=======================================================

Extract the entire folder first. Start Living Pihu.exe in that folder.
Windows 10/11 x64 needs .NET Framework 4.8 and Microsoft Edge WebView2
Evergreen Runtime. This preview is unsigned. No admin access, auto-start
registration or installer is required. Keep both managed DLLs, the loader
and demo folder next to the executable.

On first opening the Windows demo, Pihu starts the Ghar walkthrough.
Turn off the switch or close the walkthrough to dismiss it. Reopen from
Pihu when needed. The switch does not opt you into preference learning.

Try these interactions

1. On the desktop, move the pointer near Pihu. Hide and reveal the bottom
   taskbar. Pihu uses window rectangles to find floating docks. With no visible
   support she hovers. If your dock uses a full-screen overlay, right-click
   Pihu → Dock height and choose the distance from the monitor bottom
   to the top of the dock in scaled pixels. Auto restores detection.
2. Restore a window, leave enough space above it and drag its title bar.
   Minimize it. Try a fullscreen video. Pihu should disappear in fullscreen
   and return afterwards. Pressing F11 may behave differently per app.
3. Click Pihu for a comic bubble. Open APNA and change the demo family.
   Close APNA to return to the bird. Try a call preview or a busy draft.
   A locked screen or ongoing edit may show just APNA. There is no dialing,
   automatic sending, live Sarvam audio, private sync or mic in this build.
   Listen opens the update in the offline reader. Cloud speech needs the web app.
4. Drag Pihu for a moment and release her. Try the optional local voice from
   her right-click menu. It uses a matching installed Windows voice only.
   Leave her alone for 80 seconds and move your mouse to wake her.
5. Right-click Pihu or the tray icon for pause, hide, reduced motion, window
   tracking, text field perching and Exit Pihu. Exit ends both windows.
   If the bird is hidden use the tray. Settings here reset on exit.

Privacy and limitations

Text field perching is off by default. It uses Windows accessibility metadata
for a focused Edit control, excludes reported password fields, and needs enough
headroom. Some browsers and chat apps expose no compatible edit rectangle.
No screenshots, typed text, window titles or clipboard contents are collected.
Desktop reactions use the current monitor, window geometry, nearby cursor
and time since input. No monitoring of the content of other applications.
The bundled demo stores its own preferences in the local WebView2 profile
under %LOCALAPPDATA%\APNA\LivingPihu. It does not share browser sessions.
Desktop nudges respect the demo's per-person quiet and learning preferences.
A knock is visual only and requires a quiet moment with APNA in the background.
Real Windows shell, DPI, accessibility and audio QA are still required.
