#!/usr/bin/env bash
# Get the pixelfx effects (244 code-drawn pixel effects, MIT) at one reviewed version. Safe to re-run.
# usage: bash scripts/add_fx.sh            then: ls src/fx-lib/fx/*   and use <Fx> (references/effects.md)
set -euo pipefail
cd "$(dirname "$0")/.."
COMMIT=5294518ce7c72e48b6100a744596e0acf57f2826
SUM=97b5bb921114c773ccc09728318a2a209ebd03a5bca78a7e6e79514e39fd206d   # of every source file; another content is refused
sum() { (cd "$1" && find . -type f -name '*.js' | LC_ALL=C sort | while read -r f; do shasum -a 256 "$f"; done | shasum -a 256 | cut -d' ' -f1); }
D=src/fx-lib
if [ -d "$D" ] && [ "$(sum "$D")" = "$SUM" ]; then echo "READY: $PWD/$D"; exit 0; fi
T="$(mktemp -d "${TMPDIR:-/tmp}/fx.XXXXXX")"; trap 'rm -rf "$T"' EXIT
curl -fsSL -m 90 "${FX_SOURCE:-https://codeload.github.com/patch-gg/pixelfx/tar.gz/$COMMIT}" | tar xz -C "$T" --strip-components=1
got="$(sum "$T/src")"
[ "$got" = "$SUM" ] || { echo "REFUSED: the effects are not the reviewed version ($got)"; exit 1; }
rm -rf "$D"; mkdir -p "$D"; cp -R "$T/src/core" "$T/src/fx" "$D/"; cp "$T/LICENSE" "$T/NOTICE.md" "$D/"
echo "READY: $PWD/$D"
