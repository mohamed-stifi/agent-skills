#!/usr/bin/env bash
# Render one episode: 270x480 PNG frames -> x4 nearest upscale -> 1080x1920 MP4 + cover + post.txt.
# usage: bash scripts/render.sh <slug> [--sheet | --draft | --beat id,id | --from s --to s]   (run from the studio folder)
#   --sheet: one still per beat into out/<slug>/sheet.png (fast layout check), no video.
#   --draft: every frame with its sound as a small video (out/<slug>/draft.mp4), to look at before the final one. A part may follow: --draft --beat id
#   --beat / --from --to: after a full render, draw only this part again; the other frames are kept and spot-checked.
set -euo pipefail
SLUG="${1:?usage: render.sh <slug> [--sheet | --draft | --beat id,id | --from s --to s]}"; shift
MODE="${1:-}"; [ "$MODE" = "--draft" ] && shift
GATE="${CONTENT_GATE:-../content/gate.mjs}"   # approvals of the content-studio skill; without that file nothing is asked
NEEDS=D; if [ "$MODE" = "--sheet" ] || [ "$MODE" = "--draft" ]; then NEEDS=B; fi
if [ -f "$GATE" ]; then node "$GATE" require "$SLUG" "$NEEDS"; fi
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
    node scripts/limit.mjs "${STILL_LIMIT:-60}" npx remotion still src/index.ts "$SLUG" "$OUT/sheet/s_$(printf %02d $k).png" --frame=$f --log=error; k=$((k+1))
  done
  ROWS=$(( (k + 7) / 8 ))
  ffmpeg -loglevel error -y -pattern_type glob -i "$OUT/sheet/s_*.png" -vf "scale=540:960:flags=neighbor,tile=8x${ROWS}:padding=4:color=white" -frames:v 1 "$OUT/sheet.png"
  rm -rf "$OUT/sheet"
  echo "SHEET: $PWD/$OUT/sheet.png  ($k beats, one frame each at 75 %, left->right, top->bottom)"
  exit 0
fi

C="$OUT/cache"; mkdir -p "$C"
echo "[1/3] frames ($TOTAL at 270x480, concurrency $CONC)"
CONCURRENCY="$CONC" node scripts/limit.mjs "${RENDER_LIMIT:-420}" node scripts/draw.mjs "$SLUG" "$@"
echo "[2/3] audio"
KEY=$({ cat "src/episodes/$SLUG/episode.json" "src/episodes/$SLUG/voice.json" src/kit/audio.tsx src/kit/durations.js public/sfx/*.wav public/music/*.wav 2>/dev/null || true; } | shasum | cut -d' ' -f1)
if [ -s "$C/audio.wav" ] && [ "$(cat "$C/audio.key" 2>/dev/null)" = "$KEY" ]; then echo "same sound, kept"
else node scripts/limit.mjs "${RENDER_LIMIT:-420}" npx remotion render src/index.ts "$SLUG" "$C/audio.wav" --codec=wav --log=error; echo "$KEY" >"$C/audio.key"; fi
if [ "$MODE" = "--draft" ]; then
  ffmpeg -loglevel error -y -framerate 30 -i "$C/frames/%05d.png" -i "$C/audio.wav" -vf "scale=540:960:flags=neighbor" -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p \
    -af loudnorm=I=-14:TP=-1.5:LRA=11 -ar 48000 -c:a aac -shortest "$OUT/draft.mp4"
  echo "DRAFT: $PWD/$OUT/draft.mp4"; exit 0
fi
echo "[3/3] upscale x4 + encode"
ffmpeg -loglevel error -y -framerate 30 -i "$C/frames/%05d.png" -i "$C/audio.wav" \
  -vf "scale=1080:1920:flags=neighbor" -c:v libx264 -preset slow -crf 14 -pix_fmt yuv420p -threads "$CONC" \
  -af loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,lowpass=f=16000,alimiter=limit=0.7:level=false -ar 48000 -c:a aac -b:a 256k -shortest -movflags +faststart "$OUT/$SLUG.mp4"
COVER=$(node -p "Math.round((require('./src/episodes/$SLUG/episode.json').cover ?? 0.97) * 30)")  # "cover": seconds, the moment before the disaster
ffmpeg -loglevel error -y -i "$C/frames/$(printf %05d "$COVER").png" -vf "scale=1080:1920:flags=neighbor" "$OUT/cover.png"
node scripts/post.mjs "$SLUG"
ffprobe -v error -show_entries format=duration,size -of default=nw=1 "$OUT/$SLUG.mp4"
echo "VIDEO: $PWD/$OUT/$SLUG.mp4"
echo "COVER: $PWD/$OUT/cover.png"
echo "POST:  $PWD/$OUT/post.txt"
bash scripts/phone.sh "$SLUG"
node scripts/qc.mjs "$SLUG"
