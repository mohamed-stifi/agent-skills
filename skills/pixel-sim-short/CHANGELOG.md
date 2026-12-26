# Changelog — pixel-sim-short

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
