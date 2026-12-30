# Changelog — pixel-sim-short

## 1.7.1 — 2026-12-30
- With `content-studio` 4, `--sheet` and `--draft` need the approved script (gate B), no longer an approved hook.

## 1.7.0 — 2026-12-29
- `add_fx.sh` and `<Fx>`: 244 pixel effects from pixelfx (MIT) at one reviewed version, refused when its content differs. `references/effects.md`.
- `"autoSfx": false` in `episode.json`: only the sounds that the script names.
- `render.sh SLUG --draft`: a small video with sound before the final render. With `content-studio` it needs gate C, not D.

## 1.6.0 — 2026-12-29
- `limit.mjs`: stills stop after 60 s and renders after 420 s, with the browser they opened. One hung still had blocked two videos for 23 minutes.
  `STILL_LIMIT` and `RENDER_LIMIT` change the seconds.

## 1.5.0 — 2026-12-28
- `hook.sh` and `render.sh` ask `../content/gate.mjs` (made by the `content-studio` skill) before drawing. Without that file they work as before.
- `check` no longer asks for a "WHY ...?" hook with big text: a statement can leave the question open.

## 1.4.0 — 2026-12-28
- Change a part without drawing the whole video: `render.sh SLUG --beat id,id` or `--from s --to s`. Frames and sound of the last render are kept
  in `out/SLUG/cache` (about 11 MB for 23 s). Frames outside the part are spot-checked; a change that leaks elsewhere is refused and the video is not touched.
- `hook.sh SLUG --cached` cuts the hook from the last render in about 1 s.

## 1.3.0 — 2026-12-28
From the review of a finished episode: a strong hook, then small thin captions and orders without a reason to stay.
- `"textStyle": "big"`: captions x2 (letters 56 px, strokes 8 px) with a black outline, whole from their first frame; the rule card no longer
  darkens the picture; the HUD is one number and one word (`hudText` can hide the number). Default for new episodes, older ones do not change.
- Value gate: `"value"` (what the viewer will tell a friend) and one request, `post.ask`, are required with big text.
- `scripts/phone.sh`: one frame per beat at 360 px wide, made after every render. QC reports the caption size.
- `"silent": true` on a caption beat: no text when the picture says it. `capColor` for the cap of a `Person`.
- Limiter and a 16 kHz low-pass before AAC: ffmpeg's encoder turned a −3.3 dB explosion into +1.0 dBTP; now −2.2.
- `"cover": seconds` picks the cover frame; `scripts/ui-check.sh` lays an estimate of the TikTok buttons over the frames.
- Hook gate asks three more questions (open question at 2 s, picture = text, person stays visible). Guide: how to keep viewers after the hook.

## 1.2.0 — 2026-12-27
From publishing the first videos: the hook was calm, its text was tiny on a phone, and nothing checked it before the full render.
- Hook gate `scripts/hook.sh`: only the first 3 s as a full-size MP4, a strip, and measured checks (motion in frame 0, no calm or
  empty moment, text size, word count, HUD) plus three things to look at.
- `"hookStyle": "big"`: outlined text at 7.3 % of the height, whole from frame 0, with the HUD on. Default for new episodes; older episodes keep the card.
- `"target": [min, max]` seconds per episode; `"shade"` on fail beats.
- Audio normalised to −14 LUFS; `scripts/qc.mjs` checks the final MP4 after each render.
- `templates/post.txt`: the post text is filled from `episode.json`, a missing field stops it; `setup.sh` never overwrites your template.
- `tests/gates.sh`: behaviour tests for check, post, hook check and QC (run in CI).

## 1.1.0 — 2026-12-26
From a reel explaining how @8bit_sciences (150M views) videos are made with Claude, keeping only the free and light steps
(script + shot list, Pixelorama layers, code animation, FFmpeg) and replacing the paid/heavy ones (ElevenLabs, Unreal, Blender):
- Cross-section shots: tissue layers as PNG tiles (`make_layers.mjs`; repaint them in Pixelorama) turned into SVG paths,
  `CrossSection` (layers, V wound, tint), `layout()`.
- `Cells` particles: flow / gather-and-stick / drift; rbc, platelets, white cells, bacteria, virus, ice, UV, O2, CO, smoke, water, tear.
- Camera keyframes per beat (`cameraAt`), `Camera depth` parallax (2.5D), dive-in recipe; `Snow`, `SnowField`, `frostColor`.
- Shot list in the script: `labels` + `badge` timers per beat in `episode.json`, drawn by the kit.
- Optional free local voice: Kokoro-82M per beat (`voice.sh`), beats stretch to fit, music ducks; default stays no-voice.
- One source of truth for durations (`src/kit/durations.js`) shared by the kit, `check.mjs` and `render.sh`.
- Check: HUD side text+status overlap, label positions/glyphs, voice.json missing.
- New reference episode `frostbite-dont-rub` (survival niche, cross-sections, 61 s); voiced variant tested (whisper read the lines back).

## 1.0.0 — 2026-12-26
First version. Style measured from 17 reference videos (TikTok pixel-art first-aid / "how it works" channels):
no voice, game HUD meter, typewriter captions, x-ray lens, wrong way → rewind → right way → ✗/✓ compare → rule → poll loop.
- Remotion kit drawn on a 270×480 grid, upscaled ×4 nearest-neighbour (true pixel art, light renders).
- Own bitmap fonts (5×7, 3×5), skeletal `Person` puppet with IK hands, organs (brain, heart, lungs, flow, bone), 7 backdrops, props.
- Episode = `episode.json` (beats, HUD values, sfx) + `Scene.tsx` (world); special beats are automatic.
- 23 SFX + 2 music loops generated in plain JS (no downloads, no licenses).
- `check.mjs` (format, font glyphs, length, line limits, sources), `render.sh` (`--sheet` layout check, MP4 + cover + post.txt).
- Reference episode `stroke-check-the-clock` (60 s).
- Tested by a fresh agent (TESTS.md #1) before release; its feedback is fixed: `Camera` zooms around a fixed point
  (no shift at zoom 1), full `HIP` table, `sitFloor`/`propped`/`legsUp` poses, `fall()` pivoting over the feet,
  documented `Pose` angles, per-beat `--sheet`, lens safe zone, meter honesty rule, new Airway/Injector/Bee/Ambulance.
