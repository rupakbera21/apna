#!/usr/bin/env bash
# Offline test bundle. Run after npm run build with demo on, voice and private modes off.
set -euo pipefail
cd "$(dirname "$0")"
bt=${BUILD_TOOLS:-"${ANDROID_HOME:-}/build-tools/35.0.0"}
jar=${ANDROID_JAR:-"${ANDROID_HOME:-}/platforms/android-35/android.jar"}
work=$(mktemp -d)
out=${1:-"$work/Pihu.apk"}
mkdir -p "$work"/{gen,classes,assets/demo/_next}
cp ../.next/server/app/index.html "$work/assets/demo/index.html"
cp -r ../.next/static "$work/assets/demo/_next/"
cp -r ../public/* "$work/assets/demo/"
"$bt/aapt2" compile --dir res -o "$work/res.zip"
"$bt/aapt2" link --manifest AndroidManifest.xml -I "$jar" --java "$work/gen" -o "$work/base.apk" "$work/res.zip"
if [[ -n "${ECJ_JAR:-}" ]]; then
  java -jar "$ECJ_JAR" -1.8 -proc:none -encoding UTF-8 -bootclasspath "$jar" -d "$work/classes" src/*.java "$work/gen/app/apna/pihu/demo/R.java"
else
  javac -source 8 -target 8 -encoding UTF-8 -bootclasspath "$jar" -d "$work/classes" src/*.java "$work/gen/app/apna/pihu/demo/R.java"
fi
"$bt/d8" --lib "$jar" --min-api 26 --output "$work" "$work"/classes/app/apna/pihu/demo/*.class
(cd "$work" && zip -qr base.apk classes.dex assets)
"$bt/zipalign" -f -p 4 "$work/base.apk" "$work/aligned.apk"
# A temporary debug key is only for local sideload testing.
keytool -genkeypair -alias debug -keystore "$work/debug.p12" -storepass android -keypass android -keyalg RSA -keysize 2048 -validity 365 -dname "CN=APNA Offline Demo" >/dev/null
"$bt/apksigner" sign --ks "$work/debug.p12" --ks-pass pass:android --out "$out" "$work/aligned.apk"
"$bt/apksigner" verify --verbose "$out"
echo "$out"
