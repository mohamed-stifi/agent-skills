# Where the methods come from

Read on 2026-12-29. Ideas rewritten in our own words, no text copied. MIT unless said otherwise.

| Method here | From |
|---|---|
| One router, one file per command, loaded only when asked | [AgriciDaniel/claude-youtube](https://github.com/AgriciDaniel/claude-youtube) |
| End with one fix, not twenty; hook leak, cliff, slide; views against the page's own median | [Jakeschincariol/youtube-agent-skill](https://github.com/Jakeschincariol/youtube-agent-skill) (`yt-audit`, `yt-retention`, `yt-viral`) |
| Outlier levels (2x, 5x), "low confidence" under 10 posts, one baseline per platform | [ScrapeCreators/social-media-research-skills](https://github.com/ScrapeCreators/social-media-research-skills) (`outlier-post-finder`) |
| Hook test before anything else, comment and search mining, series, backup idea, loops, retention shape to fix | [vyralcontent/content-skills](https://github.com/vyralcontent/content-skills) |
| Settled videos only, flops against outliers of the same format, recipe or lead, a format that tires (`rivals`) | [jutsuhq/reverse-niche-skill](https://github.com/jutsuhq/reverse-niche-skill), read 2026-12-30 |
| Each signal points to one part of the film | [vyralcontent/content-skills](https://github.com/vyralcontent/content-skills) (`viral-instagram-reels`) |
| A number that changes no action is not reported; end with few actions | [social-media-skills/skills](https://github.com/social-media-skills/skills) (`analytics-and-reporting`) |
| One variable, rule before posting, 20%, 3 to 5 pairs | [social-media-skills/skills](https://github.com/social-media-skills/skills) (`experimentation-and-ab-testing`) |

| Start, middle and end of every shot, one camera move, state carried over the cut | [LuoJiangYong/muse-video-skill](https://github.com/LuoJiangYong/muse-video-skill) |
| Black, frozen and unplanned frames found by a program | `short_qa.py` in [mromidev/claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts), written again without Python |
| Judge from outside, with evidence per frame; never certify your own film | [Tejashmakwana/motionmaxxing](https://github.com/Tejashmakwana/motionmaxxing), [Vincentwei1021/video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) (both Apache-2.0) |
| Testing prompts on unseen subjects for overfitting | [zenstory-ai/drama-skills](https://github.com/zenstory-ai/drama-skills) |
| Short instructions, freedom that fits the risk, program → fix → repeat | [Anthropic, skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices) |

Left out on purpose: paid data APIs, posting robots, and fixed percentages that no platform published.
The limits on agents and rounds come from measuring our own sessions (CHANGELOG 2.0.0).
