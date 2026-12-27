#!/usr/bin/env bash
# Create src/episodes/<slug>/ from the starter.  usage: new_episode.sh <studio-dir> <slug>
set -euo pipefail
STUDIO="${1:?usage: new_episode.sh <studio-dir> <slug>}"; SLUG="${2:?slug required}"
[[ "$SLUG" =~ ^[a-z0-9][a-z0-9-]*$ ]] || { echo "slug must be lowercase letters, digits, dashes"; exit 1; }
D="$STUDIO/src/episodes/$SLUG"
[ -e "$D" ] && { echo "exists: $D (edit it, or pick another slug)"; exit 1; }
mkdir -p "$D"
sed "s/__SLUG__/$SLUG/" "$STUDIO/src/episodes/_starter/episode.json" > "$D/episode.json"
cp "$STUDIO/src/episodes/_starter/Scene.tsx" "$D/Scene.tsx"
(cd "$STUDIO" && node scripts/registry.mjs >/dev/null)
echo "created: $D  (write plan.md, then episode.json, then Scene.tsx)"
