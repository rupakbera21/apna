#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
out=${1:?absolute staging folder}
: "${REF:?net48 references}" "${WV:?WebView2 package}" "${CSC:?Roslyn csc.dll}"
mkdir -p "$out/demo/_next"
work=$(mktemp -d)
node windows-pihu/art.mjs "$work"
convert android-widget/res/drawable/sharma.png -define icon:auto-resize=128,64,48,32,16 "$work/pihu.ico"
args=()
for name in mscorlib System System.Core System.Drawing System.Windows.Forms System.Web.Extensions System.Speech WindowsBase PresentationCore PresentationFramework System.Xaml UIAutomationTypes UIAutomationClient; do
 args+=("-r:$REF/$name.dll")
done
for name in Core Wpf; do
 dll="$WV/lib/net462/Microsoft.Web.WebView2.$name.dll"
 args+=("-r:$dll")
 cp "$dll" "$out"
done
for img in "$work"/*.png;do args+=("-resource:$img,$(basename "$img")"); done
dotnet "$CSC" -nologo -noconfig -nostdlib+ -platform:x64 -target:winexe -optimize+ -out:"$out/Living Pihu.exe" -win32manifest:windows-pihu/pihu.manifest -win32icon:"$work/pihu.ico" "${args[@]}" windows-pihu/*.cs
cp "$WV/runtimes/win-x64/native/WebView2Loader.dll" "$out/"
cp "$WV"/{LICENSE,NOTICE}.txt "$out/"
cp .next/server/app/index.html "$out/demo/"
cp -r .next/static "$out/demo/_next/"
cp -r public/. "$out/demo/"
cp src/app/icon.svg "$out/demo/"
cp windows-pihu/README.md "$out/START HERE.txt"
