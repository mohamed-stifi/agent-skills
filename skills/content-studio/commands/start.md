# start: a new channel

1. Ask at most 5 short questions, in one message: niche, audience, platforms and language, style (or example videos they like), limits. Skip what they already said.
2. `bash SKILL/scripts/start.sh PROJECT`, then write the answers in `brief.md`. Leave the audience as "no data yet".
3. One researcher: similar pages in this niche, real view counts with their dates, the strongest page too.
4. Write the page's **promise** in one sentence: who watches, what they get each time. Topics are judged against it.
5. Style: a style skill that fits. Example videos: `video-style-extractor` on them first. None fits: say so and offer the two closest.
6. Create the studio with the style skill's own setup, inside PROJECT (for example `PROJECT/pixel-studio`), so its render script finds `../content/gate.mjs`.

An existing project: run `start.sh` too (it keeps `brief.md` and `stats.csv`), then `gate.mjs adopt SLUG "made before the gates"` for each old video.
