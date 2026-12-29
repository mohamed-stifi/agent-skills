#!/usr/bin/env bash
# Behaviour of the time limit. usage: bash tests/limit.sh
set -uo pipefail
S="$(cd "$(dirname "$0")/../template/scripts" && pwd)"; T="$(mktemp -d "${TMPDIR:-/tmp}/limit.XXXXXX")"; trap 'rm -rf "$T"' EXIT; fail=0
is() { if [ "$2" = "$3" ]; then echo "ok    $1"; else echo "FAIL  $1: got \"$2\", expected \"$3\""; fail=1; fi; }
limit() { node "$S/limit.mjs" "$@" 2>"$T/err"; }

is "a quick command keeps its output" "$(limit 20 echo done)" done
limit 20 true;               is "a quick command keeps its success" $? 0
limit 20 bash -c 'exit 7';   is "a failing command keeps its own exit code" $? 7
limit 20 no-such-command;    is "a command that does not exist fails" $? 127
limit soon true;             is "a limit that is not a number is refused" $? 2
limit 0 true;                is "a limit of zero is refused" $? 2
limit 20;                    is "a limit without a command is refused" $? 2

t0=$SECONDS
limit 1 bash -c "(sleep 5; echo alive >'$T/child') & wait"; rc=$?
is "a hung command is stopped with 124" $rc 124
is "it is stopped near the limit, not at its own end" "$([ $((SECONDS - t0)) -lt 5 ] && echo yes)" yes
is "the message says what was stopped" "$(grep -c 'LIMIT: "bash' "$T/err")" 1
limit 1 bash -c "trap '' TERM; while :; do date +%s%N >'$T/stubborn'; sleep 0.2; done"; is "a command that ignores the polite stop ends with 124" $? 124
a="$(cat "$T/stubborn")"; sleep 1; is "and it is really dead" "$(cat "$T/stubborn")" "$a"
node "$S/limit.mjs" 20 bash -c "while :; do date +%s%N >'$T/orphan'; sleep 0.2; done" & p=$!; sleep 1; kill -TERM $p; wait $p
is "stopping the limit itself is not a success" $? 130
sleep 0.5; a="$(cat "$T/orphan")"; sleep 1; is "stopping the limit itself stops its command" "$(cat "$T/orphan")" "$a"
sleep 3; is "what the hung command started is stopped too" "$(cat "$T/child" 2>/dev/null)" ""
for f in render.sh hook.sh; do
  is "$f draws nothing without a limit" "$(grep -E 'npx remotion (still|render)|node scripts/draw.mjs' "$S/$f" | grep -vc 'limit.mjs')" 0
done
[ $fail = 0 ] && echo "ALL OK" || { echo "TESTS FAILED"; exit 1; }
