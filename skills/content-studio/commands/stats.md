# stats: what happened

Ends with a dashboard and what stands out. The reasons and what to change are `insights`. If the user asks why, what to improve or for ideas to test, run `insights` instead: it starts with these steps.
`stats SLUG` or `stats PLATFORM` shows only that one.

1. `node content/stats.mjs report`. The last reading is less than 3 h old, or the user only wants to see it: skip to 4.
2. One `content-analyst`. It gets `PROJECT`, the platforms, and `references/browser.md`. It adds one row per video and platform to `content/stats.csv`; what it cannot see stays empty.
   What has no column (countries, where views came from, the second of each sharp fall, comments of other people without their names) goes in `content/notes/YYYY-MM-DD.md`.
3. `node content/stats.mjs check`.
4. `node content/insights.mjs dashboard [SLUG | PLATFORM]` and show `content/dashboard.html` to the user. It stops because of an old `insights.json`: correct that file as `insights` says.
5. Say in at most 5 lines: the strongest and the weakest video, the platform that behaves differently, what is still too young to judge, what was not read.

- Compare inside one platform only. TikTok, Reels, Shorts and Facebook count views differently: YouTube counts every start and replay.
- "Which hour is best?" needs a reading in the morning and one in the evening, for some days: the growth table of `report` then shows it.
