#!/usr/bin/env bash
# Behaviour of add_fx.sh and of the approvals that render.sh asks for. No network, no browser. usage: bash tests/effects.sh
set -uo pipefail
S="$(cd "$(dirname "$0")/../template/scripts" && pwd)"; T="$(mktemp -d "${TMPDIR:-/tmp}/effects.XXXXXX")"; trap 'rm -rf "$T"' EXIT; fail=0
is() { if [ "$2" = "$3" ]; then echo "ok    $1"; else echo "FAIL  $1: got \"$2\", expected \"$3\""; fail=1; fi; }
mkdir -p "$T/studio/scripts" "$T/pack/lib/src/core" "$T/pack/lib/src/fx"; cp "$S"/*.sh "$T/studio/scripts/"
echo 'export const a = 1;' >"$T/pack/lib/src/core/index.js"; echo 'export const b = 1;' >"$T/pack/lib/src/fx/drop.js"; echo MIT >"$T/pack/lib/LICENSE"; echo N >"$T/pack/lib/NOTICE.md"
tar czf "$T/good.tgz" -C "$T/pack" lib
sum=$(cd "$T/pack/lib/src" && find . -type f -name '*.js' | LC_ALL=C sort | while read -r f; do shasum -a 256 "$f"; done | shasum -a 256 | cut -d' ' -f1)
add() { FX_SOURCE="file://$T/$1.tgz" bash "$T/studio/scripts/add_fx.sh" >"$T/log" 2>&1; }
D="$T/studio/src/fx-lib"

add good; is "another content than the reviewed one is refused" "$? $(grep -c REFUSED "$T/log")" "1 1"
is "and nothing of it stays in the studio" "$([ -e "$D" ] && echo there)" ""
sed -i.bak "s/^SUM=[0-9a-f]*/SUM=$sum/" "$T/studio/scripts/add_fx.sh"
add good; is "the reviewed content is added with its licence" "$? $(LC_ALL=C ls "$D" | tr '\n' ' ')" "0 LICENSE NOTICE.md core fx "
add missing; is "a second run needs no download" $? 0
echo 'evil()' >>"$D/fx/drop.js"; echo 'evil()' >"$D/fx/extra.js"; add good; is "a changed file is replaced" "$(cat "$D/fx/drop.js")" "export const b = 1;"
is "a file that does not belong is removed" "$([ -e "$D/fx/extra.js" ] && echo there)" ""
echo 'evil()' >>"$T/pack/lib/src/fx/drop.js"; tar czf "$T/bad.tgz" -C "$T/pack" lib; echo x >>"$D/core/index.js"
add bad; is "a changed package is refused" $? 1

# which approval does each way of drawing need?
echo 'console.log("ASKED " + process.argv[4]); process.exit(1)' >"$T/gate.mjs"
asked() { (cd "$T/studio" && CONTENT_GATE="$T/gate.mjs" bash scripts/render.sh v "$@" 2>&1 | grep ASKED); }
is "a draft needs the script approved" "$(asked --draft)" "ASKED B"
is "a draft of one part too" "$(asked --draft --beat a)" "ASKED B"
is "a sheet too" "$(asked --sheet)" "ASKED B"
is "the final film needs the frames approved" "$(asked)" "ASKED D"
is "without the approval nothing is drawn" "$(cd "$T/studio" && CONTENT_GATE="$T/gate.mjs" bash scripts/render.sh v 2>&1 | wc -l | tr -d " ")" 1
is "a part of the final film too" "$(asked --beat a)" "ASKED D"
[ $fail = 0 ] && echo "ALL OK" || { echo "TESTS FAILED"; exit 1; }
