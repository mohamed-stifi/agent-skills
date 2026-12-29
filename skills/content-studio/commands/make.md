# make: the finished video

One video per session.

```
script  →  hook  →  whole film as a draft  →  inspection  →  final
 A + B      C                                    D            the user posts
```

| Stage | Do | Done when |
|---|---|---|
| 1 | `commands/script.md`. Already approved: go on | gates A and B |
| 2 | New `content-animator`: the shared art and the first shot(s) of the hook, 3 s, as `SLUG-hook-a`. Then `content-viewer` on `shots.mjs frames SLUG hook.mp4 0.5 3`. Report → `viewer-hook.md`, `record SLUG viewer-hook ...` | gate C |
| 3 | New `content-animator`: every shot from `shots.json`, as a **draft with sound** (`pixel-sim-short`: `render.sh SLUG --draft`) | `node content/shots.mjs film SLUG draft.mp4` prints `FILM OK` |
| 4 | At the same time: `content-inspector` (the `inspect/` pictures against `shots.json`) and `content-viewer` (`shots.mjs frames SLUG draft.mp4 1.5`). Reports → `inspector.md`, `viewer-frames.md`, `record` both. On "fix": `round SLUG frames`, one new animator with **both** reports at once, then `film` again; you check each must on the new pictures | gate D |
| 5 | Final render, the style skill's own check, `film` on the final file, then `platforms` | the user has the files |

Give the viewer only the folder of pictures and the time between them.

**Other hooks.** All three stay in `plan.md`. Draw a second one only when the user wants to compare with their own eyes.
**"Make everything now."** After gate B: `gate.mjs auto SLUG "their words"`. The reports then open C and D. Say it once, and come back with the film or a real problem.
**Before gate C is asked:** suggest showing the hook to one person who knows nothing. No agent replaces them.

## While it runs

- Say how long it should take, from this studio's last real times. Unknown: say unknown.
- One render at a time. An agent silent for twice the expected time: look at its last command.
- After a "yes" to change something, `commands/change.md` decides if it is small.

## Stop and ask

At a gate; after the one correction round; when a needed source does not open; when a check fails twice. Show the best version and what is wrong with it.
After posting, add the video to `brief.md`.
