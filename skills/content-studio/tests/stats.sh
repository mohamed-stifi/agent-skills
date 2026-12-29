#!/usr/bin/env bash
# Behaviour of the numbers script. usage: bash tests/stats.sh
set -uo pipefail
SKILL="$(cd "$(dirname "$0")/.." && pwd)"; T="$(mktemp -d "${TMPDIR:-/tmp}/stats.XXXXXX")"; trap 'rm -rf "$T"' EXIT
cp "$SKILL/scripts/stats.mjs" "$T/"; fail=0
stats() { node "$T/stats.mjs" "$@"; }
# rows "<row>"...: a numbers file with these rows
rows() { cp "$SKILL/templates/stats.csv" "$T/stats.csv"; printf '%s\n' "$@" >>"$T/stats.csv"; }
# row <read_at> <platform> <video> <posted_at> <views> [length] [avg watch] [saves] [shares]
row() { echo "$1,$2,$3,$4,${6:-},$5,,,,${8:-},${9:-},,${7:-},,,,,,"; }
expect() { # expect <pass|fail> <pattern in the output> <behaviour> <command...>
  local want=$1 re=$2 name=$3 out rc got=pass; shift 3; out="$("$@" 2>&1)"; rc=$?; [ $rc = 0 ] || got=fail
  if [ $got = "$want" ] && grep -qE -- "$re" <<<"$out"; then echo "ok    $name"; else echo "FAIL  $name (exit $rc)"; sed 's/^/        /' <<<"$out"; fail=1; fi; }
without() { local re=$1 name=$2 out; shift 2; out="$("$@" 2>&1)"; if grep -qE -- "$re" <<<"$out"; then echo "FAIL  $name"; sed 's/^/        /' <<<"$out"; fail=1; else echo "ok    $name"; fi; }
P="2026-12-20 10:00"; R="2026-12-25 10:00"

echo "# checking"
rows "$(row "$R" tiktok a "$P" 100)";                  expect pass "ok: 1 rows" "a good row is accepted, unread numbers stay empty" stats check
rows "$(row "25/12/2026" tiktok a "$P" 100)";          expect fail "line 2: read_at" "a date in another form is refused, with its line" stats check
rows "$(row "$P" tiktok a "$R" 100)";                  expect fail "before it was posted" "a reading before the post is refused" stats check
rows "$(row "$R" tiktoc a "$P" 100)";                  expect fail 'platform "tiktoc"' "an unknown platform is refused" stats check
rows "$(row "$R" tiktok a "$P" 1.2K)";                 expect fail "not a number" "1.2K is refused: write the number" stats check
rows "$(row "$R" tiktok a "$P" "")";                   expect fail "views is empty" "a row without views is refused" stats check
rows "$(row "$R" tiktok "" "$P" 5)";                   expect fail "video is empty" "a row without a video is refused" stats check
rows "$(row "$R" tiktok a "$P" 100)" "$(row "$R" tiktok a "$P" 100)"; expect fail "line 3: is written twice" "the same reading twice is refused" stats check
rows "$R,tiktok,a,$P,,5,,,,,,,,101,,,,,";              expect fail "full_pct is over 100" "a share over 100 is refused" stats check
rows "$(row "$R" tiktok a "$P" 100),x";                expect fail "has 20 cells" "a comma inside a note is refused" stats check
echo "a,b" >"$T/stats.csv";                            expect fail "first line must be" "another file shape is refused" stats check
rm "$T/stats.csv";                                     expect fail "missing" "a missing file is explained" stats check

echo "# reporting"
rows "$(row "$R" tiktok a "$P" 100)" "$(row "$R" tiktok b "$P" 200)" "$(row "$R" tiktok c "$P" 400)"
                                                       expect pass "needs 4 posts" "three posts are too few for a lift" stats report
                                                       without "[0-9]x" "no lift is printed for three posts" stats report
rows "$(row "$R" tiktok a "$P" 100)" "$(row "$R" tiktok b "$P" 200)" "$(row "$R" tiktok c "$P" 400)" "$(row "$R" tiktok d "$P" 3000)"
                                                       expect pass "d +120 +3000 +10.0x" "lift is measured against the middle, so one hit does not hide the others" stats report
                                                       expect pass "low confidence" "under 10 posts the confidence is low" stats report
rows "$(row "$R" tiktok a "$P" 100)" "$(row "$R" youtube a "$P" 900)"
                                                       expect pass "TIKTOK +1 posts, middle 100" "platforms are never mixed" stats report
                                                       without "TIKTOK" "one platform can be asked alone" stats report youtube
                                                       expect fail "no rows for" "a platform without numbers says so" stats report facebook
                                                       expect fail "platform must be" "an unknown platform is explained" stats report x
rows "$(row "$R" tiktok a "$P" 100 25 5 2 3)";         expect pass "a +120 +100 +- +5 +20 .* 5$" "watch time is shown as a share of the length, saves and shares together" stats report
rows "$(row "$R" tiktok a "$P" 100)";                  expect pass " -$" "saves and shares that were not read are not zero" stats report
rows "$(row "2026-12-25 09:59" tiktok a "2026-12-24 10:00" 100)"; expect pass "a \*" "a post under 24 h is marked" stats report
rows "$(row "2026-12-25 10:00" tiktok a "2026-12-24 10:00" 100)"; without "a \*" "a post of exactly 24 h is not marked" stats report
rows "$(row "$R" tiktok a "$P" 100)" "$(row "$R" tiktok b "2026-12-23 10:00" 50)"; expect pass "b \+ +48" "a post under half the age of the oldest is marked" stats report

echo "# growing"
rows "$(row "2026-12-22 08:00" facebook a "$P" 400)" "$(row "2026-12-21 20:00" facebook a "$P" 100)" "$(row "2026-12-22 20:00" facebook a "$P" 460)"
                                                       expect pass "12-21 20:00 +12-22 08:00 +\+300 +25.0" "growth in the night is shown, whatever the order of the rows" stats report
                                                       expect pass "12-22 08:00 +12-22 20:00 +\+60 +5.0" "growth in the day is shown next to it" stats report
                                                       expect pass "a +58 +460" "the table uses the last reading only" stats report
rows "$(row "$R" facebook a "$P" 10)" "$(row "$R" facebook a "2026-12-22 10:00" 20)"
                                                       expect pass "2 posts" "the same video posted twice is two posts" stats report
                                                       without "growth" "two posts of one video are not growth" stats report
echo "# at the limits"
many() { local a=() i; for i in $(seq "$1"); do a+=("$(row "$R" tiktok "v$i" "$P" $((i * 100)))"); done; rows "${a[@]}"; }
many 9;                                                expect pass "low confidence" "nine posts are still low confidence" stats report
many 10;                                               without "low confidence" "ten posts are enough" stats report
first_video() { stats report | sed -n 4p; }
                                                       expect pass "v10 " "the best video comes first" first_video
rows "$R,tiktok,a,$P,,5,,,,,,,,100,,,,,";              expect pass "ok: 1 rows" "a share of exactly 100 is accepted" stats check
rows "$(row "2026-12-25 09:59" tiktok a "2026-12-24 10:00" 100)"; expect pass "do not judge it yet" "the mark of a young post is explained" stats report
rows "$(row "$R" tiktok a "$P" 100)" "$(row "$R" tiktok b "2026-12-23 10:00" 50)"; expect pass "can still grow" "the mark of a younger post is explained" stats report
rows "$(row "$R" tiktok a "$P" 100)" "$(row "$R" tiktok b "2026-12-22 22:00" 50)"; without "b \+" "a post of exactly half the age is not marked" stats report
rows "$(row "$R" tiktok a "$P" 100 "" 5)";             expect pass "a +120 +100 +- +5 +- " "watch time without a length has no share" stats report
rows "$(row "2026-12-24 10:00" tiktok a "$P" 100)" "$(row "$R" tiktok a "$P" 100)"; expect pass "\+0 +0.0" "no growth is shown as +0" stats report
rows "$(row "2026-12-24 10:00" tiktok a "$P" 148)" "$(row "$R" tiktok a "$P" 100)"; expect pass " -48 +-2.0" "views that a platform took away are shown as a loss" stats report
rows "$(row "$R" tiktok a "$P" 100)"; sed 's/$/\r/' "$T/stats.csv" >"$T/w" && mv "$T/w" "$T/stats.csv"
                                                       expect pass "ok: 1 rows" "a file saved by a spreadsheet on Windows is accepted" stats check
[ $fail = 0 ] && echo "ALL OK" || { echo "TESTS FAILED"; exit 1; }
