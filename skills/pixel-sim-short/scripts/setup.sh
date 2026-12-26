#!/usr/bin/env bash
# One-time setup of a pixel-sim studio (safe to re-run; refreshes kit + scripts, skips what is done).
# usage: setup.sh <studio-dir>
set -euo pipefail
STUDIO="${1:?usage: setup.sh <studio-dir>}"
SKILL="$(cd "$(dirname "$0")/.." && pwd)"
missing=(); for t in node npm npx ffmpeg ffprobe; do command -v "$t" >/dev/null || missing+=("$t"); done
if ((${#missing[@]})); then
  echo "MISSING TOOLS: ${missing[*]}  -> install node 18+ and ffmpeg (brew install node ffmpeg), then re-run."; exit 1
fi
mkdir -p "$STUDIO"; STUDIO="$(cd "$STUDIO" && pwd)"
if [ ! -f "$STUDIO/package.json" ]; then
  echo "[1/4] copying template -> $STUDIO"; cp -R "$SKILL/template/." "$STUDIO/"
else
  echo "[1/4] studio exists; refreshing kit + scripts + reference episode"
  cp -R "$SKILL/template/src/kit/." "$STUDIO/src/kit/"; cp -R "$SKILL/template/scripts/." "$STUDIO/scripts/"
  cp -R "$SKILL/template/src/episodes/_starter" "$SKILL/template/src/episodes/stroke-check-the-clock" "$STUDIO/src/episodes/"
fi
cd "$STUDIO"
echo "[2/4] npm packages"; [ -d node_modules/remotion ] || npm install --no-audit --no-fund --loglevel=error
echo "[3/4] sound effects + music (generated locally)"; node scripts/make_audio.mjs
echo "[4/4] headless browser"; npx remotion browser ensure >/dev/null || NODE_USE_ENV_PROXY=1 npx remotion browser ensure >/dev/null
node scripts/registry.mjs >/dev/null
echo "READY: $STUDIO"
