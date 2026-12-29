# script: the whole film on paper

Ends with a script that passes the program, an animatic the user can play, and one independent critique. Nothing is drawn.

`node content/gate.mjs new SLUG` (from PROJECT) if the video is new. Everything goes in `content/SLUG/`.

1. **Facts.** `content-researcher` → `facts.json`. Skip it when the file is already complete.
2. **Plan and shots.** `content-writer` → `plan.md` (story card, 3 hooks, preferred one) and `shots.json` for the preferred hook. Done = `node content/shots.mjs check SLUG` prints `SCRIPT OK`.
3. **Animatic.** `node content/shots.mjs animatic SLUG`. Play it in your head against the clock: is the hook clear at second 1, does anything drag, does the end give what the start promised?
4. **Critique, once.** `content-critic` with `plan.md`, `shots.json`, `facts.json`, the audience part of `brief.md`, `references/judging.md`. Save the report as `review.md`; `gate.mjs record SLUG critic ready|fix`.
5. On "fix": `gate.mjs round SLUG plan`, one new writer gets the report, you check each must against the new files, then `gate.mjs fixed SLUG critic "must 1: what changed. must 2: ..."`. No second critic.
6. **Show the user** the story card, the animatic file, all the on-screen text, what the critic said (the bad part too) and your recommendation. The story card is written to be forwarded to a partner: a changed sentence costs a minute, a changed drawing an hour.

Their yes opens A and B: `gate.mjs approve SLUG A "their words"`, then `B`.
