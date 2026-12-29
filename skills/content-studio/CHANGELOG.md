# Changelog — content-studio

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
