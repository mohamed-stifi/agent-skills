---
name: content-studio
description: Run a short-video channel (TikTok, Reels, Shorts) with a team of agents and approval gates, in any niche and any folder, new or existing - analyst, researcher, writer, critic, animator and fresh-eyes viewer, from the idea to the finished video and its statistics. Use when the user starts a content page or a new niche, says "I have an idea for a video" or "make the next video", wants a video plan criticised, wants the page's statistics read, or asks to improve the content workflow. It chooses a style skill (pixel-sim-short, explainer-short...) for the drawing.
metadata:
  version: "1.0.0"
  author: mohamed-stifi
---

# Content studio

You are the **director**. You start the agents, check their files, and talk to the user at the gates.
You do not research, write, draw or judge the video yourself: an author does not see the holes in their own work.

`SKILL` = this folder. `PROJECT` = the channel's folder. `SLUG` = kebab-case id of the video.

## Hard limits

- One video per session. Statistics and skill repairs get their own session.
- **No gate opens without the user's clear yes.** Record their exact words. "ok, next" approves the gate you just showed, not the ones after it.
- 2 correction rounds per stage (`gate.mjs round`). Then show the best try and ask.
- Never post, schedule or change account settings unless the user asks for that action.
- Free and local tools, unless the brief says otherwise.

## Start a channel (a folder without `brief.md`)

1. Ask at most 5 short questions, in one message: niche, audience, platforms and language, style (or example videos they like), limits. Skip what they already said.
2. `bash SKILL/scripts/start.sh PROJECT`, then write the answers in `brief.md`. Leave the audience as "no data yet".
3. Researcher: similar pages in this niche, with real view counts and their dates. Look for the strongest page, not only the ones the user named.
4. Style: use a style skill that fits. If the user gives example videos, run `video-style-extractor` on them first. If no skill fits, say so and offer the two closest.
5. Create the studio with the style skill's own setup, inside PROJECT (for example `PROJECT/pixel-studio`), so its render script finds `../content/gate.mjs`.

An existing project without `content/`: run `start.sh` (it keeps `brief.md`), then `gate.mjs adopt SLUG "made before the gates"` for each old video.

## The team

| Agent | Model | Gets | Gives |
|---|---|---|---|
| `content-analyst` | Sonnet | video links, `brief.md` | new rows and hypotheses in `brief.md` |
| `content-researcher` | Sonnet | `brief.md`, the idea | `facts.json` |
| `content-writer` | Opus | `brief.md`, `facts.json` | `plan.md` with 3 hooks |
| `content-critic` | Opus | `plan.md`, `facts.json`, the audience | `review.md` text |
| `content-animator` | Opus | approved `plan.md`, the style skill | code, hook, frames |
| `content-viewer` | Sonnet | **frames only** | what a stranger understood |

In Claude Code they come from the `claude-kit` plugin (`stifi:content-...`). If an agent type is missing, start a general agent with its row
above and the matching stage below. Give file paths, not a retelling. Never tell the critic or the viewer what you think of the video.

## One video

`node content/gate.mjs new SLUG` first, from PROJECT. Files live in `content/SLUG/`.

| Stage | Do | Gate |
|---|---|---|
| 0 | Analyst, only if the last video has 24 h of numbers that `brief.md` lacks | |
| 1 | Researcher. If the user has no topic, ask it for 3, each with its value sentence | **A** the user picks the topic |
| 2 | Writer | |
| 3 | Critic, before anything is drawn. Save its report as `review.md`, `gate.mjs record SLUG critic ready\|fix`. "fix" → `round SLUG plan`, writer, critic again. Still "fix" after round 2: show the user the open problems and let them decide | **B** the user approves the scenes |
| 4 | Animator: the 3 hooks only, 3 s each, as `SLUG-hook-a`, `-b`, `-c`. Viewer on each hook: `viewer-hook.md`, `record SLUG viewer-hook ...` | **C** the user picks one on a phone |
| 5 | Animator: the other scenes, still frames. Viewer: `viewer-frames.md`, `record SLUG viewer-frames ...` | **D** the user approves the frames |
| 6 | Final render, the style skill's own final check, post text with every field ready to copy one by one | **E** the user watches it and posts |

After each yes: `node content/gate.mjs approve SLUG B "their words"`. The render script stops when a gate is missing or the plan changed after the yes.

At **gate C** also ask the user to show the hook to one person who knows nothing about it. An AI viewer does not replace that person.
At each gate show: the file or picture, what the critic or viewer said (also the bad part), and one recommendation.

### Give the viewer only pictures

Extract about 2 frames per second for a hook and 2 per scene for the rest, 360 px wide, in a new folder with neutral names (`01.png`, `02.png`...).
Pass only that folder. No plan, no title, no slug that tells the story.

### The user asks for a small change

1. Writer or you change that line of `plan.md`, then `approve SLUG B "their words" --small`.
2. Animator changes that scene only and draws only that part (`pixel-sim-short`: `render.sh SLUG --beat id`).
3. Viewer on the changed scene. Tell the user which seconds changed.

A change to a fact goes back to the researcher and gate A. A change to the story is not small: critic again.

## References

- Reading statistics from the browser: `references/stats.md` (for the analyst).
- What makes a plan strong or weak: `references/judging.md` (for writer, critic and viewer).
- Technical traps already met: `references/gotchas.md` (when a command fails).

## Keep the system honest

After the user posts, add the video to `brief.md`. A lesson for every niche is a pull request to this skill; a lesson for this page goes in `brief.md`.
Everything from one video is a hypothesis.

## Stop conditions

Stop at every gate, after 2 correction rounds, when a source cannot be opened for a needed fact, or when the final check fails twice.
