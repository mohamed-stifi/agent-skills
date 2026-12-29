# Script guide (episode.json)

The style comes from measuring 17 viral reference videos (`style.md`). There is no voice: the captions are the script.

## The story shape (14–18 beats, 60–72 s)

| # | kind | job | example |
|---|---|---|---|
| 1 | `hook` | situation + "WHY <action>?" | `HER FACE DROOPS.\n{y}WHY CHECK THE CLOCK?{/}` |
| 2–5 | `caption` | what happened + what goes on **inside** (lens) + one key number | `A {r}CLOT{/} BLOCKS A BLOOD VESSEL IN HER {p}BRAIN{/}.` |
| 6 | `caption` | the **wrong reflex** people do | `SHE SAYS: "I'M JUST TIRED." THEY {r}GO TO BED{/}.` |
| 7 | `fail` | it fails visibly; meter crashes; often a `badge` time skip | `7 AM. THE {r}WINDOW CLOSED{/} WHILE SHE SLEPT.` |
| 8 | `rewind` | back to the choice (`"to": "<beat id>"`) | — |
| 9–12 | `caption` | the right way, one step per beat, meter recovers | `{g}LOOK AT THE CLOCK.{/} IT STARTED AT {y}9:40{/}.` |
| 13 | `compare` | ✗ wrong ending vs ✓ right ending | `"bad": "SLEPT ON IT", "good": "NOTED 9:40"` |
| 14 | `rule` | ≤ 6-word punchline, antithesis | `TIME LOST IS\n{y}BRAIN LOST.{/}` |
| 15 | `summary` | check → do → when to call | `FACE, ARM OR SPEECH OFF?\n{y}NOTE THE TIME.{/} {r}CALL 911.{/}` |
| 16 | `poll` | loops to the hook, invites a comment | `"text": "BE HONEST. AT 9:40 YOU'D...", "options": ["WAIT","CALL"]` |

Variant for "how it works" topics (8bit style, 30–40 s): hook → 4–6 captions with `badge` time skips (`▶▶ DAY 1-5`)
→ rule → poll; set `"music": "chip"` and skip fail/rewind/compare.

## Keep the viewer after the hook (use with `"textStyle": "big"`)

The table above is the reference style. For a small page, plan the scenes against these questions instead:

1. **Open question.** At second 2 the answer is not visible yet: not in the picture, not in the text, not in the HUD (use `"hudText": "??"`).
2. **Promise before second 6.** The viewer knows what they will find out.
3. **Show more than the character knows.** An x-ray of the danger while the person walks towards it holds better than a caption about it.
4. **One idea, with its why.** Every beat adds something new. If a beat only repeats an order, cut it.
5. **Best moment after the middle.** Hint at it early, show it late.
6. **One request at the end** (`post.ask`), the same in the video and in the post. Then no poll. The last shot returns to the first.

The length comes from the idea; set `"target"` after the scene list. Judge with real numbers after 24 h: left in the first 3 s = change the hook;
left in the middle = shorten or strengthen; finished without reacting = change the ending or the topic. One video is a hypothesis, not a rule.

## Beat fields

```jsonc
{
  "id": "clot",                  // unique, simple
  "kind": "caption",             // hook | caption | fail | rewind | compare | rule | summary | poll (default caption)
  "text": "A {r}CLOT{/} BLOCKS ...",   // markup tones: r g y p c o w d ; \n forces a line break
  "meter": 2,                    // HUD left value; animates from the previous beat's value
  "meterTone": "r",              // optional: force the color (else auto from hud.meter.good/max)
  "side": {"bar": 0.99, "clock": [270, 268], "clockFormat": "hm", "status": "LEFT", "tone": "g"},
  "shade": 0,                    // optional, fail beat: dither darkening 0..1 (default 1); lower it when it hides the action
  "silent": true,                // optional, caption beat without text: the picture speaks (needs "sec")
  "hudText": "??",               // optional, big text: shown instead of the number ("??", "MIN 5")
  "flat": true,                  // optional: ECG goes flat (cardiac arrest)
  "badge": "▶▶ 9 HOURS LATER",   // optional: top-left shot timer / time skip ("▶ ZOOM: FINGER", "▶▶ 30 MIN")
  "labels": [{"text": "ICE", "x": 90, "y": 186, "tx": 60, "ty": 128, "tone": "c", "at": 0.6}],  // shot labels: point (x,y), text at (tx,ty), appear at `at` s
  "say": "Minus fifteen degrees.",  // optional voice line (only with "voice": {"enabled": true}); default = the caption
  "sfx": ["thud", {"id": "heart", "loop": true, "vol": 0.5}, {"id": "crack", "at": 0.8}],
  "sec": 3.5                     // optional: override the automatic duration
}
```
- `side.clock` = [from, to] in seconds (`"ms"` → M:SS) or minutes (`"hm"` → H:MM), counted down across the beat.
  Use `"text"` instead for a fixed value like `"6:49"`.
- Durations are automatic: typing time (32 chars/s) + reading time. The kit adds a blip+typing sound to every caption,
  a sting on the hook, fail/rewind/whoosh/impact/success/click sounds on the special kinds.
- SFX ids: blip type sting thud crack heart heartfast beep flatline whoosh rewind fail success impact pop click ring siren tick splash gasp fire zap.

## Top-level fields

```jsonc
{
  "id": "<slug>", "handle": "@yourpage", "music": "tense",      // tense | chip | none
  "autoSfx": false,           // optional: no automatic sting and blips; use it when a shooting script (shots.json) names every sound
  "voice": {"enabled": false, "name": "am_michael", "speed": 1.1},  // optional local Kokoro voice (am_michael, af_heart, bm_george...)
  "hookStyle": "big",         // big = phone-size hook text + HUD from frame 0 | card = the old small box
  "textStyle": "big",         // captions x2, outlined, whole at once; HUD = one number + one word | small = reference style
  "value": "A firework can look dead and still be burning inside.",  // value gate, required with big text
  "cover": 2.4,               // optional: second used for cover.png, best just before the disaster
  "target": [60, 72],         // optional: allowed total seconds for check.mjs and qc.mjs
  "hud": {"meter": {"label": "BRAIN BLOOD", "unit": "%", "good": "high", "max": 100},
          "side": {"label": "TIME TO ACT"}, "tags": ["ILLUSTRATION", "TIME SPED UP"]},
  "beats": [...],
  "post": {"title": "...", "caption": "...", "hashtags": ["#firstaid", "#pixelart", ...], "sources": ["...", "..."]}  // + any field your templates/post.txt uses
  // with big text also "ask": the one request, e.g. "Send this to whoever lights the fireworks."
}
```
**Big text**: captions, rule and summary ≤ 2 lines of ≤ 18 characters. Letters are 56 px with 8 px strokes in the MP4 (small text: 28 and 4).
The HUD shows `hudText` (or the meter value) and `side.status` (or the meter label); `side.bar`, `clock` and `text` are not drawn.
**Big hook**: ≤ 6 words, ≤ 3 lines of ≤ 11 characters; the hook beat needs `meter` (and `side`, or half the HUD is empty).
The small card text is 1.5 % of the screen height, too small to read on a phone; big text is 7.3 %.
Meter ideas: BRAIN BLOOD %, HIS OXYGEN %, BLOOD LOST mL, BODY TEMP °C (write "C"), BRAIN CELLS LOST M, AIRWAY OPEN %,
MIN SINCE STING. `good: "low"` when less is better.

**Meter honesty**: the meter is an illustration, and the `ILLUSTRATION` tag says so. Its *direction* must be true
(oxygen falls when the airway closes), but its exact values are story values. Never put a meter value into a caption as a fact.
When no honest scale exists, use a scenario clock (MIN SINCE STING) as the meter and words on the side panel:
`"side": {"bar": 0.4, "text": "LOW", "status": "DANGER", "tone": "r"}` — `text` (left, white), `status` (right, toned), `bar` optional.

## Shot list = labels + timers (the "script writes the shots" step)
Every mechanism beat is a shot: give it a `badge` timer ("▶ ZOOM: FINGER", "▶▶ 30 MIN") and 1–2 `labels` pointing at the
part the caption names. Labels live in y 120–400, ≤ 3 words. The Scene draws the world; the JSON names what we look at.

## Rules (check.mjs enforces the starred ones)

1. ★ First beat `hook`. Small text: it ends with "?" and the last beat is `poll`. Big text: the question may be open without a "?", and there is no poll.
2. ★ Captions ≤ 2 lines (38 chars/line; hook 34, or the big hook limits above; rule 17 chars at 2× size); summary ≤ 3 lines. A manual `\n` starts a
   new line, so a long first sentence + `\n` can make 3 lines — drop the `\n` and let it wrap.
3. Captions 4–12 words, one idea, present tense, ALL CAPS is automatic.
4. ★ Color tags balanced; 1–3 colored keywords per caption. Fixed meaning: r danger/wrong · g right action · y number/key fact · p organ · c oxygen/cold · o heat.
5. ★ Only characters in the pixel font: A–Z 0–9 . , ! ? ' " : ; % - + = / ( ) @ # & < > * $ _ ▶ ▷ ◀ ✓ ✗ ♥. No accents or emoji in captions (they can go in post.caption).
6. The meter moves on every caption beat; the wrong path pushes it to the bad end; the right path recovers it.
7. Include `fail` → `rewind` → right steps → `compare` → `rule` (check warns if missing).
8. Numbers in digits, with units, and true. Every number traceable to `post.sources` (★ ≥ 2 sources).
9. Add the "ILLUSTRATION" tag; add "TIME SPED UP" when the clock runs faster than real time.
10. ★ Total ≤ 75 s (or `target`); aim for 60–72 s (over 60 s helps watch time and creator-program eligibility).
11. Say when to call emergency services; never a dose, never "you don't need a doctor".
12. Write your own captions; never copy a reference video's lines.
13. ★ HUD side `text` + `status` ≤ 13 characters together (else they overlap): "FROST"+"RISING", not "FROSTBITE"+"RISING".
