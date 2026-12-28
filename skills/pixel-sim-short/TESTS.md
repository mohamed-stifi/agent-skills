# Test tasks for `pixel-sim-short`

Run each in a **fresh agent session** (no prior context). Pass = every box below is true when you watch the MP4.

| # | Prompt (give exactly this) | Shape tested |
|---|---|---|
| 1 | "Make a pixel first-aid short: His throat swells after a bee sting. Why keep him lying down?" | fail → rewind → right way |
| 2 | "Pixel science video like 8bit science: how a bruise changes color" | HOW variant (badges, chip music) |
| 3 | "make me 3 videos for my page @your.health.page: carbon monoxide headache, jellyfish sting, blister pop — Moroccan audience" | batch + local emergency number |

## Pass checklist (per video)

- [ ] MP4 1080×1920, 55–75 s (HOW variant 30–45 s), `cover.png`, `post.txt` with ≥ 2 sources
- [ ] Pixels are square and crisp (no blur) at full screen
- [ ] Hook card first, "WHY …?" in yellow; last frame = hook scene + poll
- [ ] HUD meter moves on every caption beat; tone goes red on the wrong path, recovers on the right path
- [ ] People ≈ ⅓ of the frame height; faces and lenses between y≈130 and y≈400 (not under TikTok UI)
- [ ] A lens opens on the organ the caption names; nothing overlaps the caption box
- [ ] Wrong way → fail (dither, red border) → ◀◀ rewind (scene plays backwards) → right way → ✗/✓ compare with both endings visible
- [ ] Every caption ≤ 2 lines, 1–3 colored keywords, no characters missing from the font
- [ ] Sound: sting on hook, typing on captions, sfx on impacts, music bed under it, no voice
- [ ] Facts match the listed sources; emergency number fits the audience; no drug dose
- [ ] Agent used ≤ 2 check→fix rounds and ≤ 3 sheet→fix rounds

## Results — v1.0.0 (2026-12-26)

| # | Result | Notes |
|---|---|---|
| ref | ✅ `stroke-check-the-clock`, 59.9 s, rendered in 40 s (270×480 ×4) | built with the kit by the author; 2 layout rounds (scale up people, compare-panel dither fix) |
| 1 | ✅ `anaphylaxis-stay-lying`, 71.6 s, check passed first run (fresh Sonnet agent, skill only) | 17 feedback items → fixed before release: `Camera` shifted the world at zoom 1 (kit bug); `HIP.sit` missing (silent invisible person); `Pose` object undocumented; no raised-legs / floor-sitting / half-sitting poses; no fall helper; 16-frame sheet skipped beats (now one frame per beat); step 2/3 order; meter honesty rule; lens safe zone; new `Airway`, `Injector`, `Bee`, `Ambulance`. Agent used 4 preview rounds (cap raised to 3). |
| ref 2 | ✅ `frostbite-dont-rub`, 61.1 s, + voiced variant 62.2 s (v1.1) | cross-section, ice/tear/rbc particles, camera dives, JSON labels; sheet found 2 bugs (floating friend, HUD text overlap → new check rule). Voice: whisper transcript of the MP4 matched the lines. |

## Results — v1.2.0 (2026-12-27)

| # | Result | Notes |
|---|---|---|
| published | ✅ a 27.7 s first-aid episode made with these gates and posted by its author | hook gate PASS on try 2, QC PASS (−14.8 LUFS, peak −1.3 dBTP) |
| ref | ✅ `stroke-check-the-clock` rendered again in a fresh studio, unchanged episode | card hook kept, 59.9 s, QC PASS (−14.2 LUFS, peak −0.6 dBTP) |
| starter | ✅ refused by the hook gate, as it should be | the starter scene stands still: motion and calm checks FAIL |
| `tests/gates.sh` | ✅ | challenged with 29 mutations by a separate agent: 17 caught at first, 12 survived; a test was added for each survivor |

## Results — v1.3.0 (2026-12-28)

| # | Result | Notes |
|---|---|---|
| big text | ✅ 5 beats (9.8 s) rendered over fire, smoke and night sky, QC PASS | read at 360 px wide in `phone.png` by the author; letters 56 px, strokes 8 px |
| older episodes | ✅ `check` passes on two finished small-text episodes, unchanged | QC prints a NOTE about their caption size and does not fail |
| `tests/gates.sh` | ✅ | 18 new mutations by a separate agent: 5 caught at first, 13 survived; 11 real gaps, a test added for each; 2 harmless |

## Results — v1.4.0 (2026-12-28), a finished 22.9 s episode (687 frames, 5 workers)

| Change | Result |
|---|---|
| full render | ✅ 26 s, picture identical to the one made by 1.3.0 (SSIM 1.000000) |
| one scene, `--beat hook,see` | ✅ 13 s: 150 frames drawn, 67 others compared, sound kept |
| shared colour changed, asked only for `hook` | ✅ refused in 4 s, names `see` and `end`, video file unchanged |
| a beat made longer, asked only for `hook` | ✅ refused at once |
| change undone with `--beat hook,see` | ✅ SSIM 1.000000 with the first video |
| `tests/parts.mjs` | ✅ 28 behaviours; 27 mutations by a separate agent: 21 caught at first, 6 survived; 5 real gaps, a test added for each; 1 equivalent |
