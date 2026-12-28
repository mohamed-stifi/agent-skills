#!/usr/bin/env bash
# One-time setup of a pixel-sim studio (safe to re-run; refreshes kit + scripts, skips what is done).
# usage: setup.sh <studio-dir> [--voice]
#   --voice: also prepare the optional local voice (Kokoro-82M via uv; reuses ~/.cache/kokoro or $KOKORO_MODELS,
#            else downloads ~340 MB once). Without it, videos are music + SFX only (the reference style).
set -euo pipefail
STUDIO="${1:?usage: setup.sh <studio-dir> [--voice]}"; VOICE="${2:-}"
SKILL="$(cd "$(dirname "$0")/.." && pwd)"
missing=(); for t in node npm npx ffmpeg ffprobe; do command -v "$t" >/dev/null || missing+=("$t"); done
[ "$VOICE" = "--voice" ] && { command -v uv >/dev/null || missing+=("uv"); }
if ((${#missing[@]})); then
  echo "MISSING TOOLS: ${missing[*]}  -> brew install node ffmpeg (uv: curl -LsSf https://astral.sh/uv/install.sh | sh), then re-run."; exit 1
fi
mkdir -p "$STUDIO"; STUDIO="$(cd "$STUDIO" && pwd)"
if [ ! -f "$STUDIO/package.json" ]; then
  echo "[1/5] copying template -> $STUDIO"; cp -R "$SKILL/template/." "$STUDIO/"
else
  echo "[1/5] studio exists; refreshing kit + scripts + voice script + reference episodes"
  cp -R "$SKILL/template/src/kit/." "$STUDIO/src/kit/"; cp -R "$SKILL/template/scripts/." "$STUDIO/scripts/"
  mkdir -p "$STUDIO/voice"; cp "$SKILL/template/voice/"*.py "$SKILL/template/voice/pyproject.toml" "$SKILL/template/voice/uv.lock" "$STUDIO/voice/"
  cp "$SKILL/template/tsconfig.json" "$STUDIO/"
  mkdir -p "$STUDIO/templates"; [ -f "$STUDIO/templates/post.txt" ] || cp "$SKILL/template/templates/post.txt" "$STUDIO/templates/"  # yours: never overwritten
  for e in "$SKILL"/template/src/episodes/*/; do cp -R "${e%/}" "$STUDIO/src/episodes/"; done
fi
cd "$STUDIO"
echo "[2/5] npm packages"; [ -d node_modules/remotion ] || npm install --no-audit --no-fund --loglevel=error
echo "[3/5] sound effects + music + tissue layers (generated locally)"; node scripts/make_audio.mjs; node scripts/make_layers.mjs
echo "[4/5] headless browser"; npx remotion browser ensure >/dev/null || NODE_USE_ENV_PROXY=1 npx remotion browser ensure >/dev/null
if [ "$VOICE" = "--voice" ]; then
  echo "[5/5] local voice (Kokoro)"
  mkdir -p voice/models
  for f in kokoro-v1.0.onnx voices-v1.0.bin; do
    [ -s "voice/models/$f" ] && continue
    for src in "${KOKORO_MODELS:-}" "$HOME/.cache/kokoro"; do [ -n "$src" ] && [ -s "$src/$f" ] && cp "$src/$f" voice/models/ && break; done
    [ -s "voice/models/$f" ] || curl -L --fail -o "voice/models/$f" "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$f"
  done
  uv sync --project voice --quiet
else
  echo "[5/5] voice skipped (add --voice to enable)"
fi
node scripts/registry.mjs >/dev/null
echo "READY: $STUDIO"
