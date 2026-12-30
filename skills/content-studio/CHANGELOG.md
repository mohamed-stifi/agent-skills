# Changelog — content-studio

## 4.0.0 — 2026-12-30
The user was asked to approve 3 seconds before seeing the film. They want to judge the whole film once.
- Gate C (hook) is gone. After the script is approved, the whole film is drawn as a draft; the hook is measured on it.
- Usage change: `approve SLUG C`, `record SLUG viewer-hook` and `round SLUG hook` no longer exist. Run `start.sh` again in an old project.
  A render script from before still works: `require SLUG C` now asks for the script (B).

## 3.1.0 — 2026-12-30
`stats` gave a table and one fix. The user wanted to know why, and what to try next.
- `stats` now says what happened, on a dashboard: all platforms, one video or one platform.
- New `insights`: the same film compared across platforms, signals, patterns, then reasons, changes and hypotheses. `insights.mjs check` refuses a reason whose number is not in the data, and a hypothesis that cannot fail.
- New `rivals`: public numbers of similar pages with `yt-dlp`, free and without a login; outliers and flops against each page's own middle.
- `content/videos.json` holds the traits of each video. Usage change: run `start.sh` again in an old project.

## 3.0.0 — 2026-12-29
- **A shooting script** (`shots.json`) before any drawing: start, middle and end of each shot, camera, places, events with sound, text, and the state of everything across the cut.
  `shots.mjs check` refuses holes, things that disappear, text that is too fast or covers the main thing. `animatic` plays it as boxes with real times. `film` compares the render with it.
- New commands `script`, `study`, `learn`; new agent `content-inspector`. Gate B needs a script that passes, gate D needs the inspector and the viewer.
- Prompts written again for any niche: examples from different subjects, no rule that only fits the page they came from.
- Usage change: run `start.sh` again in an old project. Videos started before go on without a shooting script.

## 2.0.0 — 2026-12-29
From measuring the session that made two videos: 38 agents. The two animators took about half of the work, because each was woken again and again
(one grew from 34k to 508k tokens). Later critic rounds found almost nothing, the viewer said "fix" every time, and the real story mistake was found
by a partner after the video was drawn.
- **Six commands**: `stats`, `topics`, `critique`, `make`, `change`, `platforms`. One job each, with a limit of agents. `SKILL.md` only chooses.
- One correction round per stage, not two. `gate.mjs fixed SLUG critic "..."`: a corrected plan needs no second critic.
- `gate.mjs auto SLUG "..."`: the user's "make everything now", written down once after the scenes are approved.
- A story card to send to a partner before anything is drawn. A new animator per job, with `art-notes.md` between them.
- `stats.mjs` and `content/stats.csv`: age, middle video, lift and growth are counted by a script.
- Methods from five public creator skills: `references/credits.md`. `references/stats.md` is now `references/browser.md`, with YouTube.
- Usage change: `round` takes only `plan`, `hook` or `frames`. Run `start.sh` again in an old project.

## 1.0.0 — 2026-12-28
From a postmortem of the first three videos of a page: one agent did every job, two complete videos were built before their idea was approved, and the gates were only text.
- Director and six roles, gates A to E, start of a new channel in an empty folder.
- `gate.mjs`: approvals with the user's words, tied to the version of the plan and the facts; needs two opened sources from different sites, a critic report and a viewer report; counts correction rounds.
- References: judging a plan, reading statistics, technical traps.
