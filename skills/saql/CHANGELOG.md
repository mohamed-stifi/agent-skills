# Changelog — saql

## 1.0.0 — 2026-12-27
Based on [saql-3d-stores](https://github.com/Pythonation/saql-3d-stores) by Pythonation (MIT): the 3D page path (`engine/`, `build.py`, `audit.py`, `verify.py`) is unchanged. New:
- Film path: `film.py` with `stills`, `preview`, `final` (resumable) and `check`.
- `film/`: procedural geometry with a zellige cutter, a CPU path tracer (glass, brushed metal, soft lights, motion blur, depth of field, noise cleaning), motion helpers and a synthesiser.
- Example film `films/zellige-watch` (20 s, 1080x1920) and the guide `references/film.md`.
- Engine tests in `tests/`.
