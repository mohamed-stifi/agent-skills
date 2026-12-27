#!/usr/bin/env python3
"""SAQL film: one command from C++ source to a finished MP4.

  python3 film.py stills  films/NAME     a few frames at final quality
  python3 film.py preview films/NAME     the whole film, small and fast, with sound
  python3 film.py final   films/NAME     full quality; run again to resume
  python3 film.py check   films/NAME     inspect the finished file

Needs a C++17 compiler (clang or gcc) and ffmpeg with libass. Nothing is downloaded.
"""
import argparse, hashlib, json, os, re, shutil, subprocess, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
QUALITY = {  # scale of the final size, frame step, spp, max spp, noise target
    'preview': (1 / 3, 2, 8, 16, .10),
    'stills': (1, 1, 32, 256, .022),
    'final': (1, 1, 16, 64, .045),
}


def sh(*a, **k):
    return subprocess.run([str(x) for x in a], check=True, **k)


def need(ok, msg):
    if not ok:
        raise SystemExit('film: ' + msg)


def compile_cpp(src, exe):
    cxx = os.getenv('CXX') or next((c for c in ('clang++', 'g++', 'c++') if shutil.which(c)), None)
    need(cxx, 'no C++17 compiler found; set CXX')
    # Ask the compiler which files this program really uses: editing the synth must not discard frames.
    deps = sh(cxx, '-std=c++17', '-MM', '-MT', 'x', '-I', ROOT, src, capture_output=True, text=True).stdout
    inputs = sorted({Path(p.replace('\\ ', ' ')).resolve() for p in re.findall(r'(?:\\ |\S)+', deps.split(':', 1)[1].replace('\\\n', ' '))})
    stamp = hashlib.sha256(b''.join(p.read_bytes() for p in inputs) + cxx.encode()).hexdigest()
    mark = exe.with_suffix('.sha')
    if not (exe.exists() and mark.exists() and mark.read_text() == stamp):
        sh(cxx, '-std=c++17', '-O3', '-march=native', '-fno-math-errno', '-pthread', '-I', ROOT, src, '-o', exe)
        mark.write_text(stamp)
    return exe, stamp


def titles(cfg, w, h, path):
    """Text is laid out by libass, which shapes and orders Arabic correctly."""
    def ts(s):
        c = round(s * 100)
        return f'{c // 360000}:{c // 6000 % 60:02}:{c // 100 % 60:02}.{c % 100:02}'
    out = ['[Script Info]', 'ScriptType: v4.00+', f'PlayResX: {w}', f'PlayResY: {h}', 'WrapStyle: 2', '', '[V4+ Styles]',
           'Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding']
    events = ['', '[Events]', 'Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text']
    for i, t in enumerate(cfg.get('titles', [])):
        c = t['color']
        out.append(f"Style: T{i},{cfg['font']},{round(t['size'] * h)},&H00{c[4:6]}{c[2:4]}{c[0:2]},&H0,&H64000000,&H64000000,{1 if i == 0 else 0},0,0,0,100,100,0,0,1,0,0,5,0,0,0,1")
        y, d = round(t['y'] * h), round(.012 * h)
        pos = f"\\an5\\fad(550,450)\\move({w // 2},{y + d},{w // 2},{y},0,900)"
        events.append(f"Dialogue: 0,{ts(t['from'])},{ts(t['to'])},T{i},,0,0,0,,{{{pos}\\blur{round(h * .008)}\\1c&H000000&\\1a&H50&\\bord{round(h * .003)}\\3c&H000000&\\3a&H60&}}{t['text']}")
        events.append(f"Dialogue: 1,{ts(t['from'])},{ts(t['to'])},T{i},,0,0,0,,{{{pos}}}{t['text']}")
    path.write_text('\n'.join(out + events) + '\n', encoding='utf8')


def loudness(wav):
    e = sh('ffmpeg', '-hide_banner', '-nostats', '-i', wav, '-af', 'ebur128=peak=true', '-f', 'null', '-', capture_output=True, text=True).stderr
    tail = e[e.rindex('Summary:'):]
    return float(re.search(r'I:\s+(-?[\d.]+) LUFS', tail)[1]), float(re.search(r'Peak:\s+(-?[\d.]+) dBFS', tail)[1])


def esc(p):
    return str(p).replace('\\', '/').replace(':', '\\:').replace("'", "\\'")


def make(film, mode, threads, at):
    cfg = json.loads((film / 'film.json').read_text('utf8'))
    W, H = cfg['size']
    fps, total = cfg['fps'], round(cfg['seconds'] * cfg['fps'])
    scale, step, spp, mx, noise = QUALITY[mode]
    w, h = (round(v * scale / 2) * 2 for v in (W, H))
    need(fps % step == 0, 'fps must divide by the preview step')
    b = film / 'build'
    out = film / 'out'
    b.mkdir(exist_ok=True)
    out.mkdir(exist_ok=True)
    exe, stamp = compile_cpp(film / 'film.cpp', b / 'film')
    # Frames live in a folder named after everything that shapes them, so stale frames are never reused.
    key = hashlib.sha256(f'{stamp}{w}x{h}@{fps}/{spp}/{mx}/{noise}'.encode()).hexdigest()[:10]
    frames = b / f'{mode}-{key}'
    frames.mkdir(exist_ok=True)
    for old in b.glob(f'{mode}-*'):
        if old != frames and old.is_dir():
            shutil.rmtree(old)
    ass = b / f'{mode}.ass'
    titles(cfg, w, h, ass)
    sub = f"ass=filename='{esc(ass)}':fontsdir='{esc(ROOT / 'fonts')}'"

    def draw(first, last, st):
        sh(exe, frames, w, h, fps, first, last, st, spp, mx, noise, threads)

    def still(f, dst):  # one graded frame with the titles that are on screen at that moment
        sh('ffmpeg', '-v', 'error', '-y', '-i', frames / f'f{f:05}.ppm', '-vf', f"setpts=PTS+{f / fps}/TB,{sub},setpts=PTS-STARTPTS", '-frames:v', 1, dst)

    if mode == 'stills':
        for s in at or cfg['stills']:
            f = min(total - 1, round(s * fps))
            draw(f, f, 1)
            still(f, out / f'still-{s:g}s.png')
            print(out / f'still-{s:g}s.png')
        return
    t0 = time.time()
    draw(0, total - 1, step)
    missing = [f for f in range(0, total, step) if not (frames / f'f{f:05}.ppm').exists()]
    need(not missing, f'missing frames {missing[:5]}')
    snd, _ = compile_cpp(film / 'sound.cpp', b / 'sound')
    wav = b / 'sound.wav'
    sh(snd, wav)
    loud, _ = loudness(wav)
    mp4 = out / (film.name + ('' if mode == 'final' else '-preview') + '.mp4')
    listing = b / f'{mode}.txt'
    listing.write_text(''.join(f"file '{(frames / f'f{f:05}.ppm').as_posix()}'\nduration {step / fps:.8f}\n" for f in range(0, total, step)))
    tmp = mp4.with_suffix('.part.mp4')
    sh('ffmpeg', '-v', 'error', '-y', '-r', fps // step, '-f', 'concat', '-safe', 0, '-i', listing, '-i', wav,
       '-vf', f"{sub},scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
       '-af', f'aformat=sample_fmts=fltp,volume={-14 - loud + 0.6:.2f}dB:precision=float,aresample=192000,alimiter=limit=0.8:attack=2:release=60:level=false,aresample=48000', '-t', cfg['seconds'],
       '-c:v', 'libx264', '-preset', 'slow' if mode == 'final' else 'fast', '-crf', 16 if mode == 'final' else 20, '-profile:v', 'high',
       '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
       '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', tmp)
    os.replace(tmp, mp4)
    if mode == 'final':
        still(min(total - 1, round(cfg['cover'] * fps)), out / f'{film.name}-cover.png')
    print(f'{mp4}  ({time.time() - t0:.0f}s)')
    check(film, mp4)


def check(film, mp4):
    cfg = json.loads((film / 'film.json').read_text('utf8'))
    need(mp4.exists(), f'{mp4} does not exist yet')
    p = json.loads(sh('ffprobe', '-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', mp4, capture_output=True, text=True).stdout)
    v = next(s for s in p['streams'] if s['codec_type'] == 'video')
    a = next((s for s in p['streams'] if s['codec_type'] == 'audio'), None)
    final = 'preview' not in mp4.name
    loud, peak = loudness(mp4)
    fps = cfg['fps'] if final else cfg['fps'] // QUALITY['preview'][1]
    tests = [('has sound', a is not None), ('length', abs(float(p['format']['duration']) - cfg['seconds']) < .06),
             ('every frame present', int(v['nb_read_frames']) == round(cfg['seconds'] * fps)), ('phone-safe pixels', v['pix_fmt'] == 'yuv420p'),
             ('loudness near -14 LUFS', abs(loud + 14) < 1.5), ('no clipping', peak < -.5)]
    if final:
        tests.append(('size', [v['width'], v['height']] == cfg['size']))
    for name, ok in tests:
        print('ok  ' if ok else 'FAIL', name)
    print(f"{v['width']}x{v['height']}  {v['nb_read_frames']} frames  {loud} LUFS  peak {peak} dB  {mp4.stat().st_size / 1e6:.1f} MB")
    need(all(ok for _, ok in tests), 'check failed')


if __name__ == '__main__':
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('mode', choices=['stills', 'preview', 'final', 'check'])
    a.add_argument('film', type=Path)
    a.add_argument('--threads', type=int, default=max(1, (os.cpu_count() or 4) - 2), help='default leaves two cores free')
    a.add_argument('--at', type=float, nargs='*', help='stills: times in seconds')
    o = a.parse_args()
    try:
        os.nice(5)  # stay behind the user's own work
    except OSError:
        pass
    folder = o.film.resolve()
    need((folder / 'film.json').exists(), f'{folder} has no film.json')
    if o.mode == 'check':
        check(folder, folder / 'out' / (folder.name + '.mp4'))
    else:
        make(folder, o.mode, o.threads, o.at)
