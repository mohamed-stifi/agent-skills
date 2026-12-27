# Film: from C++ source to a finished MP4

The film path adds a second renderer to SAQL. The product page keeps `engine/`; a film uses `film/`. Nothing is downloaded. It needs clang or gcc with C++17, Python 3, and an ffmpeg built with libass.

## Commands

```bash
python3 film.py stills  films/NAME --at 5.6 13   # chosen moments at high quality
python3 film.py preview films/NAME               # whole film with sound, a third of the size, 15 fps
python3 film.py final   films/NAME               # full quality; run again to resume
python3 film.py check   films/NAME               # length, frames, loudness, clipping
python3 tests/run.py                             # engine behaviour
```

The film folder can live anywhere: copy `films/zellige-watch` into the user's project and pass that path. Results go to `films/NAME/out/`. Frames stay in `films/NAME/build/`, in a folder named after the source and quality. Any edit to `film.cpp`, `timeline.hpp` or `film/*.hpp` starts a new folder and deletes the old frames of that mode, so do not edit those files during a final render you want to resume. Title, sound and `film.json` text edits reuse the frames.

## Work in this order

1. **Beat sheet.** Pick a tempo so that a whole number of bars fills the length. 96 BPM gives a 2.5 s bar and 8 bars in 20 s. Give each shot one idea.
2. **`timeline.hpp`.** Name every moment once. `film.cpp` and `sound.cpp` both include it, which keeps picture and sound together.
3. **Geometry, then three stills.** Judge shape, light and readability before animating.
4. **Preview.** Tile about 40 frames and look at all of them. Check framing, glare, empty space and what covers the subject.
5. **Time five full-size frames** from different shots. Tell the user the total before starting the final.
6. **Final, then `check`.** Watch the result at phone size.

## Files of one film

| File | Holds |
|---|---|
| `film.json` | seconds, fps, size, cover time, titles (text, times, height on screen, size, colour) |
| `timeline.hpp` | moments in seconds, derived from the beat |
| `film.cpp` | `make()` builds the shapes once; `build(t, world)` places parts, lights and camera for any time |
| `sound.cpp` | the score and one sound per event |

`build` must depend only on `t`. It runs 16 times per frame for motion blur, and frames render in any order. Pass the times of hard cuts to `run`, otherwise motion blur mixes two shots in one frame.

## Tools worth knowing

- `extrude` with a small bevel for gears, plates, tiles and markers. The bevel catches the light; a sharp edge looks fake.
- `outline` turns a distance function into a shape. `smin` joins limbs with a fillet, which suits bridges, levers and lugs.
- `lathe` for turned parts, `tube` for wires and springs, `patch` for free surfaces with the same contract as `saql::Scene::patch`.
- `zellige` cuts a region with straight lines in n-fold symmetry. Call it again on one tile to subdivide it.
- `Arrive` flies a part in and seats it exactly at its landing time. `ticks` moves in clock steps. `track` moves the camera.
- `Surf::brush` makes brushed metal: it blurs reflections across the grooves only. A shader can also tilt `n`, tint `color` or change `rough`.

## Look

- Metal shows only what it reflects. Build the light as large soft boxes with faded edges, plus one narrow strip that moves.
- Lights are invisible to the camera but visible in reflections.
- A flat crystal mirrors the key light when its normal points halfway between light and camera. Turn the product away from that angle, or raise the coating (`rough` on `GLASS`).
- Hands and text over a busy pattern need a dark outline and a satin finish. Polished faces go black at some angles.
- Mark crystals and jewels `clear`. Light then passes straight through, which avoids noise under glass. Caustics are not simulated.

## Limits

- Faces only: no fluids, cloth or hair simulation. Animate those by building the shape for each `t`, and expect it to be slower.
- Up to 64 samples a frame plus noise cleaning. Very fine glossy texture may soften.
- MSVC is not supported because the tracer uses the GCC and Clang vector extension.
- Text is drawn by libass from fonts in `fonts/`. Use fonts whose licence allows it. Reem Kufi is under the OFL.
