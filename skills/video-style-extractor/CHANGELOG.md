# Changelog — video-style-extractor

## 1.0.1 — 2026-12-26
- `metrics.py`: music-only videos stayed out of the table (`if not W: continue`) and "(music)"/"♪" counted as words.
  Non-speech tokens are now filtered, silent videos stay with 0 words, and a "No voice in N/N videos" line is printed.
- `transcribe.py`: `requires-python <3.14` so uv does not pick a Python that faster-whisper has no wheels for (3.15 failed).
- SKILL.md: what to do when uv cannot write its cache/tool folders in a sandbox.

## 1.0.0 — 2026-11-12
- First version: `collect.sh` (yt-dlp download, contact sheets, faster-whisper transcripts, `metrics.md`),
  `style-template.md` with 17 headings. Used to build the `explainer-short` style from 23 videos.
