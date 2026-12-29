# change: a small edit

Say in one sentence what you understood, and which row it is:

| Change | Do |
|---|---|
| a word, a colour, a timing, one shot | the steps below |
| a fact or an instruction | `content-researcher` checks it, gate A again |
| who does what, or what it causes | the story changed: `commands/script.md` from step 2 |

1. Collect all the wishes first: one drawing for all of them.
2. You edit `shots.json` (and `plan.md` when the story card or a hook changes) until `shots.mjs check SLUG` passes. Then `gate.mjs approve SLUG B "their words" --small`.
3. A new `content-animator`: the changed shots, `shots.json`, `art-notes.md`. It draws only that part.
4. `shots.mjs film SLUG VIDEO`. A viewer only if the first 3 seconds or the meaning of a shot changed.
5. Tell the user which seconds changed and where the file is. The same remark for the second time: suggest `learn`.
