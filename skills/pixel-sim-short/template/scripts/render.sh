#!/usr/bin/env bash
# Render one episode: 270x480 PNG frames -> x4 nearest upscale -> 1080x1920 MP4 + cover + post.txt.
# usage: bash scripts/render.sh <slug> [--sheet]   (run from the studio folder)
#   --sheet: one still per beat into out/<slug>/sheet.png (fast layout check), no video.
set -euo pipefail
SLUG="${1:?usage: render.sh <slug> [--sheet]}"
MODE="${2:-}"
CONC="${CONCURRENCY:-$(( $(sysctl -n hw.ncpu 2>/dev/null || nproc) / 2 ))}"  # half the cores: keeps laptops cool
node scripts/registry.mjs >/dev/null
node scripts/check.mjs "$SLUG"
OUT="out/$SLUG"; mkdir -p "$OUT"
TOTAL=$(node scripts/frames.mjs "$SLUG" total)

if [ "$MODE" = "--sheet" ]; then
  # one still per beat, at 75 % of the beat (where its caption is fully typed)
  FRAMES=$(node scripts/frames.mjs "$SLUG" sheet)
  rm -rf "$OUT/sheet"; mkdir -p "$OUT/sheet"; k=0
  for f in $FRAMES; do
    npx remotion still src/index.ts "$SLUG" "$OUT/sheet/s_$(printf %02d $k).png" --frame=$f --log=error; k=$((k+1))
  done
  ROWS=$(( (k + 7) / 8 ))
  ffmpeg -loglevel error -y -pattern_type glob -i "$OUT/sheet/s_*.png" -vf "scale=540:960:flags=neighbor,tile=8x${ROWS}:padding=4:color=white" -frames:v 1 "$OUT/sheet.png"
  rm -rf "$OUT/sheet"
  echo "SHEET: $PWD/$OUT/sheet.png  ($k beats, one frame each at 75 %, left->right, top->bottom)"
  exit 0
fi

rm -rf "$OUT/frames"; mkdir -p "$OUT/frames"
echo "[1/3] frames ($TOTAL at 270x480, concurrency $CONC)"
npx remotion render src/index.ts "$SLUG" "$OUT/frames" --sequence --image-format=png --concurrency="$CONC" --log=error
echo "[2/3] audio"
npx remotion render src/index.ts "$SLUG" "$OUT/audio.wav" --codec=wav --log=error
echo "[3/3] upscale x4 + encode"
FIRST=$(ls "$OUT/frames" | sed -n 1p); PATTERN=$(echo "$FIRST" | sed -E 's/[0-9]+\.png$//'); DIGITS=$(echo "$FIRST" | sed -E 's/.*[^0-9]([0-9]+)\.png$/\1/' | tr -d '\n' | wc -c | tr -d ' ')
ffmpeg -loglevel error -y -framerate 30 -start_number 0 -i "$OUT/frames/${PATTERN}%0${DIGITS}d.png" -i "$OUT/audio.wav" \
  -vf "scale=1080:1920:flags=neighbor" -c:v libx264 -preset slow -crf 14 -pix_fmt yuv420p -threads "$CONC" \
  -af loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,lowpass=f=16000,alimiter=limit=0.7:level=false -ar 48000 -c:a aac -b:a 256k -shortest -movflags +faststart "$OUT/$SLUG.mp4"
COVER=$(node -p "Math.round((require('./src/episodes/$SLUG/episode.json').cover ?? 0.97) * 30) + 1")  # "cover": seconds, the moment before the disaster
ffmpeg -loglevel error -y -i "$OUT/frames/$(ls "$OUT/frames" | sed -n "${COVER}p")" -vf "scale=1080:1920:flags=neighbor" "$OUT/cover.png"
rm -rf "$OUT/frames" "$OUT/audio.wav"
node scripts/post.mjs "$SLUG"
ffprobe -v error -show_entries format=duration,size -of default=nw=1 "$OUT/$SLUG.mp4"
echo "VIDEO: $PWD/$OUT/$SLUG.mp4"
echo "COVER: $PWD/$OUT/cover.png"
echo "POST:  $PWD/$OUT/post.txt"
bash scripts/phone.sh "$SLUG"
node scripts/qc.mjs "$SLUG"
