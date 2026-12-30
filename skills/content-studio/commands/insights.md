# insights: why, what to change, what to test

Ends with reasons, at most 5 changes and 1 to 3 hypotheses, on the dashboard. `insights SLUG` looks at one video, `insights PLATFORM` at one platform. No new video, no script.
The program counts, you explain. You write `content/insights.json`; the program refuses a reason without a real number behind it.

## Steps

1. **Numbers.** Follow `stats` 1-3. The user does not want a new reading now: use the last one and say its date.
2. **Traits.** Each video needs `title` and `traits` in `content/videos.json`. Look at its frames (0, 1 and 2.5 s) and its script; do not write from memory. Same trait names for every video, few values each: what is in frame 0, kind of question, length band, place, the request at the end. A trait you do not know stays out.
3. **Rivals.** `content/rivals.json` missing or older than 14 days: do step 1 of `rivals`, the free scan. No agent here.
4. **Facts.** `node content/insights.mjs facts [SLUG | PLATFORM]`, the last file in `content/notes/`, and the hypotheses and tests in `brief.md`.
5. **Explain**, with the two tables below. Look for the reason that would prove your first one wrong, and write it if the numbers allow it.
6. Write `content/insights.json`, then `node content/insights.mjs check` until it prints ok. Texts in the user's language.
7. `node content/insights.mjs dashboard [SLUG | PLATFORM]`, and show it.
8. In `brief.md`: update the hypotheses that held or fell; put the first new one under "Tests" as "proposed". It starts when the user says yes.
9. Tell the user: the biggest leak, the one change that matters most, the first test, and what the numbers cannot say yet.

## Is it the film or the platform?

`facts` compares the same film on every platform.

| It says | Look first at |
|---|---|
| weak everywhere | subject, first second, story |
| strong everywhere | what to repeat: name the mechanic, not the subject |
| uneven | only what differs on the weak platform, in this order: posted twice or not public; hour of posting against the evening of its viewers; cover and first line; who was shown the film (countries, traffic); length against what that platform finishes; subject that this platform limits |
| CEILING | the film alone does not explain it: account age, who is shown the film, language. Test one of these, not a new style |
| wait | nothing. Say when to read again |

## Which part of the film loses people?

| The numbers | Leak | Change |
|---|---|---|
| low at 1-3 s, low "stayed to watch" | first second | new first 3 s, keep the rest |
| good start, low "watched, % of length" | rhythm | cut a scene, or a turn at 5-8 s |
| fall just before the answer | late payoff | the answer earlier |
| watched, few saves and shares | reason to send | value sentence or the request |
| watched and sent, few views | reach, topic or luck | same shape, another subject |

## `insights.json`

`templates/insights.json` shows every field.
- **findings**: `measured` = the number itself says it. `likely` = an explanation that fits: add `check`, how we will know. `unknown` = no number yet: add `check`.
- **evidence**: `tiktok/VIDEO/at3_pct=30` or `rival/@page/ID/lift=4.2`, values as `facts` and `rivals.mjs report` print them. Any column of `stats.csv` works too.
- **changes**: `where` is `video` (the next film), `method` (how we work: propose it through `learn`) or `platform` (text, hour, settings there). `now` is what we do, `then` what we would do.
- **hypotheses**: one thing changes, everything else is named in `keep_same`. `wins_if` and `wrong_if` have a number and are written before posting. At least 3 videos.

A trait marked "hint" can start a hypothesis. It is never a reason that is "measured".
