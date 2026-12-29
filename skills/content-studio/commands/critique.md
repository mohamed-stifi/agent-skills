# critique: one hard review

**One agent, one pass.** Never critic, fix, critic again: the second and third reviews of the same plan cost as much as the first and found almost nothing.

| The user gives | Agent | It gets |
|---|---|---|
| an idea, a script, a plan | `content-critic` | the plan or text, `facts.json` if there is one, the audience part of `brief.md`, `references/judging.md` |
| a hook or a finished video | `content-viewer` | only numbered frames (`make.md`, "Frames for the viewer") |

Show the user at most **5 problems**, worst first: where, what is wrong, the smallest change. Mark each **must** or **could**. Then what must not be touched, and one recommendation.
Do not change any file. If the user says "fix it", that is `change` or `make`.

**Asked again for the same text?** Do not start an agent. Compare with the last report yourself: which musts are solved, which are not.
A new review is worth it only when the story, the hook or a fact changed.
