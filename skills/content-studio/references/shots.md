# Writing `shots.json`

The animator draws exactly this, so a hole here becomes a guess there. Write it so that two animators who never meet would draw the same film.

```json
{"id": "press", "from": 3, "to": 6.2,
 "new": "the pan is not hot enough: the drop just sits there",
 "frame": "close", "view": "from the stove, a hand's height above the pan",
 "camera": {"move": "push", "why": "the drop is the clue"},
 "start": "a drop of water falls towards a dark pan",
 "middle": "the drop lies flat and still",
 "end": "she looks from the drop to the clock",
 "blocks": [{"name": "drop", "at": [0.42, 0.40, 0.16, 0.10], "to": [0.42, 0.52, 0.16, 0.06]}],
 "focus": "drop",
 "events": [{"at": 3.1, "does": "the drop hits the pan", "sound": "soft tap"},
            {"at": 4.8, "does": "nothing sizzles; her eyes go to the clock", "sound": "silent: the missing sizzle is the point"}],
 "text": [{"at": 3.2, "until": 5.4, "words": "NO SIZZLE? WAIT.", "box": [0.1, 0.14, 0.75, 0.12]}],
 "in": {"pan": "dark, dry", "clock": "0:20", "her hand": "over the pan"},
 "out": {"pan": "one flat drop", "clock": "0:24", "her hand": "over the pan"},
 "next": "cut"}
```

| Field | Write |
|---|---|
| `place` (top of the file) | the map: what stands left, right, near and far of what, and where the light comes from. Every shot must agree with it, also for things only half in view |
| `new` | what the viewer knows after this shot and did not know before |
| `start`, `middle`, `end` | three pictures someone could draw: who, where, doing what. Not feelings, not "dramatic" |
| `frame` | `wide` place, `full` whole body, `medium` waist up, `close` face or thing, `insert` one detail |
| `view` | where our eyes are; it stays on the same side of the action until a shot moves it |
| `camera` | one move or `hold`. `why` = what it makes the viewer notice |
| `blocks` | the main things as [x, y, width, height], parts of the picture (0,0 is top left); `to` = where they are at the end. `focus` = the one to look at |
| `events` | who does what, at which second of the film, and its sound. The action itself, not "tension rises". `at` is the moment of contact or result; the preparation comes before it |
| `text` | final words. A small sign or meter that stays: `"label": true` |
| `voice` | optional: `[{"at", "until", "says"}]` |
| hands | give each hand of a person one job at a time, and say which hand. A third job needs a cut or another person |
| `in`, `out` | everything that must not jump: things in hands, clothes, levels, numbers on screen, light, weather. Same names in every shot; what is out of view stays listed |
| `next` | `cut` time goes on · `match` something carries the eye over · `jump` other time or place · last shot: `loop` or `end`. `match`, `jump` and `loop` explain themselves in `nextWhy` |

Order that works: the last picture and the first, then the turn, then the shots between, then seconds, then boxes. Run `node content/shots.mjs check SLUG` and repair until it passes.
A rule that does not fit this film can change in `"rules"` (for example `{"gap": 3}`) with `"rulesWhy"`. Changing a rule to silence a real problem moves the problem into the film.
The check sees time, place and holes. It cannot see a boring film: that is `judging.md`.
