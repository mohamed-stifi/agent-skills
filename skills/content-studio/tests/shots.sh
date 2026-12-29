#!/usr/bin/env bash
# Behaviour of the shooting script. usage: bash tests/shots.sh   (the film part needs ffmpeg)
set -uo pipefail
SKILL="$(cd "$(dirname "$0")/.." && pwd)"; T="$(mktemp -d "${TMPDIR:-/tmp}/shots.XXXXXX")"; trap 'rm -rf "$T"' EXIT
mkdir -p "$T/v"; cp "$SKILL/scripts/shots.mjs" "$T/"; fail=0
shots() { TMPDIR="$T" node "$T/shots.mjs" "$@"; }
# script '<js>': the good example, then one edit (a = first shot, b = second)
script() { node -e 'const fs=require("fs"),s=JSON.parse(fs.readFileSync(process.argv[1]));const [a,b]=s.shots;eval(process.argv[2]);fs.writeFileSync(process.argv[3],JSON.stringify(s))' "$SKILL/tests/script.json" "$1" "$T/v/shots.json"; }
expect() { local want=$1 text=$2 name=$3 out rc got=pass; shift 3; out="$("$@" 2>&1)"; rc=$?; [ $rc = 0 ] || got=fail
  if [ $got = "$want" ] && grep -qF -- "$text" <<<"$out"; then echo "ok    $name"; else echo "FAIL  $name (exit $rc)"; sed 's/^/        /' <<<"$out"; fail=1; fi; }
refuse() { script "$1"; expect fail "$2" "$3" shots check v; }
accept() { script "$1"; expect pass "SCRIPT OK" "$2" shots check v; }

echo "# time"
accept '' "a complete script is accepted"
refuse 'b.from=3.5' "but crack ends at 3" "a hole between two shots is refused"
refuse 'b.from=2.5' "but crack ends at 3" "two shots at the same time are refused"
refuse 's.length=5.5' '"length" is 5.5' "a total length that is too short is refused"
accept 'a.events[1].at=2.2;b.events[1].at=5' "a wait of exactly two seconds is accepted"
accept 'a.events.push({at:1.6,does:"she looks up",sound:"silent: only a look"})' "two events may happen together"
refuse 'a.events[0].does=" "' "who does what" "an event says who does what"
refuse 'a.from=1' "the film starts at 0" "a film that starts late is refused"
refuse 's.length=8' '"length" is 8' "a wrong total length is refused"
refuse 'b.to=2' "must be seconds" "a shot that ends before it starts is refused"
refuse 's.shots=[]' "is empty" "a script without shots is refused"
refuse 'a.events[0].at=0.9' "nothing happens before 0.9" "a slow first second is refused"
accept 'a.events[0].at=0.5' "a first event at half a second is accepted"
refuse 'a.events.pop()' "nothing happens from 0.2 to 3.2" "a long wait is refused, also across a cut"
refuse 'b.events[1].at=3.8' "nothing happens from 3.8 to 6" "a long wait at the end is refused"
refuse 'b.events[1].at=7' "outside the shot" "an event outside its shot is refused"
refuse 'a.events.reverse()' "after a later one" "events are written in order"
refuse 'a.events=[]' 'has no "events"' "a shot where nothing happens is refused"

echo "# picture"
refuse 's.place=" "' '"place" is empty' "a film without a map of its place is refused"
refuse 'a.middle=""' '"middle" is empty' "start, middle and end are all needed"
refuse 'a.end=a.start' "nothing happens in this shot" "a shot that ends as it started is refused"
refuse 'a.new=" "' '"new" is empty' "every shot gives the viewer something new"
refuse 'a.frame="nice"' '"frame" must be' "an unknown framing is refused"
refuse 'a.view=""' "from where do we look" "the point of view is needed"
refuse 'a.camera.why=""' "without a reason" "a camera move needs a reason"
refuse 'a.camera.move="push and pan"' "one move in a shot" "two camera moves in one shot are refused"
refuse 'a.focus="bowl"' "must name the one block" "the focus is a thing that is placed in the picture"
refuse 'a.blocks[0].at=[0.9,0.5,0.4,0.2]' "mostly outside the picture at the start" "a main object outside the picture is refused"
refuse 'a.blocks[0].to=[1,0.5,0.3,0.2]' "mostly outside the picture at the end" "a main object that leaves is refused"
accept 'a.blocks[0].to=[1,0.5,0.3,0.2];a.focusWhy="it rolls away"' "it may leave when the script says why"
refuse 'a.blocks[0].at=[0.3,0.5]' "needs" "a block without a size is refused"
refuse 'a.id="glass"' "used twice" "two shots cannot share a name"
script 'a.frame="medium";s.rules={sameFrame:2};s.rulesWhy="test"'; expect pass "2 shots in a row" "the same framing again and again is pointed out" shots check v

script 's.shots.splice(1,0,{...b,id:"mid",from:3,to:6,frame:"wide",next:"jump",nextWhy:"x"});s.shots[2]={...a,id:"z",from:6,to:9,next:"end",events:a.events.map(e=>({...e,at:e.at+6})),text:[]};s.length=9;s.rules={sameFrame:2,gap:3};s.rulesWhy="test";a.next="jump";a.nextWhy="x"'
if shots check v | grep -q "in a row"; then echo "FAIL  the same framing later in the film is not a row"; fail=1; else echo "ok    the same framing later in the film is not a row"; fi
echo "# text, voice, sound"
refuse 'a.text[0].until=0.9' "reading it takes 1.0 s" "a text that is gone too fast is refused"
refuse 'b.text[0].until=4.6' "reading it takes 1.5 s" "a longer text needs longer"
accept 'a.text[0].words="FLAT      \n      YOLK?";a.text[0].until=1.05' "spaces between words are not read"
refuse 'b.text[0].until=4.68' "reading it takes 1.5 s" "a little too fast is still too fast"
accept 'a.text=[{at:1.2,until:2.4,words:"OLD",box:[0.1,0.15,0.7,0.15]},{at:0.1,until:1.2,words:"FLAT",box:[0.1,0.15,0.7,0.15]}]' "texts may follow each other at once, in any order in the file"
refuse 'a.text=[{at:1,until:2.4,words:"OLD",box:[0.1,0.15,0.7,0.15]},{at:0,until:1.5,words:"FLAT",box:[0.1,0.15,0.7,0.15]}]' "one at a time" "texts that overlap are found in any order in the file"
refuse 'a.text[0].box=[0.01,0.15,0.7,0.1]' "platform" "text at the left edge is refused"
accept 'a.text[0].box=[0.1,0.02,0.7,0.1];s.rules={safe:{top:0}};s.rulesWhy="a player without buttons"' "a changed safe area counts"
accept 'b.text[0].until=4.74' "just enough reading time is accepted"
refuse 'a.text.push({at:2,until:3,words:"OLD EGG",box:[0.1,0.32,0.7,0.1]})' "one at a time" "two texts at the same time are refused"
accept 'a.text.push({at:2,until:3,words:"OLD EGG",label:true,box:[0.1,0.32,0.7,0.1]})' "a small label may stand next to a text"
refuse 'a.text[0].box=[0.1,0.02,0.7,0.1]' "platform" "text at the top edge is refused"
script 'a.text[0].box=[0.1,0.02,0.7,0.1];a.text[0].label=true'; expect pass "LOOK" "a small label at the edge is only pointed out" shots check v
refuse 'a.text[0].box=[0.1,0.7,0.7,0.15]' "platform" "text under the caption area is refused"
refuse 'a.text[0].box=[0.3,0.15,0.65,0.1]' "platform" "text under the right buttons is refused"
refuse 'a.text[0].box=[0.1,0.5,0.7,0.15]' 'covers 75% of "egg"' "text over the main object is refused"
refuse 'a.text[0].box=[0.1,0.4,0.7,0.13]' 'covers 15% of "egg"' "a small cover is refused too"
refuse 'b.blocks[0].at=[0.4,0.5,0.2,0.15];b.blocks[0].to=[0.4,0.1,0.2,0.15]' 'of "egg"' "text over the place where the object ends is refused"
refuse 'b.blocks[0].at=[0.4,0.45,0.2,0.1];b.blocks[0].to=[0.4,-0.04,0.2,0.1];b.focusWhy="x";b.text[0].at=3;b.text[0].until=6' 'of "egg"' "text that the object only passes is refused"
refuse 'b.blocks[0].at=[0.4,0.15,0.2,0.15]' 'of "egg"' "text over the place where the object starts is refused"
refuse 'delete a.text[0].box' 'needs "box"' "text without a place is refused"
refuse 'a.text[0].until=4' "inside the shot" "text does not run over a cut"
refuse 'a.voice=[{at:0,until:1,says:"this egg is old so throw it"}]' "7.0 words a second" "a voice that is too fast is refused"
refuse 'a.voice=[{at:0,until:1.75,says:"this egg is old so throw it"}]' "4.0 words a second" "a voice a little too fast is refused"
accept 'a.voice=[{at:0,until:2,says:"this egg is old so throw it"}]' "a voice at normal speed is accepted"
refuse 'a.events[0].sound=""' 'has no "sound"' "an event without a sound is refused"

echo "# across the cut"
refuse 'delete b.in.bowl' '"bowl" (egg inside) disappears' "a thing cannot disappear at a cut"
refuse 'b.in.spoon="on the table"' '"spoon" (on the table) appears in glass from nowhere' "a thing cannot appear at a cut"
refuse 'b.in.egg="whole"' '"egg" is "open, flat" at the end, but "whole" when glass starts' "a thing cannot change at a cut"
refuse 'b.in.egg="whole";a.next="jump"' "nextWhy" "a jump needs a sign for the viewer"
accept 'b.in={egg:"whole"};a.next="jump";a.nextWhy="a new egg in the hand"' "after an explained jump things may differ"
refuse 'a.next="match"' "nextWhy" "a match cut says what carries the eye"
refuse 'a.next="match";a.nextWhy="the hand";b.in.egg="whole"' "but \"whole\"" "a match cut keeps the state too"
accept 'a.out.count=1;b.in.count="1"' "1 and \"1\" are the same state"
refuse 'a.out=["egg"]' '"out" is empty' "the state is a list of names with their state"
refuse 'a.next="end"' "only for the last shot" "the film ends once"
refuse 'a.out={}' '"out" is empty' "the state at the end is needed"
refuse 'b.next="cut"' "the last shot ends with" "the last shot says how it ends"
refuse 'a.next="loop";a.nextWhy="x"' "only for the last shot" "only the last shot can loop"
refuse 'b.nextWhy=""' "nextWhy" "a loop says what carries the eye back"
refuse 's.rules={gap:9};s.rulesWhy=" "' "rulesWhy" "an empty reason is no reason"
refuse 's.rules={gap:9}' "rulesWhy" "a changed rule needs its reason"
script 'a.events.pop();s.rules={gap:3.5};s.rulesWhy="a slow, calm film"'; expect pass "SCRIPT OK" "a changed rule with a reason counts" shots check v
echo '{' >"$T/v/shots.json"; expect fail "not valid JSON" "a broken file is explained" shots check v

echo "# animatic"
script 'a.start="</script><b>x"'; expect pass "ANIMATIC" "the animatic is written" shots animatic v
expect pass 1 "words of the script cannot break the page" grep -c '</script>' "$T/v/animatic.html"
script 'a.new=""'; rm "$T/v/animatic.html"; expect fail "fix shots.json" "a script with problems gets no animatic" shots animatic v

if command -v ffmpeg >/dev/null; then echo "# film"
  clip() { ffmpeg -v error -y -f lavfi -i "$1" -f lavfi -i "$2" -t "${3:-6}" -pix_fmt yuv420p "$T/$4.mp4"; }
  move="testsrc2=s=180x320:r=30"; tone="sine=440"
  clip "$move" "$tone" 6 good & clip "$move" "$tone" 5 short & clip "$move,drawbox=t=fill:c=black:enable='between(t,2,2.5)'" "$tone" 6 black &
  clip "$move,loop=60:1:60,setpts=N/30/TB" "$tone" 6 frozen & clip "$move,drawbox=t=fill:c=white:enable='between(n,75,75)'" "$tone" 6 flash &
  clip "$move" "$tone" 5.87 hair & clip "$move" "$tone" 6.5 long & clip "$move" "$tone" 5.7 bit &
  clip "testsrc2=s=180x320:r=30,drawbox=t=fill:c=white:enable='between(n,90,90)'" "$tone" 6 atcut & clip "$move,drawbox=t=fill:c=white:enable='between(n,48,48)'" "$tone" 6 atevent &
  clip "$move" "sine=440,volume=0:enable='between(t,2,4)'" 6 quiet & ffmpeg -v error -y -f lavfi -i "$move" -t 6 -pix_fmt yuv420p "$T/mute.mp4" & wait
  script ''
  expect pass "FILM OK" "a film like its script passes" shots film v "$T/good.mp4"
  expect pass "01-crack-1-start.png" "it leaves a picture for each part of each shot" ls "$T/v/inspect"
  expect pass 6 "three pictures for each shot" bash -c "ls '$T/v/inspect' | wc -l"
  expect fail "the film is 5.0" "a film that is too short is refused" shots film v "$T/short.mp4"
  expect fail "the film is 6.5" "a film that is too long is refused" shots film v "$T/long.mp4"
  expect pass "FILM OK" "a film a few frames short still gives its last picture" shots film v "$T/hair.mp4"
  expect pass "3-end" "and that picture exists" ls "$T/v/inspect/02-glass-3-end.png"
  expect fail "the film is 5.7" "a few missing frames are found" shots film v "$T/bit.mp4"
  quietly() { if shots film v "$T/$1.mp4" | grep -q sudden; then echo "FAIL  $2"; fail=1; else echo "ok    $2"; fi; }
  quietly atcut "a sudden change at a cut is expected"; quietly atevent "a sudden change at an event is expected"
  touch "$T/v/inspect/old.png"; shots film v "$T/good.mp4" >/dev/null; expect fail "No such file" "pictures of an older film are removed" ls "$T/v/inspect/old.png"
  expect fail "differ" "start and middle are different pictures" cmp "$T/v/inspect/01-crack-1-start.png" "$T/v/inspect/01-crack-2-middle.png"
  expect fail "black picture at 2.0-2.5 s" "a black hole is found" shots film v "$T/black.mp4"
  expect fail "nothing moves at 2.0-4.0 s" "a frozen picture is found" shots film v "$T/frozen.mp4"
  script 's.rules={still:2.5};s.rulesWhy="a calm film"'; expect pass "FILM OK" "a longer stillness is accepted when the script says so" shots film v "$T/frozen.mp4"; script ''
  expect pass "sudden change at 2.50 s" "a flash that nobody planned is pointed out" shots film v "$T/flash.mp4"
  expect pass "no sound for 2.0 s" "a hole in the sound is pointed out" shots film v "$T/quiet.mp4"
  expect fail "has no sound" "a film without sound is refused" shots film v "$T/mute.mp4"
  script 's.noSound="the platform adds music"'; expect pass "FILM OK" "a silent film is accepted with its reason" shots film v "$T/mute.mp4"
  expect fail "does not exist" "a missing film is explained" shots film v "$T/none.mp4"
  expect pass "6 pictures, 0.5 s" "a viewer gets numbered pictures of the first seconds" shots frames v "$T/good.mp4" 0.5 3
  expect pass "4 pictures, 1.5 s" "the time between the pictures can change" shots frames v "$T/good.mp4" 1.5
  expect fail "are seconds" "a time of zero is refused" shots frames v "$T/good.mp4" 0
fi
[ $fail = 0 ] && echo "ALL OK" || { echo "TESTS FAILED"; exit 1; }
