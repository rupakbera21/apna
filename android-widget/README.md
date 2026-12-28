# Pihu for Android · local demo

The APK contains the static APNA demo and a launcher widget for Android 8+ with an up-to-date Android System WebView. Use fictional sample data. It has no Internet, microphone, contact, overlay or notification permissions. This build cannot reach live Sarvam, sign in, make calls or receive remote messages. Browser storage and this installation are separate. The web app remains the place to test live voice.

1. Install the test APK on an Android test device and launch **APNA · Pihu demo** once.
2. Long press the home screen, choose **Widgets**, then drag **Pihu** onto the launcher.
3. Switch between the demo households in the app. The transparent 1×1 widget shows only Pihu in her household outfit. The display language and generic update status are used for the screen reader label. No sender name or note is copied. Android controls how the launcher draws the widget. The animation and reply controls run inside APNA.
4. Tap the widget to open Pihu’s speech bubble inside the app. Choose a busy reply and edit it. The note stays in the demo. If an edit, dialog or recording is already in progress, finish or cancel it before asking Pihu again.
5. Quiet mode hides the new-update indicator on the next app refresh. The launcher is a snapshot, with no periodic background work. Remove the widget and uninstall the app to clear this test installation.

## Rebuild

With Android SDK 35, build-tools 35.0.0, a JDK and zip installed, export ANDROID_HOME. At the repository root, build the public demo with private and live voice features disabled and no personal environment files. Run `npm run build` then `bash android-widget/build.sh /absolute/path/Pihu.apk`. Each test build gets a new temporary debug signing key. Uninstall a previous test package before installing another one. Never use this test signing process for a release.

The WebView loads bundled files only. Keep the local-only boundary when changing the JavaScript bridge. The launcher action is fixed and only opens the guide. It never submits a message or requests the microphone.
