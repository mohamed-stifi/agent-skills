# stats: read the numbers, find one thing to fix

Ends with one table and **one** fix. No new ideas, no plan, no video.

1. `node content/stats.mjs report`. The last reading is less than 3 h old, or the user only wants to see it: skip to 4.
2. One `content-analyst`. It gets `PROJECT`, the platforms, and `references/browser.md`. It adds one row per video and platform to `content/stats.csv`. What it cannot see stays empty.
3. `node content/stats.mjs check`, then `report` again.
4. Tell the user, in this order:
   - The report's table: views, **lift** (views against the middle video of the same platform), watch, stayed.
   - **The biggest leak**, one only, with the row that shows it (table below).
   - What held or fell among the hypotheses in `brief.md`. Edit those lines. Do not add more than 2.
   - What was not read.

| What the numbers show | Leak | Fix |
|---|---|---|
| Steep fall in seconds 0-3; low "stayed to watch" | hook | new first 3 s, keep the rest |
| Slow slide in the middle | rhythm | cut a scene, or add a turn at 5-8 s |
| Fall just before the answer | late payoff | bring the answer earlier |
| Watched, but no shares or saves | reason to send | the value sentence or the request |
| All good, few views | topic or luck | same style, another topic |

- Compare inside one platform only. TikTok, Reels, Shorts and Facebook count views differently: YouTube counts every start and replay, so use "engaged views" there when it is shown.
- Different ages are not comparable: the report marks them. Do not explain a difference that age explains.
- "Which hour is best?" needs a reading in the morning and one in the evening, for some days: the report's growth table then shows it.
