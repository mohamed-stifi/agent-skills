---
name: content-studio
description: Run a short-video channel (TikTok, Reels, Shorts, Facebook) with separate commands - stats (read the numbers), topics (find ideas), critique (one hard review), make (idea to finished video), change (small edit), platforms (titles, settings and one test per platform). Use when the user starts a content page or a new niche, says "I have an idea for a video" or "make the next video", wants a plan or video criticised, wants the page's statistics read, wants better settings per platform, or asks to improve the content workflow. It chooses a style skill (pixel-sim-short, explainer-short...) for the drawing.
argument-hint: "[stats | topics | critique | make | change | platforms] [video or idea]"
metadata:
  version: "2.0.0"
  author: mohamed-stifi
---

# Content studio

One command does one job, then stops. `SKILL` = this folder. `PROJECT` = the channel's folder. `SLUG` = kebab-case id of the video.

| Command | The user wants | Read | Most agents |
|---|---|---|---|
| `stats` | "how is the page doing?" | `commands/stats.md` | 1 |
| `topics` | "what is the next video?" | `commands/topics.md` | 1 |
| `critique` | "is this plan, hook or video good?" | `commands/critique.md` | 1 |
| `make` | "I have an idea, make it" | `commands/make.md` | 8 |
| `change` | "change this word, this scene" | `commands/change.md` | 2 |
| `platforms` | "set up this video for each platform", "what should we test?" | `commands/platforms.md` | 0 |

- Choose the command from the user's words, in any language. Read **only that file**, then `PROJECT/brief.md`.
- No command and no clear request: print this table in the user's language, `node content/gate.mjs status SLUG` for the last video, and one suggestion. Start nothing.
- Never run a second command because it "would help". Name it in the last line and let the user start it.
- A folder without `brief.md`: `commands/start.md` first.

## Rules for every command

- **Stay under "most agents".** Need more? Stop, say what is done and what one more agent would bring, and ask.
- A new job gets a **new agent**. Do not wake an old one: it reads its whole history again at every step. What it learned goes in a file (`content/SLUG/art-notes.md`).
- Give an agent file paths and one job, not a retelling. Never tell a critic or a viewer what you think.
- Scripts count, agents judge. Never compute a median or an age by hand: `content/stats.mjs` does it.
- Never post, schedule or change an account unless the user asks for that action.
- Free and local tools, unless the brief says otherwise.
- Everything from one video is a **hypothesis**. A rule needs 3 or more videos that agree.
- What a partner says is a note with a name and a date in `brief.md`, next to what the numbers say about it.

## The agents

`content-analyst`, `content-researcher`, `content-writer`, `content-critic`, `content-animator`, `content-viewer`. In Claude Code they come from
the `claude-kit` plugin (`stifi:content-...`). Missing: start a general agent with the job described in the command.

## References (only when a command names them)

`references/judging.md` plan, hook and idea tests · `references/browser.md` reading numbers in the browser ·
`references/gotchas.md` when a tool fails · `references/credits.md` where the methods come from.

A lesson for every niche is a pull request to this skill. A lesson for this page goes in `brief.md`.
