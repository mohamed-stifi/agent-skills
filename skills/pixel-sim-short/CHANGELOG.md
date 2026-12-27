# Changelog — pixel-sim-short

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
