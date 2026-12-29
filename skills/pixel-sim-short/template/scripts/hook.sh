#!/usr/bin/env bash
# Hook gate: render only the first 3 s as a full-size MP4, plus a strip and a measured checklist.
# usage: bash scripts/hook.sh <slug> [--cached]   (--cached: cut it from the last render, nothing is drawn)  -> out/<slug>/hook.mp4, hook-strip.png
set -euo pipefail
SLUG="${1:?usage: hook.sh <slug>}"; OUT="out/$SLUG"; F="$OUT/hook-frames"
GATE="${CONTENT_GATE:-../content/gate.mjs}"   # approvals of the content-studio skill; without that file nothing is asked
if [ -f "$GATE" ]; then node "$GATE" require "$SLUG" B; fi
CONC="${CONCURRENCY:-$(( $(sysctl -n hw.ncpu 2>/dev/null || nproc) / 2 ))}"
node scripts/registry.mjs >/dev/null
rm -rf "$F"; mkdir -p "$F"
if [ "${2:-}" = "--cached" ]; then
  [ -s "$OUT/cache/audio.wav" ] && [ -f "$OUT/cache/frames/00089.png" ] || { echo "no saved frames: run render.sh first"; exit 1; }
  cp "$OUT"/cache/frames/000[0-8][0-9].png "$F/"; ffmpeg -loglevel error -y -i "$OUT/cache/audio.wav" -t 3 "$OUT/hook.wav"
else
  node scripts/limit.mjs "${RENDER_LIMIT:-420}" npx remotion render src/index.ts "$SLUG" "$F" --sequence --image-format=png --frames=0-89 --concurrency="$CONC" --log=error
  node scripts/limit.mjs "${RENDER_LIMIT:-420}" npx remotion render src/index.ts "$SLUG" "$OUT/hook.wav" --codec=wav --frames=0-89 --log=error
fi
ffmpeg -loglevel error -y -framerate 30 -pattern_type glob -i "$F/*.png" -i "$OUT/hook.wav" -vf "scale=1080:1920:flags=neighbor" \
  -c:v libx264 -crf 14 -pix_fmt yuv420p -af loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,lowpass=f=16000,alimiter=limit=0.7:level=false -ar 48000 -c:a aac -b:a 256k -shortest -movflags +faststart "$OUT/hook.mp4"
# strip: frames at 0, 0.2, 0.4, 0.8, 1.2, 1.8, 2.4, 2.9 s; the yellow bar is a ruler of 35 % of the height
ffmpeg -loglevel error -y -framerate 30 -pattern_type glob -i "$F/*.png" \
  -vf "select='eq(n,0)+eq(n,6)+eq(n,12)+eq(n,24)+eq(n,36)+eq(n,54)+eq(n,72)+eq(n,87)',scale=540:960:flags=neighbor,drawbox=x=0:y=456:w=8:h=336:color=yellow:t=fill,tile=8x1:padding=4:color=white" \
  -frames:v 1 "$OUT/hook-strip.png"
rc=0; node scripts/hook-check.mjs "$SLUG" "$F" || rc=$?
rm -rf "$F" "$OUT/hook.wav"
echo "HOOK:  $PWD/$OUT/hook.mp4"; echo "STRIP: $PWD/$OUT/hook-strip.png"
exit $rc
