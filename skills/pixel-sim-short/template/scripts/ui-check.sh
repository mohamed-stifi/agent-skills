#!/usr/bin/env bash
# Approximate TikTok interface over frames of the video: red = right buttons, orange = name and caption, blue = top tabs.
# usage: bash scripts/ui-check.sh <slug> [seconds...]  -> out/<slug>/ui-check.png   (an estimate, not a phone test)
set -euo pipefail
SLUG="${1:?usage: ui-check.sh <slug> [seconds...]}"; shift; OUT="out/$SLUG"; T="$(mktemp -d "${TMPDIR:-/tmp}/ui.XXXXXX")" && [ -d "$T" ] || exit 1
trap 'rm -rf "$T"' EXIT
if [ $# = 0 ]; then set -- $(for f in $(node scripts/frames.mjs "$SLUG" sheet); do node -p "$f/30"; done); fi
k=10; for t in "$@"; do
  ffmpeg -nostdin -loglevel error -y -ss "$t" -i "$OUT/$SLUG.mp4" -frames:v 1 -vf "drawbox=950:780:130:760:red@0.45:fill,drawbox=0:1560:950:360:orange@0.45:fill,drawbox=0:0:1080:60:blue@0.4:fill,scale=300:-2:flags=area" "$T/$k.png"; k=$((k+1)); done
n=$((k-10)); c=$(( n < 10 ? n : 10 )); ffmpeg -loglevel error -y -pattern_type glob -i "$T/*.png" -vf "tile=${c}x$(( (n + c - 1) / c )):padding=3" -frames:v 1 "$OUT/ui-check.png"
echo "UI: $PWD/$OUT/ui-check.png"
