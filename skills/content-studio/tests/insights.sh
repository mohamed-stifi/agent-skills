#!/usr/bin/env bash
# Behaviour of insights.mjs and rivals.mjs. usage: bash tests/insights.sh
set -uo pipefail
SKILL="$(cd "$(dirname "$0")/.." && pwd)"; T="$(mktemp -d "${TMPDIR:-/tmp}/insights.XXXXXX")"; trap 'rm -rf "$T"' EXIT
cp "$SKILL"/scripts/{stats,insights,rivals}.mjs "$T/"; fail=0
ins() { node "$T/insights.mjs" "$@"; }; riv() { YTDLP="$T/yt-dlp" node "$T/rivals.mjs" "$@"; }
show() { ins dashboard "$@" >"$T/log" 2>&1 || { cat "$T/log"; return 1; }; cat "$T/dashboard.html"; }
expect() { # expect <pass|fail> <pattern> <behaviour> <command...>
  local want=$1 re=$2 name=$3 out rc got=pass; shift 3; out="$("$@" 2>&1)"; rc=$?; [ $rc = 0 ] || got=fail
  if [ $got = "$want" ] && grep -qE -- "$re" <<<"$out"; then echo "ok    $name"; else echo "FAIL  $name (exit $rc)"; head -c 1500 <<<"$out" | sed 's/^/        /'; fail=1; fi; }
without() { local re=$1 name=$2 out; shift 2; out="$("$@" 2>&1)"; if grep -qE -- "$re" <<<"$out"; then echo "FAIL  $name"; grep -E -- "$re" <<<"$out" | head -c 600; fail=1; else echo "ok    $name"; fi; }
R="2026-12-25 10:00"; P="2026-12-20 10:00"; Y="2026-12-25 01:00"
rows() { cp "$SKILL/templates/stats.csv" "$T/stats.csv"; printf '%s\n' "$@" >>"$T/stats.csv"; }
# row <platform> <video> <views> [posted] [likes] [at3] [saves] [avg watch] [read]
row() { echo "${9:-$R},$1,$2,${4:-$P},20,$3,,${5:-},,${7:-},,,${8:-},,,${6:-},,,"; }
# four <platform> <views of a b c d>
four() { row "$1" a "$2"; row "$1" b "$3"; row "$1" c "$4"; row "$1" d "$5"; }
traits() { echo "$1" >"$T/videos.json"; }; traits '{}'

echo "# the same film on several platforms"
rows "$(four tiktok 100 100 100 300)" "$(four youtube 100 100 100 100)"; expect pass "d: uneven: tiktok 3x, youtube 1x.*differs on youtube" "strong on one platform and not on another points to the platform" ins facts
rows "$(four tiktok 50 100 100 130)" "$(four youtube 70 100 100 130)"
                                             expect pass "a: weak everywhere" "weak everywhere points to the film" ins facts
                                             expect pass "d: strong everywhere" "strong everywhere is something to repeat" ins facts
                                             expect pass "b: about the same everywhere" "small differences are not explained" ins facts
rows "$(four tiktok 100 100 100 150)" "$(four youtube 100 100 100 76)"; without "d: uneven" "under twice as good is not uneven" ins facts
rows "$(four tiktok 100 100 100 160)" "$(four youtube 100 100 100 80)"; expect pass "d: uneven" "twice as good is uneven" ins facts
rows "$(four tiktok 100 100 100 300)" "$(row youtube a 100)" "$(row youtube b 100)" "$(row youtube c 100)" "$(row youtube d 9 "$Y")"
                                             expect pass "d: needs 2 platforms.*still young: youtube" "a post under 24 h is never the reason" ins facts
rows "$(four tiktok 100 100 100 300)" "$(row youtube d 9)"; expect pass "d: needs 2 platforms" "a platform with under 4 posts gives no verdict" ins facts
rows "$(four tiktok 100 100 100 300)" "$(row tiktok d 5 "2026-12-21 10:00")"; expect pass "d +300 3x" "a video posted twice counts once, with its better post" ins facts
rows "$(four tiktok 100 100 100 300)" "$(row tiktok d 20 "$P" "" "" "" "" "2026-12-21 10:00")"; expect pass "d +300 3x" "only the last reading counts, whatever the order" ins facts

echo "# signals"
rows "$(row tiktok a 1000 "$P" "" 50)" "$(row tiktok b 1000 "$P" "" 50)" "$(row tiktok c 1000 "$P" "" 40)" "$(row tiktok d 1000 "$P" "" 60)" "$(row tiktok e 1000 "$P" "" 49)"
                                             expect pass "c .* 40 LOW" "20% under the platform's middle is LOW" ins facts
                                             expect pass "d .* 60 HIGH" "20% over it is HIGH" ins facts
                                             without "49 LOW" "a small difference has no mark" ins facts
rows "$(row tiktok a 1000 "$P" 2)" "$(row tiktok b 1000 "$P" 2)" "$(row tiktok c 1000 "$P" 9)"; without "9 HIGH" "9 likes against 2 is noise" ins facts
rows "$(row tiktok a 1000 "$P" 2)" "$(row tiktok b 1000 "$P" 2)" "$(row tiktok c 1000 "$P" 10)"; expect pass "10 HIGH" "10 events can be compared" ins facts
rows "$(row tiktok a 1000 "$P" 10)" "$(row tiktok b 1000 "$P" 10)" "$(row tiktok c 1000 "$P" 0)"; expect pass " 0 LOW" "nothing where 10 were expected is LOW" ins facts
rows "$(row tiktok a 100)";                  expect pass "only views were read" "a platform with views only says so" ins facts
rows "$(row tiktok a 1000 "$P" "" 50)" "$(row tiktok b 1000 "$P" "" 50)" "$(row tiktok c 1000 "$P" "" 50)" "$(row tiktok y 9 "$Y" "" 10)" "$(row tiktok z 9 "$Y" "" 10)" "$(row tiktok w 9 "$Y" "" 10)" "$(row tiktok v 9 "$Y" "" 10)"
                                             expect pass "y .* 10 LOW" "young posts do not move the middle of a signal" ins facts
rows "$(row tiktok a 1000 "$P" "" "" "" 5)"; expect pass "a .* 25$" "watch time is a share of the length" ins facts

echo "# a ceiling"
rows "$(four tiktok 100 110 120 125)";       expect pass "CEILING +tiktok.*between 100 and 125" "four posts that stop at the same place are a ceiling" ins facts
rows "$(four tiktok 100 110 120 126)";       without "CEILING" "a wider range is not a ceiling" ins facts
rows "$(row tiktok a 100)" "$(row tiktok b 100)" "$(row tiktok c 100)"; without "CEILING" "three posts are too few for a ceiling" ins facts

echo "# patterns"
rows "$(four tiktok 100 100 100 300)";       expect pass "no traits written for: a, b, c, d" "videos without traits are named" ins facts
traits '{"a":{"traits":{"open":"still","len":"long"}},"b":{"traits":{"open":"still","len":"long"}},"d":{"traits":{"open":"hands","len":"short"}}}'
                                             expect pass "\[hint\] open: hands / still +=  len: short / long" "traits that always came together are not separated" ins facts
                                             expect pass "hands: 3x \(d\)" "the better value comes first with its videos" ins facts
six() { rows "$(row tiktok a "$1")" "$(row tiktok b "$2")" "$(row tiktok c "$3")" "$(row tiktok d "$4")" "$(row tiktok e "$5")" "$(row tiktok f "$6")"; }
traits '{"a":{"traits":{"open":"x"}},"b":{"traits":{"open":"x"}},"c":{"traits":{"open":"x"}},"d":{"traits":{"open":"y"}},"e":{"traits":{"open":"y"}},"f":{"traits":{"open":"y"}}}'
six 100 100 100 200 200 200;                 expect pass "\[pattern\] open: y / x" "three against three without overlap is a pattern" ins facts
six 100 100 210 200 200 220;                 expect pass "\[hint\] open" "sides that overlap stay a hint" ins facts
six 100 100 100 125 125 125;                 expect pass "\[hint\] open" "a small difference stays a hint" ins facts
traits '{"a":{"traits":{"open":"x"}},"b":{"traits":{"open":"x"}}}'; expect pass "none: videos.json needs" "one value has nothing to compare" ins facts

echo "# one video, one platform"
rows "$(four tiktok 100 100 100 300)" "$(four youtube 100 100 100 100)"; traits '{}'
                                             without "^  a " "asking for one video leaves the others out" ins facts d
                                             without "youtube" "asking for one platform leaves the others out" ins facts tiktok
                                             expect fail 'no numbers for "zz". Videos: a, b' "an unknown video lists the real ones" ins facts zz
                                             expect fail "no numbers for facebook" "a platform without numbers says so" ins facts facebook

echo "# insights must point to real numbers"
rows "$(row tiktok a 1000 "$P" "" 50)" "$(row tiktok b 1000 "$P" "" 50)" "$(row tiktok c 1000 "$P" "" 40)" "$(row tiktok d 3000 "$P" "" 60)"
good() { cat <<'J'
{"read_at":"2026-12-25 10:00","findings":[{"id":"s","what":"They leave.","kind":"measured","evidence":["tiktok/c/at3_pct=40","tiktok/d/lift=3"]},{"id":"u","what":"Which countries?","kind":"unknown","check":"read them"}],
"changes":[{"where":"video","now":"n","then":"t","from":["s"]}],
"hypotheses":[{"id":"h","next":true,"status":"proposed","believe":"b","from":["s"],"change_one":"c","keep_same":"k","metric":"at3_pct","platforms":["tiktok"],"videos":3,"wins_if":"over 50","wrong_if":"under 45"}]}
J
}
# with <change in JavaScript, d = the insights>: write a changed copy
with() { good | node -e 'let s="";process.stdin.on("data",c=>s+=c).on("end",()=>{const d=JSON.parse(s),f=d.findings[0],u=d.findings[1],c=d.changes[0],h=d.hypotheses[0];eval(process.argv[1]);console.log(JSON.stringify(d))})' "$1" >"$T/insights.json"; }
bad() { with "$1"; expect fail "$2" "$3" ins check; }
with "";                                     expect pass "ok: 2 findings, 1 changes, 1 hypotheses" "complete insights are accepted" ins check
bad 'f.evidence=["tiktok/c/at3_pct=41"]' "the numbers say 40" "an invented number is refused, with the real one"
bad 'f.evidence=["tiktok/z/at3_pct=41"]' "no such video" "an unknown video is refused"
bad 'f.evidence=["tiktok/c/full_pct=4"]' "full_pct was not read" "a number that was not read is refused"
bad 'f.evidence=["tiktok/c/mood=4"]' "not a number we read" "an unknown measure is refused"
bad 'f.evidence=["people say so"]' "must look like" "a sentence is not evidence"
bad 'f.evidence=[]' "needs evidence" "a measured finding needs evidence"
bad 'f.kind="likely"' "how we will know" "an explanation says how to check it"
bad 'delete u.check' "how we will know" "an unknown says how to find out"
bad 'f.kind="sure"' "kind must be" "an unknown kind is refused"
bad 'f.what=" "' "what is empty" "a finding says something"
bad 'delete f.id' "needs an id" "a finding has an id"
bad 'u.id="s"' "used twice" "two findings cannot share an id"
bad 'd.findings=[]' "findings: is empty" "no findings is refused"
bad 'delete d.changes' "changes: is missing" "a missing list is refused"
bad 'd.read_at="today"' "read_at: must be" "the reading that was explained is named"
bad 'd.read_at="2020-01-01 10:00"' "no numbers were read before" "a reading that does not exist is refused"
bad 'c.from=["zz"]' 'finding "zz" does not exist' "a change comes from a finding"
bad 'c.from=[]' 'must name the findings' "a change without a reason is refused"
bad 'c.where="luck"' "where must be" "a change says where it belongs"
bad 'c.where="platform"' "names no platform" "a platform change names the platform"
bad 'c.then=""' "then is empty" "a change says what to do"
bad 'd.changes=Array(6).fill(c)' "more than 5" "six changes are too many"
with 'd.changes=Array(5).fill(c)';           expect pass "5 changes" "five changes are accepted" ins check
bad 'h.wins_if="better"' "wins_if needs a number" "a win without a number is refused"
bad 'h.wrong_if="worse"' "wrong_if needs a number" "a hypothesis that cannot fail is refused"
bad 'h.videos=2' "at least 3" "two videos do not make a rule"
bad 'h.metric="vibes"' "metric must be" "the metric is one we read"
bad 'h.platforms=[]' "platforms must name" "the test says where it is read"
bad 'h.keep_same=""' "keep_same is empty" "a test says what stays the same"
bad 'h.status="maybe"' "status must be" "an unknown status is refused"
bad 'h.from=["zz"]' 'finding "zz"' "a hypothesis comes from a finding"
bad 'delete h.next' "exactly one" "one hypothesis is first"
bad 'd.hypotheses=[h,{...h,id:"i"}]' "exactly one" "two cannot both be first"
bad 'd.hypotheses=[h,1,2,3].map((x,i)=>({...h,next:i==0}))' "give 1 to 3" "four hypotheses are too many"
bad 'd.hypotheses=[]' "give 1 to 3" "no hypothesis is refused"
echo "{" >"$T/insights.json";                expect fail "not valid JSON" "a broken file is explained" ins check
with ""; echo "$(row tiktok c 1000 "$P" "" 44 "" "" "2026-12-26 10:00")" >>"$T/stats.csv"; expect pass "^ok" "old insights stay true for the reading they explain" ins check

echo "# the dashboard"
                                             expect pass "There are newer numbers" "insights older than the numbers say so" show
                                             expect pass "They leave" "reasons are on the page" show
                                             expect pass "Change only" "hypotheses are on the page" show
                                             without "They leave" "one video shows only its own reasons" show a
                                             expect pass "They leave" "the video in the evidence shows them" show c
traits '{"c":{"title":"<script>alert(1)</script>"}}'; without "<script>" "text from outside cannot run in the page" show
with 'f.evidence=["tiktok/c/at3_pct=41"]';   expect fail "is not shown" "insights that fail the check are never shown" show
echo "# at the limits"
D24="2026-12-24 10:00"; D21="2026-12-21 10:00"
rows "$(four tiktok 100 100 100 300)" "$(row youtube a 100)" "$(row youtube b 100)" "$(row youtube c 100)" "$(row youtube d 90 "$D24")"
                                             expect pass "d: uneven" "a post of exactly 24 h can be judged" ins facts
rows "$(row tiktok a 1000 "$P" "" 50)" "$(row tiktok y 9 "$Y" "" 10)" "$(row tiktok z 9 "$Y" "" 10)"; expect pass "a .* 50 HIGH" "young posts are used when nothing else exists" ins facts
rows "$(row tiktok a 1000 "$P" "" 50)" "$(row tiktok b 1000 "$P" "" 10)"; without "[0-9] (LOW|HIGH)" "two values have no middle" ins facts
rows "$(four tiktok 100 100 100 300)" "$(row tiktok a 90 "$D21")" "$(row tiktok b 90 "$D21")" "$(row tiktok c 90 "$D21")" "$(row tiktok d 90 "$D21")"
                                             expect pass "d +300 3.2x" "every post counts in the platform's middle, reposts too" ins facts
rows "$(row tiktok a 1000 "$P" "" 50)" "$(row tiktok b 1000 "$P" "" 50)" "$(row tiktok c 1000 "$P" "" 42)" "$(row tiktok d 1000 "$P" "" 58)"; without "42 LOW|58 HIGH" "16% from the middle has no mark" ins facts
traits '{"a":{"traits":{"open":"x"}},"b":{"traits":{"open":"x"}},"c":{"traits":{"open":"y"}},"d":{"traits":{"open":"y"}}}'
rows "$(four tiktok 100 100 300 300)";       expect pass "\[hint\] open: y / x" "two against two is a hint" ins facts
rows "$(four tiktok 100 100 120 120)";       expect pass "\[hint\] open" "1.2 times apart is worth a line" ins facts
rows "$(four tiktok 100 100 110 110)";       expect pass "no difference yet: open" "a trait that changes nothing is said in one line" ins facts
rows "$(four tiktok 100 100 300 300)" "$(row youtube c 100)" "$(row youtube d 100)" "$(row youtube a 1000)" "$(row youtube b 1000)" "$(four facebook 100 100 100 100)"; expect pass "no difference yet: open" "one platform alone does not make a pattern" ins facts
rows "$(row tiktok a 100)" "$(row tiktok b 100)" "$(row tiktok c 300 "$Y")" "$(row tiktok d 300 "$Y")"; without "open: y" "young posts make no pattern" ins facts
traits '{"a":{"traits":{"open":"x","len":"s"}},"b":{"traits":{"open":"x","len":"l"}},"c":{"traits":{"open":"x","len":"s"}},"d":{"traits":{"open":"y","len":"l"}}}'
rows "$(four tiktok 100 100 100 400)";       first_hint() { ins facts | grep -m1 "\[hint\]"; }; expect pass "open" "the strongest pattern comes first" first_hint
rows "$(four tiktok 100 400 100 100)"; traits '{"a":{"traits":{"open":{"x":1}}},"b":{"traits":{"open":"y"}}}'; without "object Object" "a trait that is not a word is left out" ins facts
traits '{}'; cp "$SKILL/templates/stats.csv" "$T/stats.csv"; expect fail "no rows yet" "no numbers at all is said, not shown as an empty page" ins dashboard
rows "$(four tiktok 100 100 100 300)" "$(row tiktok "x/y" 100)"; with 'f.evidence=["tiktok/x/y/views=100"];h.metric="views"'; expect pass "^ok" "a video name with a slash can be evidence" ins check
                                             expect pass "They leave" "and shows its reasons on its own page" show "x/y"
rows "$(row tiktok a 1000 "$P" "" 50)" "$(row tiktok b 1000 "$P" "" 50)" "$(row tiktok c 1000 "$P" "" 40)" "$(row tiktok d 3000 "$P" "" 60)"
bad 'c.where="platform";c.platform="myspace"' "names no platform" "a change on an unknown platform is refused"
bad 'c.now=""' "now is empty" "a change says what we do today"
bad 'h.believe=""' "believe is empty" "a hypothesis says what we believe"
bad 'h.change_one=""' "change_one is empty" "a hypothesis names the one change"
bad 'delete h.id' "id is empty" "a hypothesis has an id"
bad 'h.platforms=["myspace"]' "platforms must name" "a test on an unknown platform is refused"
bad 'h.videos=3.5' "at least 3" "half a video is refused"
bad 'd.findings=[null]' "finding 1: is empty" "an empty finding is explained"
bad 'd.changes=[null]' "change 1: is empty" "an empty change is explained"
bad 'd.hypotheses=[null]' "hypothesis 1: is empty" "an empty hypothesis is explained"
bad 'f.evidence="tiktok/c/at3_pct=40"' "evidence must be a list" "evidence outside a list is explained once"

echo "# the page keeps to its subject"
with 'd.findings.push({id:"o",what:"Other.",kind:"measured",evidence:["tiktok/a/at3_pct=50"]});d.changes.push({where:"video",now:"n",then:"other change",from:["o"]});d.hypotheses.push({...h,id:"z",next:false,believe:"zeta"});d.hypotheses.reverse()'
                                             without "newer numbers" "no warning when the insights are up to date" show
                                             without "other change" "one video shows only the changes that come from it" show c
                                             without "zeta" "one video shows only its own tests" show a
order() { show "$@" | grep -oE "first</span>|later</span>" | head -1; }; expect pass "first" "the first test is on top" order
echo "$(four youtube 100 100 100 300)" >>"$T/stats.csv"; without "They leave" "one platform shows only its own reasons" show youtube
before() { show | tr '\n' ' ' | grep -oE "What to test.*The same film" | head -c 12; }; expect pass "What to test" "what to do comes before the details" before
colour() { show | grep -oE "var\(--(up|down)\) [0-9]+%,var\(--mid\)\)\">3,000" ; }; expect pass "\-\-up" "above the middle has the colour of above" colour
with 'f.what="TikTok فيديو"';                expect pass 'dir="rtl">TikTok' "Arabic text that starts with an English name runs right to left" show
with 'f.what="<script>alert(1)</script>"';   without "<script>" "a reason cannot run code in the page" show
with "";                                     expect pass 'dir="ltr">They leave' "English text runs left to right" show
traits '{}'; rm "$T/insights.json";                       expect pass "What people did" "the numbers are shown without insights" show
                                             without "https?://|src=" "the page loads nothing from the internet" show

echo "# rivals"
fake() { cat >"$T/yt-dlp" <<J
#!/usr/bin/env bash
$1
J
chmod +x "$T/yt-dlp"; }
# page <count> <days old> [extra entries]: videos of 100 views
page() { node -e 'const [n,days,extra]=process.argv.slice(1),t=d=>Math.floor(Date.now()/1000)-d*86400-60;const e=Array.from({length:+n},(_,i)=>({id:"v"+i,url:"https://x/"+i,title:"t"+i,view_count:100,timestamp:t(+days),duration:9,comment_count:1}));
for(const [id,v,d] of JSON.parse(extra||"[]"))e.push({id,url:"https://x/"+id,title:id,view_count:v,timestamp:t(d)});console.log(JSON.stringify({entries:e}))' "$@" >"$T/page.json"; fake "cat '$T/page.json'"; }
U=https://www.tiktok.com/@one
                                             expect fail "no pages yet" "a report without a scan explains itself" riv report
page 10 20 '[["big",300,20],["low",30,20],["mid",299,20],["ok",31,20],["fresh",10,2],["hot",900,2]]'
                                             expect pass "ok @one: 16 videos" "a page is scanned" riv scan "$U"
                                             expect pass "outlier +big +300 +3x" "three times the page's middle is an outlier" riv report
                                             expect pass "flop +low +30 +0.3x" "under a third is a flop" riv report
                                             without " mid | ok " "a normal video is not listed" riv report
                                             without "fresh" "a video of 2 days is not a flop" riv report
                                             expect pass "outlier +hot" "a new video that already won is an outlier" riv report
rows "$(row tiktok a 100)"; with 'f.evidence=["rival/@one/big/views=300"];f.id="s";d.findings=[f];'; expect pass "^ok" "a rival's number is evidence" ins check
bad 'f.evidence=["rival/@one/big/views=301"];d.findings=[f]' "rivals.json says 300" "an invented rival number is refused"
bad 'f.evidence=["rival/@two/big/views=300"];d.findings=[f]' "not in rivals.json" "a page that was not scanned is refused"
rm "$T/insights.json";                       expect pass "@one" "rivals are on the dashboard" show
page 9 20;  riv scan "$U" >/dev/null;        expect pass "middle unknown" "nine settled videos give no middle" riv report
page 20 20; riv scan "$U" >/dev/null;        expect pass "newest 10.*1x$" "the newest videos are compared with the page" riv report
                                             without "16 videos" "a new scan replaces the old one" riv report
node -e 'const t=d=>Math.floor(Date.now()/1000)-d*86400;console.log(JSON.stringify({entries:Array.from({length:30},(_,i)=>({id:"v"+i,title:"",view_count:i<10?40:100,timestamp:t(10+i)}))}))' >"$T/page.json"
riv scan "$U" >/dev/null;                    expect pass "0.4x - the format is tiring" "a page whose newest videos fall is tiring" riv report
echo '{"entries":[{"id":"a","title":"x","view_count":null}]}' >"$T/page.json"; expect fail "shows no view counts" "a list without views is not read as zero" riv scan https://www.youtube.com/@two/shorts
fake 'echo "ERROR: blocked" >&2; exit 1';    expect fail "NOT READ @two: ERROR: blocked" "a page that refuses is named" riv scan https://www.tiktok.com/@two
                                             expect pass "@one" "a failed scan keeps the older pages" riv report
                                             expect fail "give page addresses" "another address is never opened" riv scan "https://evil.example/@one"
                                             expect fail "give page addresses" "an option cannot be given as a page" riv scan --exec=x
echo "# rivals at the limits"
page 9 20 '[["ten",100,20],["n1",9000,1],["n2",9000,1],["n3",9000,1],["n4",9000,1],["n5",9000,1],["n6",9000,1],["n7",9000,1],["n8",9000,1],["n9",9000,1],["n10",9000,1],["n11",9000,1]]'; riv scan "$U" >/dev/null
                                             expect pass "middle 100" "ten settled videos give a middle, and new ones do not move it" riv report
echo '{"entries":['"$(for i in 1 2 3 4 5 6 7 8 9 10; do printf '{"id":"z%s","title":"t","view_count":0},' $i; done)"'{"id":"z","title":"t","view_count":5}]}' >"$T/page.json"; riv scan "$U" >/dev/null
                                             expect pass "too few views to compare" "a page without views is explained" riv report
page 11 20 '[["m1",400,20],["m2",900,20]]'; riv scan "$U" >/dev/null
best() { riv report | grep -m1 outlier; };   expect pass "m2" "the strongest video comes first" best
page 15 20; riv scan "$U" >/dev/null;        without "newest 10" "under 20 videos nothing is said about tiring" riv report
riv scan https://www.youtube.com/@one/videos >/dev/null; expect pass "@one \(youtube" "the same name on another platform is another page" riv report
                                             expect pass "@one \(tiktok" "and the first one stays" riv report
for u in "https://evil.example/www.tiktok.com/@one" "https://evil.example/tiktok.com/@one" "https://evil/tiktok.com/@one" "https://www.evil/tiktok.com/@one" "xhttps://www.tiktok.com/@one" "https://www.tiktok.com/@one/video/1" "https://www.tiktok.com.evil.example/@one" "http://www.tiktok.com/@one"; do expect fail "give page addresses" "refused: $u" riv scan "$u"; done
echo '{"entries":['"$(printf '{"id":"a%s","title":"t","view_count":100},' 1 2 3 4 5 6 7 8 9 10 11)"'{"id":"few","title":"few","view_count":1}]}' >"$T/page.json"; riv scan "$U" >/dev/null
                                             without "flop" "a video without a date is never called a flop" riv report
node -e 'const fs=require("fs"),f=process.argv[1],d=JSON.parse(fs.readFileSync(f));d.pages=[{...d.pages[0],middle:1,videos:[{id:"1",mark:"outlier",lift:9,views:9,title:"q",url:"javascript:alert(1)"},{id:"2",mark:"outlier",lift:8,views:8,title:"q",url:"https://x/\"onclick=1"}]}];fs.writeFileSync(f,JSON.stringify(d))' "$T/rivals.json"
                                             without 'javascript:|"onclick' "a strange link from outside cannot run" show
[ $fail = 0 ] && echo "ALL OK" || { echo "TESTS FAILED"; exit 1; }
