#!/usr/bin/env bash
# Prepare a folder for a content channel. Safe to re-run: your brief.md and videos are never overwritten.
# usage: start.sh <project-dir>
set -euo pipefail
PROJECT="${1:?usage: start.sh <project-dir>}"; SKILL="$(cd "$(dirname "$0")/.." && pwd)"
command -v node >/dev/null || { echo "MISSING TOOL: node  -> brew install node"; exit 1; }
mkdir -p "$PROJECT/content/templates"
cp "$SKILL/scripts/gate.mjs" "$SKILL/scripts/stats.mjs" "$SKILL/scripts/shots.mjs" "$SKILL/scripts/insights.mjs" "$SKILL/scripts/rivals.mjs" "$PROJECT/content/"
[ -f "$PROJECT/content/stats.csv" ] || cp "$SKILL/templates/stats.csv" "$PROJECT/content/stats.csv"
[ -f "$PROJECT/content/videos.json" ] || cp "$SKILL/templates/videos.json" "$PROJECT/content/videos.json"
cp "$SKILL/templates/insights.json" "$SKILL/templates/facts.json" "$SKILL/templates/plan.md" "$SKILL/templates/shots.json" "$PROJECT/content/templates/"
if [ -f "$PROJECT/brief.md" ]; then echo "brief.md kept"; else cp "$SKILL/templates/brief.md" "$PROJECT/brief.md"; echo "brief.md created: fill it with the user's answers"; fi
echo "READY: $(cd "$PROJECT" && pwd)"
