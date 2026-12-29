# critique: one hard judgement

One pass. A second review of the same thing costs as much as the first and finds almost nothing.

| Given | Agent | It gets |
|---|---|---|
| idea, script, plan | `content-critic` | the text or `plan.md` + `shots.json`, `facts.json` if any, the audience part of `brief.md`, `references/judging.md` |
| hook, film | `content-viewer`; with a `shots.json` also `content-inspector` | the viewer only numbered pictures (`node content/shots.mjs frames SLUG VIDEO`); the inspector `inspect/`, `shots.json`, `references/judging.md` |

Programs first, they are free: `shots.mjs check SLUG` for a script, `shots.mjs film SLUG VIDEO` for a film. Do not pay an agent to find what they print.

Show at most **5 problems**, worst first: where, what the viewer gets wrong because of it, the smallest change. **must** or **could**. Then what is strong and must stay, and one recommendation.
Change no file. Asked again about the same version: answer from the last report, start nobody.
