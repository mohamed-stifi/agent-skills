# make: from an idea to a finished video

One video per session. At most 8 agents: researcher 1, writer 2, critic 1, animator 3 (hook, scenes, repairs), viewer 1 or 2 (use the ninth only after asking).

`node content/gate.mjs new SLUG` first, from PROJECT. Files live in `content/SLUG/`.

| Stage | Do | Gate |
|---|---|---|
| 1 | Researcher writes `facts.json`. No topic yet: that is the `topics` command | |
| 2 | Writer writes `plan.md`: scenes, 3 hooks, and the **story card** | |
| 3 | Critic, once. Save its report as `review.md`, then `gate.mjs record SLUG critic ready\|fix`. On "fix": `round SLUG plan`, a writer solves the musts, and you check each one yourself against the report: `fixed SLUG critic "must 1: what changed. must 2: ..."`. No second critic | **A + B** together: topic, facts and scenes |
| 4 | New animator: the chosen hook, 3 s (`SLUG-hook-a`). Draw the other two only if the user wants to choose with their eyes. Viewer: `viewer-hook.md`, `record SLUG viewer-hook ...` | **C** hook |
| 5 | New animator: the other scenes as still frames. Viewer: `viewer-frames.md`, `record SLUG viewer-frames ...`. On "fix": `round SLUG frames`, one repair | **D** frames |
| 6 | Final render, the style skill's own check, post text (`platforms`) | the user watches it and posts |

After each yes: `node content/gate.mjs approve SLUG A "their words"`. **No gate opens without the user's clear yes.** "ok, next" approves what you just showed.

## The story card (gate B, before anything is drawn)

Changing a sentence takes a minute; changing a drawn story means drawing it again. Send the user 5 lines that they can forward to a partner:

```
First second:   (what they see)
Wrong choice:   (what the person does)
What it costs:  (the bad result, caused by that choice and nothing else)
Right choice:   (what to do instead, in order)
Tell a friend:  (the value sentence)
```

If the wrong run does not show the wrong choice, or the bad result would have come anyway, the story is broken: fix it here.

## "Make everything now"

When the user says it after gate B: `node content/gate.mjs auto SLUG "their words"`. C and D then open by the viewer's report alone ("ready", or "fix" after its one repair).
Tell them this once, and report again only with the video or a real problem.

## Work that runs long

- Before the first render, say how long it should take, from the last video's real times. Not known: say so.
- Every render command has a time limit. If an agent is silent for twice the expected time, look at its last command before the user asks.
- One render at a time. Two videos asked: the second starts when the first is drawn.
- An animator ends with `content/SLUG/art-notes.md`, 40 lines at most: which file draws what, sizes and places that must match, traps. The next animator reads that, the plan and the code.

## Frames for the viewer

About 2 per second for a hook, 2 per scene for the rest, 360 px wide, in a new folder with neutral names (`01.png`, `02.png`...).
Pass only that folder and the time step. No plan, no title, no slug that tells the story.

At gate C ask the user to show the hook to one person who knows nothing about it. An AI viewer does not replace them.

## Stop

At a gate, after the one correction round of a stage, when a source of a needed fact does not open, or when the final check fails twice. Show the best try and ask.
After posting: add the video to `brief.md`.
