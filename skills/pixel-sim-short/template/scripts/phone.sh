#!/usr/bin/env bash
# Phone test: one frame per beat at 360 px wide, the size a phone shows. Every text must be readable without zoom.
# usage: bash scripts/phone.sh <slug>    (needs out/<slug>/<slug>.mp4)  -> out/<slug>/phone/NN.png + phone.png
set -euo pipefail
SLUG="${1:?usage: phone.sh <slug>}"; OUT="out/$SLUG"; MP4="$OUT/$SLUG.mp4"
[ -f "$MP4" ] || { echo "no $MP4: render first"; exit 1; }
rm -rf "$OUT/phone"; mkdir -p "$OUT/phone"; k=0
for f in $(node scripts/frames.mjs "$SLUG" sheet); do
  ffmpeg -nostdin -loglevel error -y -ss "$(node -p "$f/30")" -i "$MP4" -frames:v 1 -vf "scale=360:-2:flags=area" "$OUT/phone/$(printf %02d $k).png"; k=$((k+1))
done
ffmpeg -loglevel error -y -pattern_type glob -i "$OUT/phone/*.png" -vf "tile=5x$(( (k + 4) / 5 )):padding=6:color=white" -frames:v 1 "$OUT/phone.png"
echo "PHONE: $PWD/$OUT/phone.png  ($k beats at 360 px wide)"
