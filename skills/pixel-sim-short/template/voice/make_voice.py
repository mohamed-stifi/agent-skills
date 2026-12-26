"""Optional voice: one local Kokoro-82M line per beat (free, offline, CPU).

usage (from the studio root):  uv run --project voice voice/make_voice.py <slug>
reads   src/episodes/<slug>/episode.json   (episode "voice": {"enabled": true, "name": "am_michael", "speed": 1.1})
writes  public/voice/<slug>/<beat>.wav and src/episodes/<slug>/voice.json  ({beat id: seconds})
A beat says `say` if set, else its caption text (color tags removed). Hook/poll say their text; rewind/compare say nothing.
"""
import json
import os
import re
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parent.parent
MODELS = Path(os.environ.get("KOKORO_MODELS", Path(__file__).resolve().parent / "models"))
SPOKEN_KINDS = {"hook", "caption", "fail", "rule", "summary", "poll"}


def plain(t: str) -> str:
    t = re.sub(r"\{[rgypcowd/]\}", "", t).replace("\n", " ")
    t = t.replace("▶▶", "").replace("▶", "").replace("▷", "").replace("◀◀", "")
    return re.sub(r"\s+", " ", t).strip()


def trim(x: np.ndarray, thr: float = 0.012) -> np.ndarray:
    loud = np.where(np.abs(x) > thr)[0]
    return x if len(loud) == 0 else x[max(loud[0] - 480, 0): loud[-1] + 480]


def main(slug: str) -> None:
    ep_dir = ROOT / "src" / "episodes" / slug
    ep = json.loads((ep_dir / "episode.json").read_text())
    cfg = ep.get("voice") or {}
    if not cfg.get("enabled"):
        sys.exit('episode.json has no "voice": {"enabled": true} -> nothing to do')
    kokoro = Kokoro(str(MODELS / "kokoro-v1.0.onnx"), str(MODELS / "voices-v1.0.bin"))
    out = ROOT / "public" / "voice" / slug
    out.mkdir(parents=True, exist_ok=True)
    times = {}
    for b in ep["beats"]:
        kind = b.get("kind", "caption")
        text = b.get("say")
        if text is None and kind in SPOKEN_KINDS and b.get("text"):
            text = plain(b["text"])
            if kind == "poll":
                text += " " + " or ".join(b.get("options", []))
        letters = [c for c in (text or "") if c.isalpha()]
        mostly_caps = letters and sum(c.isupper() for c in letters) / len(letters) > 0.7
        text = plain(text.lower() if mostly_caps else (text or ""))  # ALL-CAPS captions would be spelled out
        if not text:
            continue
        samples, sr = kokoro.create(text, voice=cfg.get("name", "am_michael"), speed=float(cfg.get("speed", 1.1)), lang="en-us")
        samples = trim(np.asarray(samples, dtype=np.float32))
        sf.write(out / f"{b['id']}.wav", samples, sr)
        times[b["id"]] = round(len(samples) / sr, 3)
        print(f"  {b['id']:<14} {times[b['id']]:5.2f}s  {text}")
    (ep_dir / "voice.json").write_text(json.dumps(times, indent=1))
    print(f"Done: {len(times)} lines, {sum(times.values()):.1f}s of voice -> voice.json")


if __name__ == "__main__":
    main(sys.argv[1])
