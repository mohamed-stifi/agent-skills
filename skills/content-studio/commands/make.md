# make: the finished video

One video per session.

```
script  →  whole film as a draft  →  inspection  →  the user watches  →  final
 A + B                                                   D            the user posts
```

Never stop to show only the hook. The first thing the user watches is the whole film, at the length of the script.

| Stage | Do | Done when |
|---|---|---|
| 1 | `commands/script.md`. Already approved: go on | gates A and B |
| 2 | New `content-animator`: the shared art, then every shot from `shots.json`, as a **draft with sound** (`pixel-sim-short`: `render.sh SLUG --draft`). The first 3 s decide who stays: they are measured on the draft (`hook.sh SLUG --cached`) and repaired there | `node content/shots.mjs film SLUG draft.mp4` prints `FILM OK` and the hook check passes |
| 3 | At the same time: `content-inspector` (the `inspect/` pictures against `shots.json`) and `content-viewer` (`shots.mjs frames SLUG draft.mp4 1.5`). Reports → `inspector.md`, `viewer-frames.md`, `record` both. On "fix": `round SLUG frames`, one new animator with **both** reports at once, then `film` again; you check each must on the new pictures. Then the user watches the film | gate D |
| 4 | Final render, the style skill's own check, `film` on the final file, then `platforms` | the user has the files |

Give the viewer only the folder of pictures and the time between them.

**Other hooks.** All three stay in `plan.md`. Draw another one (3 s, `SLUG-hook-b`) only when the user asks to compare.
**"Make everything now."** After gate B: `gate.mjs auto SLUG "their words"`. The reports then open D. Say it once, and come back with the final film or a real problem.

## While it runs

- Say how long it should take, from this studio's last real times. Unknown: say unknown.
- One render at a time. An agent silent for twice the expected time: look at its last command.
- After a "yes" to change something, `commands/change.md` decides if it is small.

## Stop and ask

At a gate; after the one correction round; when a needed source does not open; when a check fails twice. Show the best version and what is wrong with it.
After posting, add the video to `brief.md`.
