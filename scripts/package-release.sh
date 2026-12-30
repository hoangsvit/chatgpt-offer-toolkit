#!/usr/bin/env bash
set -euo pipefail

# Use fresh archives so removed files cannot survive a repeated local build.
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
for browser in chrome edge opera firefox; do
  node scripts/check-manifest.mjs "$browser"
  name=$browser
  if [[ $browser == firefox ]]; then name=firefox-unsigned; fi
  dir=".output/$browser-mv3"
  (cd "$dir" && zip -qr "$out/$name.zip" .)
  unzip -tq "$out/$name.zip"
  unzip -p "$out/$name.zip" manifest.json | cmp - "$dir/manifest.json"
done

git archive --format=zip --output="$out/sources.zip" HEAD
unzip -tq "$out/sources.zip"
(cd "$out" && sha256sum chrome.zip edge.zip opera.zip firefox-unsigned.zip sources.zip > SHA256SUMS.txt && sha256sum -c SHA256SUMS.txt)
mkdir -p dist
mv "$out"/* dist/
