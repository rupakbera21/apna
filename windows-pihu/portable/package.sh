#!/usr/bin/env bash
# Build with the same Roslyn/.NET Framework environment as windows-pihu/build.sh.
# Inputs in STAGE: native/ from build.sh, node.exe and node-LICENSE.txt from
# the official x64 Node 22 distribution, Microsoft WebView2 bootstrapper edge.exe,
# and isolated Next build trees voice/ and family/ (no .env files).
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${REF:?net48 reference directory}" "${CSC:?Roslyn compiler}"
root=${1:?absolute STAGE path}
out=${2:?absolute destination exe}
work=$(mktemp -d)
d=$work/payload
mkdir -p "$d/common"
cp "$root/native/"{*.dll,Living\ Pihu.exe,LICENSE.txt,NOTICE.txt} "$d/"
cp "$root/"{node.exe,node-LICENSE.txt,edge.exe} windows-pihu/portable/server.mjs "$d/"
node windows-pihu/portable/bundle.mjs "$d/api.cjs"
cp -r public/. "$d/common/"
cp src/app/icon.svg "$d/common/"
for mode in voice family; do
 mkdir -p "$d/$mode/_next"
 cp "$root/$mode/.next/server/app/index.html" "$d/$mode/"
 cp -r "$root/$mode/.next/static" "$d/$mode/_next/"
done
cp -r "$d/voice" "$d/demo"
cp -r "$d/common/." "$d/demo/"
if find "$d" \( -name '.env*' -o -name '*.pem' -o -type l \) | grep .; then exit 1; fi
(cd "$d" && zip -qr "$work/payload.zip" .)
unzip -tq "$work/payload.zip"
convert android-widget/res/drawable/sharma.png -define icon:auto-resize=128,64,48,32,16 "$work/icon.ico"
refs=()
for name in mscorlib System System.Core System.Drawing System.Windows.Forms System.IO.Compression System.IO.Compression.FileSystem;do refs+=("-r:$REF/$name.dll");done
dotnet "$CSC" -nologo -noconfig -nostdlib+ -platform:x64 -target:winexe -optimize+ -out:"$out" -win32manifest:windows-pihu/pihu.manifest -win32icon:"$work/icon.ico" -resource:"$work/payload.zip",payload.zip "${refs[@]}" windows-pihu/portable/*.cs
echo "QA staging: $work"
