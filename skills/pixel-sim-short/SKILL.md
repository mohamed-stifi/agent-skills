---
name: pixel-sim-short
description: Turn a health, first-aid, disaster-survival, body or "how it works" topic into a finished vertical pixel-art simulation short (TikTok / Reels / Shorts, 1080x1920 MP4 + cover + post text) in the no-voice "game HUD + x-ray lens + wrong way → rewind → right way" style of viral pixel medical channels — locally and free (Remotion, generated chiptune/SFX, no paid APIs, no AI video). Use when the user asks for a pixel-art / 8-bit / retro science or first-aid video, "a video like the.night.clinic or 8bit science", "why X? first-aid or survival short" (earthquake, flood, fire, rip current...), or gives a list of topics to turn into such videos.
metadata:
  version: "1.7.0"
  author: mohamed-stifi
---

# Pixel Sim Short (topic → finished video)

One video per topic. Follow the steps **in order, once**. A batch of topics = repeat steps 2–7 per topic.

`SKILL` = this folder. `STUDIO` = the video workspace (default `./pixel-studio`; reuse it if it exists).
`SLUG` = kebab-case id, e.g. `nosebleed-lean-forward`.

## Hard limits

- When the `content-studio` skill runs the video, its plan, gates and roles replace steps 3 and the questions below; `render.sh` and `hook.sh` stop until
  `../content/gate.mjs` says the needed gates are approved.
- Otherwise ask the user nothing unless there is no topic at all. Decide audience/emergency number yourself
  (default English, "911"; Morocco audience → "15" or "141", Europe → "112") and state the choice in the reply.
- Facts: every number and instruction must come from ≥ 2 trusted sources (Red Cross / AHA / ERC / NHS / Mayo Clinic /
  WHO / CDC / peer-reviewed). If sources disagree, use the safer instruction. Never give a drug dose or a diagnosis.
- `check` → fix → `check`: at most 2 fix rounds. Sheet → fix: at most 3 rounds. Then render.
- Do not edit `src/kit/` except to add a new prop/backdrop you really need (put it in your episode folder first).
- Free and light only: no paid APIs (no ElevenLabs, no image/video models), no heavy 3D engines (no Unreal, no Blender).
  Depth = 2.5D parallax + camera; voice = local Kokoro (optional); music/SFX = generated in code.
- Read the two reference episodes once: `stroke-check-the-clock` (story shape with people) and `frostbite-dont-rub`
  (cross-section shots, particles, camera dives, labels from JSON). Do not read the kit source; `references/kit-api.md` documents it.

## Step 1 — Setup (first time ~3 min, then ~2 s)

```bash
bash SKILL/scripts/setup.sh STUDIO            # add --voice only if the user wants narration
```
Stop condition: last line `READY: …`. Tissue layers are PNGs in `STUDIO/public/layers/` (128 px wide tiles); to restyle
one, open it in Pixelorama (free), repaint at the same size, then `node scripts/make_layers.mjs` (keeps your PNG, rebuilds the kit data).
Sandbox notes: rendering needs a local port (enable `sandbox.network.allowLocalBinding` or run render commands
outside the sandbox); downloads from Node need `NODE_USE_ENV_PROXY=1` behind a proxy.

## Step 2 — Create the episode

```bash
bash SKILL/scripts/new_episode.sh STUDIO SLUG
```

## Step 3 — Plan (no code)

**Value gate first.** Answer in one sentence: "What will the viewer tell a friend?" A general answer ("fireworks are dangerous")
means the idea is rejected: find the hidden reason, a name, a number or a surprise. Good: "A firework can look dead and still be
burning inside." Put the sentence in `episode.json` as `"value"`.
No two opened sources for the mechanism = no such scene. Never invent one because it draws well.

Read `references/script-guide.md`. Write `STUDIO/src/episodes/SLUG/plan.md` (≤ 20 lines):
hook · the wrong reflex · the mechanism inside the body · the meter (label + unit + direction) · right steps ·
rule card · summary · poll · place + cast · sources (with URLs or citations). Topic ideas: `references/topics.md`.

## Step 4 — Script = `episode.json`

Fill `STUDIO/src/episodes/SLUG/episode.json` following `references/script-guide.md` (beat list, kinds, markup, HUD values,
sfx). Then:
```bash
cd STUDIO && node scripts/check.mjs SLUG
```
Stop condition: `CHECK OK`, total 60–72 s, or inside `"target": [min, max]` if the user wants another length (e.g. `[25, 35]`). Treat warnings as advice; fix the ones about missing beats.

## Step 5 — Visuals = `Scene.tsx`

Read `references/visual-guide.md` and `references/kit-api.md`. Fire, water, smoke, weather or an impact: `references/effects.md`, do not draw it from rectangles. Write `STUDIO/src/episodes/SLUG/Scene.tsx`:
one backdrop, 2–3 `Person`s, props, and a `Lens` on the organ for each mechanism beat. Drive every change from
`useBeat()` (`after`, `since`, `ramp`), never from raw frames. Then `npx tsc --noEmit` must print nothing.

## Step 5a — Hook gate (before the other beats)

Build the first 3 s of the Scene first, then:
```bash
cd STUDIO && bash scripts/hook.sh SLUG      # out/SLUG/hook.mp4 (full size) + hook-strip.png + PASS/FAIL list
```
Stop condition: `HOOK GATE: measured checks pass`, and you answered the three `LOOK` lines by opening `hook-strip.png`.
If the user wants a choice, build 3 different hooks for the same idea (one episode folder each) and let them pick; only one is posted.
At most 2 tries; then change the hook idea, not the details. If the user wants to approve steps, send `hook.mp4` and stop here.

## Step 5b — Voice (only if `"voice": {"enabled": true}`)

The reference style has **no voice**; add one only when the user asks. Each beat says its `say` text (or its caption).
```bash
cd STUDIO && bash scripts/voice.sh SLUG     # ~40 s on CPU; beats stretch to fit their line; music ducks under the voice
```
Write numbers and acronyms in `say` the way they are spoken ("minus fifteen degrees", "C P R").

## Step 6 — Preview

```bash
cd STUDIO && bash scripts/render.sh SLUG --sheet
```
Open `out/SLUG/sheet.png` (one frame per beat, at 75 % of the beat). Check every frame: people ≈ ⅓ of the height,
feet on the floor (not through it), no person covering another's face, lens over the right body part and below the
caption (lens top ≥ y 125), nothing important below y≈400 (TikTok UI), compare panels show both endings, last frame = hook scene.
`check` and `tsc` cannot see these problems — only the sheet can.

### Draft

`bash scripts/render.sh SLUG --draft` draws every frame with its sound into `out/SLUG/draft.mp4` (540x960). Watch motion and rhythm there; fix; then the final render.
With the `content-studio` skill, `node ../content/shots.mjs film SLUG out/SLUG/draft.mp4` compares it with the shooting script.

## Step 7 — Render

```bash
cd STUDIO && bash scripts/render.sh SLUG
```
≈ 40 s per minute of video on a laptop (renders at 270×480, upscales ×4). Output: `out/SLUG/SLUG.mp4`, `cover.png`, `post.txt`.
Stop condition: `QC: PASS` (length, size, loudness −14 LUFS ± 2, true peak, frame 0 not black). Render one episode at a time: two share a build cache.
Every drawing command stops by itself (`LIMIT:`, exit 124) after 60 s for a still and 420 s for a render; a slower machine or a longer video sets `STILL_LIMIT` or `RENDER_LIMIT` in seconds.
Then open `out/SLUG/phone.png` (one frame per beat at 360 px wide, real phone size): every text must be readable without zoom,
and no text may cover a face or the action. Fix by cutting words, never by shrinking the text.
`bash scripts/ui-check.sh SLUG` shows about where TikTok's buttons and caption sit: keep the main object out of them (y < 388, x < 238).
The post text comes from `STUDIO/templates/post.txt`; put the page's fixed hashtags, emergency numbers and disclaimer there.

## Changing a finished video (do not render everything again)

When the user asks for a change to a frame, a scene or some seconds: edit only the code of that beat, then draw only that part.
```bash
cd STUDIO && bash scripts/render.sh SLUG --beat hook,see      # or --from 1.5 --to 3 (seconds)
bash scripts/hook.sh SLUG --cached                            # only if the first 3 s changed; draws nothing
```
The other frames come from `out/SLUG/cache` (saved by the last full render). One frame out of 10 outside the part is drawn and compared,
so a change that leaks into another scene stops with `PART: …` and the old video stays. Then add the beats it names, or render in full.
Render in full when: a beat gets longer or shorter, or shared code changed (kit, art used by many scenes). Sound is made again only if it changed.
Look at the changed part only, and tell the user which seconds changed.

## Reply

Paths to the MP4, cover and post.txt; the hook; total seconds; the sources used; the emergency number chosen;
any check warning left. One line: "Review the facts before posting — this is health content."
