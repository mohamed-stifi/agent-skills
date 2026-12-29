#!/usr/bin/env bash
# Behaviour of the gates. usage: bash tests/gate.sh
set -uo pipefail
SKILL="$(cd "$(dirname "$0")/.." && pwd)"; T="$(mktemp -d "${TMPDIR:-/tmp}/gate.XXXXXX")"; trap 'rm -rf "$T"' EXIT
fail=0
gate() { node "$T/p/content/gate.mjs" "$@"; }
# expect <pass|fail> <text in the output> <behaviour> <command...>
expect() {
  local want=$1 text=$2 name=$3 out rc; shift 3
  out="$("$@" 2>&1)"; rc=$?
  local code=0; [ "$want" = fail ] && code=1
  if [ $rc = $code ] && grep -qF -- "$text" <<<"$out"; then echo "ok    $name"
  else echo "FAIL  $name (exit $rc): $out"; fail=1; fi
}
facts() { # facts <javascript that changes f>
  node -e 'const s=(u)=>({url:u,quote:"q",opened:"2026-12-28"});const f={value:"A dud firework can still burn inside.",facts:[{claim:"wait 30 min",sources:[s("https://www.a.org/1"),s("https://b.gov/2")]}]};eval(process.argv[1]);require("fs").writeFileSync(process.argv[2],JSON.stringify(f))' "$1" "$T/p/content/v/facts.json"; }
fresh() { rm -rf "$T/p"; bash "$SKILL/scripts/start.sh" "$T/p" >/dev/null; gate new v >/dev/null; facts ''; echo plan >"$T/p/content/v/plan.md"; cp "$SKILL/tests/script.json" "$T/p/content/v/shots.json"; }
report() { echo "report" >"$T/p/content/v/$1"; gate record v "$2" "${3:-ready}" >/dev/null; }
upto() { # a video approved up to gate $1
  fresh; gate approve v A yes >/dev/null; [ "$1" = A ] && return
  report review.md critic; gate approve v B yes >/dev/null; [ "$1" = B ] && return
  report viewer-hook.md viewer-hook; gate approve v C yes >/dev/null; [ "$1" = C ] && return
  report viewer-frames.md viewer-frames; report inspector.md inspector; gate approve v D yes >/dev/null; }

starting() {
rm -rf "$T/p"; expect pass "READY" "an empty folder becomes a project" bash "$SKILL/scripts/start.sh" "$T/p"
echo mine >"$T/p/brief.md"; expect pass "brief.md kept" "starting again says the brief is kept" bash "$SKILL/scripts/start.sh" "$T/p"
expect pass mine "starting again does not change the brief" cat "$T/p/brief.md"
gate new v >/dev/null; expect pass '"value"' "a new video gets the facts template" cat "$T/p/content/v/facts.json"
expect pass "## Story card" "a new video gets the plan template" cat "$T/p/content/v/plan.md"
expect pass "read_at,platform,video" "a new project gets an empty numbers file" cat "$T/p/content/stats.csv"
echo mine >"$T/p/content/stats.csv"; bash "$SKILL/scripts/start.sh" "$T/p" >/dev/null; expect pass mine "starting again does not change the numbers" cat "$T/p/content/stats.csv"
expect pass '"shots"' "a new video gets the shooting script template" cat "$T/p/content/v/shots.json"
expect fail "already exists" "a video is not started twice" gate new v
expect fail "facts are not ready" "the empty facts template is not approved" gate approve v A yes
}

rendering() {
fresh;    expect fail "gate A (topic and facts) is not approved" "nothing is approved at the start" gate require v A
          expect fail "has no gates yet" "an unknown video is refused" gate require other B
upto A;   expect fail "gate B (scenes) is not approved" "hooks are refused before the scenes are approved" gate require v B
upto B;   expect pass "ok" "hooks are allowed after the scenes are approved" gate require v B
          expect pass "ok" "the three hook drafts share the gates of their video" gate require v-hook-b B
          expect fail "gate C (hook) is not approved" "the final render is refused before the hook is approved" gate require v D
upto C;   expect fail "gate D (frames) is not approved" "the final render is refused before the frames are approved" gate require v D
upto D;   expect pass "ok" "the final render is allowed after all approvals" gate require v D
echo more >>"$T/p/content/v/plan.md"; expect fail "plan.md or shots.json changed" "a plan changed after its approval stops the render" gate require v D
          expect pass "STALE" "status shows the stale approval" gate status v
upto D; facts 'f.facts[0].claim="wait 20 min"'; expect fail "facts.json changed" "a fact changed after its approval stops the render" gate require v D
}

approving() {
fresh;    expect fail "own words" "an approval without the user's words is refused" gate approve v A
          expect fail "own words" "an approval with empty words is refused" gate approve v A " "
          expect fail "gate must be" "an unknown gate is refused" gate approve v Z yes
          expect fail "gate A" "the scenes cannot be approved before the topic" gate approve v B yes
upto A; expect fail "report from the critic" "the scenes need a critic" gate approve v B yes
report review.md critic; echo more >>"$T/p/content/v/plan.md"; expect fail "older plan.md" "a critic report about an older plan does not count" gate approve v B yes
report review.md critic fix; expect pass 'verdict was "fix"' "the user can approve against the critic, and it is said" gate approve v B yes
upto B;   expect fail "report from the viewer" "the hook needs a viewer" gate approve v C yes
upto C;   expect fail "report from the viewer" "the frames need their own viewer" gate approve v D yes
fresh;    expect fail "review.md first" "a review without its report is refused" gate record v critic ready
          expect fail "usage: record" "a review with an unknown verdict is refused" gate record v critic great
gate approve v A "oui, celui-ci" >/dev/null; expect pass 'oui, celui-ci' "status shows the user's words" gate status v
}

changing() {
upto D; report review.md critic; gate approve v B again >/dev/null; expect fail "gate C" "a new story needs the hook approved again" gate require v D
upto D; echo word >>"$T/p/content/v/plan.md"; gate approve v B "change this word" --small >/dev/null; expect pass "ok" "a small change keeps the other approvals" gate require v D
upto A;   expect fail "already approved" "a first approval cannot be called small" gate approve v B yes --small
}

facts_rules() {
fresh; facts 'f.value="Fire is dangerous."';              expect fail "tell a friend" "a value that is not a full sentence is refused" gate approve v A yes
facts 'f.value="One two three four five six"';            expect pass "approved" "a value of six words is enough" gate approve v A yes
facts 'f.facts[0].sources.pop()';                         expect fail "has 1" "one source is refused" gate approve v A yes
facts 'f.facts[0].sources[1].url="https://a.org/other"';  expect fail "has 1" "two pages of the same site count once" gate approve v A yes
facts 'delete f.facts[0].sources[1].quote';               expect fail "has 1" "a source without a quote does not count" gate approve v A yes
facts 'f.facts[0].sources[1].opened="soon"';              expect fail "has 1" "a source without the day it was opened does not count" gate approve v A yes
facts 'f.facts[0].sources[1].url="CDC"';                  expect fail "has 1" "a source name without a link does not count" gate approve v A yes
facts 'f.facts.push({claim:"second"})';                   expect fail '"second"' "every fact is checked, not only the first" gate approve v A yes
facts 'f.facts=[]';                                       expect fail "no_facts" "no facts without a reason is refused" gate approve v A yes
facts 'f.facts=[];f.no_facts="a joke"';                   expect pass "approved" "a video without facts says why" gate approve v A yes
echo '{' >"$T/p/content/v/facts.json";                    expect fail "not valid JSON" "broken facts are refused" gate approve v A yes
}

rounds() {
fresh;    expect pass "round 1 of 1" "the first correction is counted" gate round v plan
          expect fail "ask" "the second correction goes to the user" gate round v plan
          expect pass "round 1 of 1" "another stage has its own count" gate round v hook
          expect fail "usage: round" "an unknown stage is refused" gate round v everything
          expect fail "already has gates" "adopt cannot skip the gates of a started video" gate adopt v "in a hurry"
          expect fail "needs a reason" "adopt needs a reason" gate adopt old
gate adopt old "made before the gates" >/dev/null; expect pass "ok" "an adopted old video can be rendered" gate require old D
          expect pass "made before the gates" "status shows why a video was adopted" gate status old
}

correcting() { # one critic report, answered once
upto A; expect fail "no critic report" "nothing can be answered before the critic" gate fixed v critic "must 1: new line"
report review.md critic fix; echo better >>"$T/p/content/v/plan.md"
          expect fail "older plan.md" "a corrected plan is refused until the correction is written down" gate approve v B yes
          expect fail "what changed" "an answer without words is refused" gate fixed v critic " "
          expect fail "only the critic" "a viewer report cannot be answered with words" gate fixed v viewer-hook "it is better"
          expect pass "not read again" "the correction is written down, and it says that no critic read it" gate fixed v critic "must 1: new line"
          expect fail "already corrected once" "a second answer to the same report goes to the user" gate fixed v critic "must 2: other line"
          expect pass "corrected after the critic: must 1: new line" "the user can approve the corrected plan, and sees what changed" gate approve v B yes
          expect pass "ok" "drawing can start without a second critic" gate require v B
echo more >>"$T/p/content/v/plan.md"; expect fail "plan.md or shots.json changed" "a change after the approval still stops the drawing" gate require v B
}

everything_now() {
upto A;   expect fail "gate B" "everything now is refused before the scenes are approved" gate auto v "make it all"
upto B;   expect fail "own words" "everything now needs the user's words" gate auto v " "
gate auto v "make it all" >/dev/null; expect fail "gate C" "without a viewer the frames stay closed" gate require v C
          expect pass "make it all" "status shows that the user asked for everything" gate status v
report viewer-hook.md viewer-hook; expect pass "ok" "a ready hook opens its gate" gate require v C
          expect fail "gate D" "a ready hook does not open the final render" gate require v D
echo r >"$T/p/content/v/viewer-frames.md"
          expect pass "still needs: inspector" "a viewer alone does not open the final render" gate record v viewer-frames ready
echo r >"$T/p/content/v/inspector.md"
          expect pass "waits for one repair" "frames to fix ask for one repair" gate record v inspector fix
          expect fail "gate D" "frames to fix do not open the final render" gate require v D
gate round v frames >/dev/null; gate record v inspector fix >/dev/null; expect pass "ok" "after the one repair the final render opens" gate require v D
upto B; gate auto v "make it all" >/dev/null; echo r >"$T/p/content/v/viewer-frames.md"
          echo r >"$T/p/content/v/inspector.md"; gate record v inspector ready >/dev/null
          expect fail "gate C" "frames cannot open before the hook" gate record v viewer-frames ready
upto B; report viewer-hook.md viewer-hook; expect fail "gate C" "without everything now, a ready hook still waits for the user" gate require v C
upto B; gate auto v "make it all" >/dev/null; report review.md critic; gate approve v B "new story" >/dev/null; report viewer-hook.md viewer-hook
          expect fail "gate C" "a new story needs a new everything now" gate require v C
upto B; gate auto v "make it all" >/dev/null; gate approve v B "one word" --small >/dev/null; report viewer-hook.md viewer-hook
          expect pass "ok" "a small change keeps everything now" gate require v C
upto B; gate auto v "make it all" >/dev/null; gate approve v A "other topic" >/dev/null; expect pass "waiting" "another topic is waiting for its scenes" gate status v
          if gate status v | grep -q "make it all"; then echo "FAIL  another topic ends everything now"; fail=1; else echo "ok    another topic ends everything now"; fi
upto B; gate auto v "make it all" >/dev/null; report viewer-hook.md viewer-hook; gate approve v C "I like it" >/dev/null; report viewer-frames.md viewer-frames; report inspector.md inspector
          expect pass "ok" "approving the hook by hand keeps everything now for the frames" gate require v D
}

shooting_script() {
upto A; report review.md critic; echo '{}' >"$T/p/content/v/shots.json"; report review.md critic
          expect fail "shooting script is not ready" "scenes without a complete shooting script are refused" gate approve v B yes
rm "$T/p/content/v/shots.json"; report review.md critic; expect fail "shots.json is missing" "scenes without a shooting script are refused" gate approve v B yes
upto D; sed 's/plop/splash/' "$SKILL/tests/script.json" >"$T/p/content/v/shots.json"; expect fail "shots.json changed" "a shooting script changed after its approval stops the render" gate require v D
upto A; report review.md critic; sed 's/plop/splash/' "$SKILL/tests/script.json" >"$T/p/content/v/shots.json"; expect fail "older plan.md or shots.json" "a critic report about an older shooting script does not count" gate approve v B yes
upto C; report viewer-frames.md viewer-frames; expect fail "report from the inspector" "the final render needs the inspector" gate approve v D yes
upto D; echo '{}' >"$T/p/content/v/shots.json"; expect fail "shooting script is not ready" "a small change cannot break the shooting script" gate approve v B "one word" --small
upto C; report inspector.md inspector; report viewer-frames.md viewer-frames; echo more >>"$T/p/content/v/plan.md"; gate approve v B "one word" --small >/dev/null; gate auto v "all" >/dev/null
          expect pass "still needs: inspector" "a report about an older script does not count for everything now" gate record v viewer-frames ready
upto B; gate auto v "all" >/dev/null; report viewer-hook.md viewer-hook; report viewer-frames.md viewer-frames fix; echo r >"$T/p/content/v/inspector.md"
          expect pass "waits for one repair" "one fix of two reports asks for the repair" gate record v inspector ready
# a video from before the shooting script
upto A; rm "$T/p/content/v/shots.json"; node -e 'const f=process.argv[1],s=JSON.parse(require("fs").readFileSync(f));delete s.script;require("fs").writeFileSync(f,JSON.stringify(s))' "$T/p/content/v/gates.json"
report review.md critic; expect pass "approved" "an older video goes on without a shooting script" gate approve v B yes
report viewer-hook.md viewer-hook; gate approve v C yes >/dev/null; report viewer-frames.md viewer-frames; expect pass "approved" "and without an inspector" gate approve v D yes
}

missed_breaks() { # added after breaking gate.mjs on purpose
upto A; rm "$T/p/content/v/plan.md"; report review.md critic; expect fail "plan.md is missing" "scenes cannot be approved without a plan" gate approve v B yes
fresh; facts 'f.value="One two three four five"'; expect fail "tell a friend" "a value of five words is refused" gate approve v A yes
fresh; facts 'f.facts[0].sources[0].url="https://awww.b.com/1";f.facts[0].sources[1].url="https://ab.com/2"'; expect pass "approved" "only a leading www is ignored when comparing sites" gate approve v A yes
fresh; facts 'f.facts[0].sources[1].url="see https://c.org"';   expect fail "has 1" "a link inside other text does not count" gate approve v A yes
fresh; facts 'f.facts[0].sources[1].url="http://b.gov/2"';      expect pass "approved" "an http source counts" gate approve v A yes
fresh; facts 'f.facts[0].sources[1].opened="about 2026-12-28"'; expect fail "has 1" "the opened day is a date and nothing else" gate approve v A yes
fresh; facts 'f.facts[0].sources[1].quote="  "';                expect fail "has 1" "a source with an empty quote does not count" gate approve v A yes
fresh; expect pass "content/the-hook-of-it/" "-hook- in the middle of a name is part of the name" gate new the-hook-of-it
upto B; expect pass "ok" "the third hook draft shares the gates too" gate require v-hook-c B
fresh; expect fail "usage:" "a video name cannot leave the content folder" gate new ../outside
fresh; mkdir "$T/p/content/w"; echo mine >"$T/p/content/w/plan.md"; gate new w >/dev/null; expect pass mine "a plan written before new is kept" cat "$T/p/content/w/plan.md"
fresh; echo old >"$T/p/content/gate.mjs"; bash "$SKILL/scripts/start.sh" "$T/p" >/dev/null; expect pass "" "starting again updates the gate script" cmp "$SKILL/scripts/gate.mjs" "$T/p/content/gate.mjs"
}

# each group works in its own folder, at the same time
all="starting rendering approving changing facts_rules rounds correcting everything_now shooting_script missed_breaks"; ROOT="$T"; pids=()
for g in $all; do ( trap - EXIT; T="$ROOT/$g"; mkdir "$T"; "$g"; exit $fail ) >"$ROOT/$g.log" 2>&1 & pids+=($!); done
bad=0; i=0
for g in $all; do wait "${pids[$i]}" || bad=1; i=$((i+1)); echo "# $g"; cat "$ROOT/$g.log"; done
[ $bad = 0 ] && echo "ALL OK" || { echo "TESTS FAILED"; exit 1; }
