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
TOTAL=$(node -e "
const ep=require('./src/episodes/$SLUG/episode.json');
const p=t=>(t||'').replace(/\{[rgypcowd/]\}/g,''); const w=t=>p(t).split(/\s+/).filter(Boolean).length; const ts=t=>p(t).length/32;
const a=b=>{if(b.sec)return b.sec;const n=w(b.text);switch(b.kind||'caption'){case'hook':return Math.max(2.4,1.2+n*.22);case'rewind':return 1.6;case'compare':return 3.2;case'rule':return Math.max(2.6,1.4+n*.25);case'poll':return 3.6;case'fail':return Math.max(3.2,ts(b.text)+1.4+n*.2);default:return Math.max(2.2,ts(b.text)+1+n*.2)}};
console.log(ep.beats.reduce((s,b)=>s+Math.round(a(b)*30),0));")

if [ "$MODE" = "--sheet" ]; then
  # one still per beat, at 75 % of the beat (where its caption is fully typed)
  FRAMES=$(node -e "
const ep=require('./src/episodes/$SLUG/episode.json');
const p=t=>(t||'').replace(/\{[rgypcowd/]\}/g,''); const w=t=>p(t).split(/\s+/).filter(Boolean).length; const ts=t=>p(t).length/32;
const a=b=>{if(b.sec)return b.sec;const n=w(b.text);switch(b.kind||'caption'){case'hook':return Math.max(2.4,1.2+n*.22);case'rewind':return 1.6;case'compare':return 3.2;case'rule':return Math.max(2.6,1.4+n*.25);case'poll':return 3.6;case'fail':return Math.max(3.2,ts(b.text)+1.4+n*.2);default:return Math.max(2.2,ts(b.text)+1+n*.2)}};
let f=0; const out=[]; for(const b of ep.beats){const d=Math.round(a(b)*30); out.push(f+Math.floor(d*0.75)); f+=d;} console.log(out.join(' '));")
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
  -c:a aac -b:a 192k -shortest -movflags +faststart "$OUT/$SLUG.mp4"
ffmpeg -loglevel error -y -i "$OUT/frames/$(ls "$OUT/frames" | sed -n 30p)" -vf "scale=1080:1920:flags=neighbor" "$OUT/cover.png"
rm -rf "$OUT/frames" "$OUT/audio.wav"
node -e "
const ep=require('./src/episodes/$SLUG/episode.json'); const p=ep.post||{};
const t=[p.title, '', p.caption, '', (p.hashtags||[]).join(' '), '', 'Sources:', ...(p.sources||[]).map(s=>'- '+s)].filter(x=>x!==undefined).join('\n');
require('fs').writeFileSync('$OUT/post.txt', t);"
ffprobe -v error -show_entries format=duration,size -of default=nw=1 "$OUT/$SLUG.mp4"
echo "VIDEO: $PWD/$OUT/$SLUG.mp4"
echo "COVER: $PWD/$OUT/cover.png"
echo "POST:  $PWD/$OUT/post.txt"
