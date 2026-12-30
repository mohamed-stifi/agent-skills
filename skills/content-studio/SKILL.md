---
name: content-studio
description: Runs a short-video channel (TikTok, Reels, Shorts, Facebook) in any niche with separate commands - stats dashboard, insights (why, what to change, hypotheses to test), rivals, topics, study a reference video, script (shot by shot, checked by a program), critique, make, change, platforms, learn. Use when the user starts a content page, has an idea for a video, asks for the next video, a script or storyboard, a critique, page statistics, why a video or a platform does badly, competitors, settings per platform, wants to learn from another video, or says that a mistake must not happen again. It chooses a style skill (pixel-sim-short, explainer-short...) for the drawing.
argument-hint: "[stats | insights | rivals | topics | study | script | critique | make | change | platforms | learn] [video or idea]"
metadata:
  version: "3.1.0"
  author: mohamed-stifi
---

# Content studio

One command does one job, then stops. `SKILL` = this folder. `PROJECT` = the channel's folder. `SLUG` = kebab-case id of the video.

| Command | The user wants | Read | Most agents |
|---|---|---|---|
| `stats` | what happened: the numbers and a dashboard, of the page, one video or one platform | `commands/stats.md` | 1 |
| `insights` | why it happened, what to change, what to test | `commands/insights.md` | 1 |
| `rivals` | what works on similar pages | `commands/rivals.md` | 1 |
| `topics` | what to make next | `commands/topics.md` | 1 |
| `study` | to learn from a video that worked | `commands/study.md` | 1 |
| `script` | the complete film on paper: every shot, camera, event, text and sound | `commands/script.md` | 4 |
| `critique` | one hard judgement of an idea, plan, hook or film | `commands/critique.md` | 2 |
| `make` | the finished video | `commands/make.md` | 10 |
| `change` | a small edit | `commands/change.md` | 2 |
| `platforms` | text, settings and one test for each platform | `commands/platforms.md` | 0 |
| `learn` | a mistake or a remark never to come back | `commands/learn.md` | 0 |

Choose from the user's words, in any language. Read that one file, then `PROJECT/brief.md`. No `brief.md`: `commands/start.md` first.
No clear request: show this table in the user's language with the state of the last video (`node content/gate.mjs status SLUG`) and one suggestion.
Finish with the next useful command in one line. The user starts it.

## What makes this a studio

1. **The film exists on paper first.** `shots.json` says what every shot shows at its start, middle and end, where the camera is, what happens when, and what is heard. A program refuses a script with holes. Drawing starts from a script that passes, never from an idea.
2. **Makers do not judge.** You direct: you brief, check files and talk to the user. The writer does not review the plan, the animator does not review the film.
3. **Programs measure, agents judge, people decide.** What can be counted is counted by a script. Agents look for meaning. The user opens the gates.
4. **A mistake happens once.** It becomes a rule in the brief or a check in this skill (`learn`).

## Briefing an agent

An agent knows only what you write. Give: the job in one sentence, the file paths, what is already decided, and what "done" looks like. No retelling of files, no opinion, no history.
Start a **new** agent for a new job: an old one reads its whole history again at every step. What must survive goes in a file.
At the limit of agents, stop and tell the user what one more would bring.

The agents are `content-analyst`, `-researcher`, `-writer`, `-critic`, `-animator`, `-viewer`, `-inspector`; in Claude Code `stifi:content-...` from the `claude-kit` plugin.
If one is missing, start a general agent with the job from the command file and `references/judging.md`.

## Limits

- Nothing is posted, scheduled or changed in an account unless the user asks for that action.
- Free and local tools, unless the brief says otherwise.
- One video proves nothing: write "hypothesis". A rule needs 3 that agree.

`references/`: `judging.md` the quality bar · `shots.md` how to write `shots.json` · `browser.md` reading numbers · `gotchas.md` when a tool fails · `credits.md` sources.
