#!/usr/bin/env bash
# Optional: make the per-beat voice (local Kokoro TTS) and register it.  usage: bash scripts/voice.sh <slug>
# Needs uv + the Kokoro model files in voice/models (setup.sh copies them from ~/.cache/kokoro or downloads ~340 MB).
set -euo pipefail
SLUG="${1:?usage: voice.sh <slug>}"
uv run --project voice --quiet voice/make_voice.py "$SLUG"
node scripts/registry.mjs >/dev/null
node scripts/check.mjs "$SLUG"
