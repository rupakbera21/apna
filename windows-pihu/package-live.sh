#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
bin=${1:?compiled Windows directory}
out=${2:?absolute output archive}
stage=$(mktemp -d)
root="$stage/Living-Pihu"
mkdir -p "$root/app/windows-pihu" "$root/runtime"
cp "$bin"/*.dll "$bin/Living Pihu.exe" "$bin/NOTICE.txt" "$bin/LICENSE.txt" "$root/runtime/"
git ls-files -z src public scripts next.config.ts tsconfig.json eslint.config.mjs package.json package-lock.json |tar --null -T - -cf - |tar -C "$root/app" -xf -
cp windows-pihu/live.mjs "$root/app/windows-pihu/"
sed 's/$/\r/' windows-pihu/Start.cmd > "$root/Start.cmd"
cp windows-pihu/LIVE.md "$root/START HERE.txt"
(cd "$stage" && zip -qr "$stage/preview.zip" Living-Pihu)
cp "$stage/preview.zip" "$out"
