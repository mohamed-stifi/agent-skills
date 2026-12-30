#!/usr/bin/env bash
# Behaviour of the gates (check, post, hook check, QC) on small made-up episodes. No npm install, no browser.
# usage: bash tests/gates.sh     (hook check + QC tests need ffmpeg; they are skipped without it)
set -uo pipefail
SKILL="$(cd "$(dirname "$0")/.." && pwd)"
T="$(mktemp -d "${TMPDIR:-/tmp}/gates.XXXXXX")" && [ -d "$T" ] || { echo "cannot make a temp folder"; exit 1; }
trap 'rm -rf "$T"' EXIT
fail=0
# episode '<js that edits e>': a valid short episode, then the edit
episode() { node -e '
const e={id:"t",handle:"@p",hookStyle:"big",target:[8,20],hud:{meter:{label:"HEAT"},tags:["ILLUSTRATION"]},
beats:[{id:"hook",kind:"hook",text:"OIL FIRE\n{y}NO WATER?{/}",meter:60,sec:3},{id:"a",text:"THE {r}OIL{/} IS TOO HOT.",meter:80,sec:4},{id:"poll",kind:"poll",text:"YOU?",options:["A","B"],pick:1,sec:3}],
post:{title:"T",caption:"C",hashtags:["#a","#b"],sources:["S1","S2"]}};
const [hook]=e.beats; eval(process.argv[1]); require("fs").writeFileSync("src/episodes/t/episode.json",JSON.stringify(e))' "$1"; }
# expect <pass|fail> <text in the output> <behaviour> <command...>
expect() { local want=$1 text=$2 name=$3 out rc got; shift 3; out="$("$@" 2>&1)"; rc=$?; got=pass; [ $rc = 0 ] || got=fail
  if [ $got = "$want" ] && grep -qF -- "$text" <<<"$out"; then echo "ok    $name"; else echo "FAIL  $name (exit $rc)"; sed 's/^/        /' <<<"$out"; fail=1; fi; }
check() { node scripts/check.mjs t; }
post() { rm -f out/t/post.txt; node scripts/post.mjs t && cat out/t/post.txt; }

text_gates() {
  episode '';                                           expect pass "CHECK OK" "check accepts a big hook with a HUD value" check
  episode 'hook.text="EXTINGUISHER\n{y}WHY?{/}"';       expect fail "word longer than 11" "check refuses a hook word wider than the screen" check
  episode 'hook.text="A B C D\n{y}E F G?{/}"';          expect fail "has 7 words (max 6)" "check refuses a hook of 7 words" check
  episode 'hook.text="A B C\n{y}D E F?{/}"';            expect pass "CHECK OK" "check accepts a hook of 6 words" check
  episode 'hook.text="A\nB\nC\n{y}D?{/}"';              expect fail "4 lines (max 3" "check refuses a hook of 4 lines" check
  episode 'delete hook.meter';                          expect fail 'needs "meter"' "check refuses a big hook without a HUD value" check
  episode 'delete e.hookStyle; delete hook.meter; hook.text="HER FACE DROOPS.\n{y}WHY CHECK THE CLOCK?{/}"'
                                                      expect pass "CHECK OK" "check still accepts the older card hook" check
  episode 'e.target=[2,9]';                             expect fail "max 9 s" "check refuses a video longer than its target" check
  episode 'e.target=[15,20]';                           expect pass "target 15-20 s" "check warns when a video is shorter than its target" check
  episode 'e.beats[1].sec=70; delete e.target';         expect fail "max 75 s" "check keeps the 75 s limit without a target" check

  episode '';                                           expect pass "#a #b" "post lists the hashtags" post
                                                      expect pass "- S2" "post lists every source" post
  episode 'delete e.post.caption';                      expect fail "caption" "post refuses a missing field" post
  BIG='e.textStyle="big"; e.beats.pop(); e.beats[1].sec=7; e.value="A firework can look dead and still burn."; e.post.ask="Send this.";'
  episode "$BIG";                                      expect pass "CHECK OK" "check accepts big text without a poll" check
  episode "$BIG e.beats[1].text='EIGHTEEN LETTERS12 EIGHTEEN LETTERS34'"; expect pass "CHECK OK" "check accepts 2 lines of 18 characters" check
  episode "$BIG e.beats[1].text='ONE TWO THREE FOUR FIVE SIX SEVEN EIGHT NINE'"; expect fail "3 lines (max 2" "check refuses a big caption of 3 lines" check
  episode "$BIG e.beats[1].text='ABCDEFGHIJKLMNOPQRS'"; expect fail "longer than 18" "check refuses a word wider than the big caption" check
  episode "$BIG e.beats[1].kind='rule'; e.beats[1].text='ONE TWO THREE FOUR FIVE SIX SEVEN EIGHT NINE'"; expect fail "3 lines (max 2" "check applies the big text limit to the rule too" check
  episode "$BIG e.value='Fire is dangerous.'";         expect fail "value gate" "check refuses a video without something to tell a friend" check
  episode "$BIG delete e.post.ask";                    expect fail "post.ask missing" "check refuses a video without its one request" check
  episode "$BIG hook.hudText='MINUTE 12'; hook.side={status:'WAIT NOW'}"; expect fail "too wide for the big HUD" "check refuses a HUD that overlaps" check
  episode "$BIG hook.hudText='MINUTE 1'; hook.side={status:'WAIT NO'}"; expect fail "too wide" "check measures the HUD number and word together" check
  episode "$BIG hook.hudText='MIN 12'; hook.side={status:'STAY BACK'}"; expect pass "CHECK OK" "check accepts a HUD that exactly fills the row" check
  episode "$BIG hook.hudText='MIN 12'; hook.side={status:'STAY BACK'}; e.beats[1].side={status:'TOO CLOSE!'}; e.beats[1].hudText='MIN 13'"; expect fail "too wide" "check looks at the HUD of every beat" check
  episode "$BIG hook.hudText='MIN 123'; hook.side={status:'WAIT NOW'}"; expect fail "too wide" "check refuses a HUD one letter too wide" check
  episode "$BIG e.value='A dud can burn late.'";       expect fail "value gate" "check refuses a value of 5 words" check
  episode "$BIG e.value='A dud can still burn you.'";  expect pass "CHECK OK" "check accepts a value of 6 words" check
  BIGPOLL='e.textStyle="big"; e.value="A firework can look dead and still burn."; e.post.ask="Send this.";'
  episode "$BIGPOLL";                                  expect pass "a poll is a second request" "check warns about a poll next to the one request" check
  episode "$BIGPOLL e.beats[2].text='WHICH ONE WOULD YOU REALLY PICK TODAY OR TOMORROW?'"; expect pass "CHECK OK" "check keeps the older text limit for a poll" check
  nowarn() { local out; out="$(check)" && ! grep -qF -- "$1" <<<"$out" && echo "$out"; }
  episode "$BIG";                                      expect pass "CHECK OK" "check does not ask a big text video to end on a poll" nowarn 'last beat should be'
                                                       expect pass "CHECK OK" "check does not ask a big text video for the older beats" nowarn 'beat; the format'
  episode "$BIG e.hud.meter.unit=' DEGREES'";          expect fail "too wide" "check counts the meter unit in the HUD width" check
  episode "$BIG e.hud.meter.label='TEMPERATURE HERE'"; expect fail "too wide" "check counts the meter label until a status replaces it" check
  episode "$BIG hook.side={status:'STAY BACK!'}; e.beats[1].hudText='MIN 1234'"; expect fail "too wide" "check keeps the last status on later beats" check
  episode "$BIG e.beats[1].silent=true; delete e.beats[1].text"; expect pass "CHECK OK" "check accepts a caption beat that is silent on purpose" check
  episode "$BIG delete e.beats[1].text";               expect fail "needs text" "check refuses a caption beat without text" check
  episode "$BIG hook.silent=true; delete hook.text";   expect fail "needs text" "check refuses a hook without text even when silent" check
  l2() { post | grep -x -- "- S2"; }
  episode '';                                           expect pass "- S2" "post puts each source on its own line" l2
  episode 'e.post.sources=["S1","S2","S3"]';            expect pass "- S3" "post keeps a third source" post
  episode 'e.post.caption=""';                          expect fail "caption" "post refuses an empty field" post
  episode 'hook.text="GREASE FLAME\n{y}WHY?{/}"';       expect pass "CHECK OK" "check wraps a big hook at 11 characters" check
  episode 'hook.text="A\nB\nC\n{y}D?{/}"';              expect fail "big hook has 4 lines" "check names the big hook when it has too many lines" check
  episode 'delete e.target';                            expect pass "target 55-75 s" "check warns under 55 s without a target" check
  episode 'e.target=[2,10]';                            expect pass "CHECK OK" "check accepts a video of exactly the longest length" check
  echo '{{situation}} {{hashtags}} #b' > templates/post.txt
  episode 'e.post.situation="Pan on fire"';             expect pass "Pan on fire #a #b" "post fills a custom template without repeating its hashtags" post
  episode '';                                           expect fail "situation" "post names the missing custom field" post
  echo '{{hashtags}} #b' > templates/post.txt; episode ''
  episode 'e.textStyle="big";e.value="one two three four five six";e.post.ask="Send it";e.beats.at(-1).kind="caption";delete e.beats.at(-1).options;e.beats.at(-1).text="BYE";hook.text="IT IS DEAD"'
  quiet() { ! check | grep -q 'WHY'; };                 expect pass "" "check lets a big hook leave the question open without a question mark" quiet
  mkdir -p gatedir; echo 'console.error("GATE: asked "+process.argv.slice(2).join(" ")); process.exit(1)' >gatedir/gate.mjs
  export CONTENT_GATE=gatedir/gate.mjs
  expect fail "asked require t B" "the hook is not drawn before the scenes are approved" bash scripts/hook.sh t
  expect fail "asked require t B" "the sheet is not drawn before the scenes are approved" bash scripts/render.sh t --sheet
  expect fail "asked require t B" "the draft of the film is not drawn before the scenes are approved" bash scripts/render.sh t --draft
  expect fail "asked require t D" "the video is not drawn before the frames are approved" bash scripts/render.sh t
  expect fail "asked require t D" "a part is not drawn before the frames are approved" bash scripts/render.sh t --beat a
  unset CONTENT_GATE
  l1() { post | grep -x -- "#a #b"; };                  expect pass "#a #b" "post writes a hashtag of the template only once" l1
}
hook_gate() {
  hookcheck() { node scripts/hook-check.mjs t f; }
  frames() { rm -rf f; mkdir f; ffmpeg -loglevel error -f lavfi -i "$1" -frames:v 90 f/%03d.png; }
  LIVE="nullsrc=s=270x480:r=30,format=gray,geq=lum='random(1)*255'"; episode ''
  frames "$LIVE";                                     expect pass "measured checks pass" "hook check accepts a busy moving scene" hookcheck
  episode 'delete e.hookStyle';                       expect fail "FAIL  text >= 6 %" "hook check refuses the small card text" hookcheck
  episode 'delete hook.meter';                        expect fail "FAIL  HUD" "hook check refuses a hook without the HUD" hookcheck
  episode 'hook.text="A B C D\nE F G?"';              expect fail "FAIL  text <= 6 words" "hook check refuses 7 words" hookcheck
  episode ''
  frames "$LIVE,loop=loop=30:size=1:start=40";        expect fail "FAIL  no calm moment" "hook check refuses a scene that freezes" hookcheck
  frames "$LIVE,loop=loop=20:size=1:start=0";         expect fail "FAIL  motion in frame 0" "hook check refuses a still first frame" hookcheck
  frames "$LIVE,drawbox=0:0:270:160:black:fill";      expect fail "FAIL  no empty frame" "hook check refuses a third of the frame being flat" hookcheck
  frames "$LIVE"; episode 'delete e.hud';              expect fail "FAIL  HUD" "hook check refuses an episode without a HUD block" hookcheck
}
final_qc() {
  qc() { node scripts/qc.mjs t; }
  # movie <picture ending in s=> <volume dB> <size>
  movie() { ffmpeg -loglevel error -y -f lavfi -i "$1$3:r=30:d=10" -f lavfi -i "sine=f=1000:d=10" -af "volume=$2dB" -c:v libx264 -preset ultrafast -pix_fmt yuv420p -c:a aac -shortest out/t/t.mp4; }
  episode ''; touch out/t/cover.png out/t/post.txt
  movie "testsrc2=s=" 7 1080x1920;                         expect pass "QC: PASS" "QC accepts a correct video" qc
                                                       expect pass "NOTE  captions are small" "QC tells about small captions without refusing an older video" qc
  episode 'e.textStyle="big"';                        expect pass "letters 56 px, strokes 8 px" "QC reports the size of big captions" qc
  sed -i.bak 's/scale: 2/scale: 1/' src/kit/textsize.js; expect fail "FAIL  caption size" "QC refuses big text that was made small" qc; mv src/kit/textsize.js.bak src/kit/textsize.js; episode ''
  rm out/t/cover.png;                                 expect fail "FAIL  cover" "QC refuses a missing cover" qc; touch out/t/cover.png
  episode 'e.target=[12,20]';                         expect fail "FAIL  duration" "QC refuses a video shorter than its target" qc
  episode 'e.target=[5,9]';                           expect fail "FAIL  duration" "QC refuses a video longer than its target" qc
  episode 'delete e.target';                          expect pass "QC: PASS" "QC accepts a short video that has no target" qc
  movie "testsrc2=s=" -10 1080x1920;                       expect fail "FAIL  loudness" "QC refuses quiet audio" qc
  movie "testsrc2=s=" 22 1080x1920;                        expect fail "FAIL  true peak" "QC refuses clipping audio" qc
  movie "testsrc2=s=" 7 720x1280;                          expect fail "FAIL  size" "QC refuses the wrong size" qc
  movie "color=black:s=" 7 1080x1920;                      expect fail "FAIL  frame 0" "QC refuses a black first frame" qc
  episode ''
  movie "testsrc2=s=" 7 1080x1080;                     expect fail "FAIL  size" "QC refuses a square video" qc
  movie "testsrc2=s=" 3 1080x1920;                     expect fail "FAIL  loudness" "QC refuses audio a little too quiet" qc
  movie "testsrc2=s=" 12.8 1080x1920;                  expect fail "FAIL  true peak" "QC refuses audio that just clips" qc
  movie "color=0x202020:s=" 7 1080x1920;               expect fail "FAIL  frame 0" "QC refuses an almost black first frame" qc
}

# each group runs in its own copy of the studio, at the same time
parts=(text_gates); if command -v ffmpeg >/dev/null; then parts+=(hook_gate final_qc); else echo "skip  hook check + QC tests (no ffmpeg)"; fi
pids=()
for p in "${parts[@]}"; do
  ( mkdir "$T/$p" && cp -R "$SKILL/template/." "$T/$p/" && cd "$T/$p" && mkdir -p src/episodes/t out/t || exit 1; "$p"; exit $fail ) >"$T/$p.log" 2>&1 & pids+=($!)
done
bad=0; node "$SKILL/tests/parts.mjs" || bad=1
for i in "${!parts[@]}"; do wait "${pids[$i]}" || bad=1; cat "$T/${parts[$i]}.log"; done
[ $bad = 0 ] && echo "ALL OK" || { echo "TESTS FAILED"; exit 1; }
