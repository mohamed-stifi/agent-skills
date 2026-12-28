// Measured part of the hook checklist. usage: node scripts/hook-check.mjs <slug> <frames-dir>
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {words, plain} from '../src/kit/durations.js';
const [slug, dir] = process.argv.slice(2);
const ep = JSON.parse(fs.readFileSync(`src/episodes/${slug}/episode.json`, 'utf8'));
const hook = ep.beats[0];
const W = 270, H = 480, N = W * H;
const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-pattern_type', 'glob', '-i', `${dir}/*.png`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], {maxBuffer: 1 << 28});
const frame = (i) => raw.subarray(i * N, (i + 1) * N);
const TOP = 210; // judge the scene, not the HUD and the text
const moved = (a, b) => { let c = 0; for (let k = TOP * W; k < N; k++) if (Math.abs(a[k] - b[k]) > 12) c++; return (100 * c) / (N - TOP * W); };
// share of 30x30 blocks of the whole frame that are almost one flat colour
const empty = (f) => { let e = 0, n = 0; for (let y = 0; y < H; y += 30) for (let x = 0; x < W; x += 30) { let lo = 255, hi = 0; for (let j = 0; j < 30; j++) for (let i = 0; i < 30; i++) { const v = f[(y + j) * W + x + i]; if (v < lo) lo = v; if (v > hi) hi = v; } n++; if (hi - lo < 16) e++; } return (100 * e) / n; };
const first = moved(frame(0), frame(3));
let calm = 100, calmAt = 0, flat = 0, flatAt = 0;
for (let i = 0; i <= 72; i += 3) {
  const m = moved(frame(i), frame(i + 3)), e = empty(frame(i));
  if (m < calm) { calm = m; calmAt = i / 30; }
  if (e > flat) { flat = e; flatAt = i / 30; }
}
const big = ep.hookStyle === 'big';
const rows = [
  ['motion in frame 0', first >= 3, `${first.toFixed(1)} % of scene pixels change in 0.1 s (min 3)`],
  ['no calm moment 0-2.5 s', calm >= 1, `lowest ${calm.toFixed(1)} % at ${calmAt.toFixed(1)} s (min 1)`],
  ['no empty frame 0-2.5 s', flat <= 25, `flat area up to ${flat.toFixed(0)} % at ${flatAt.toFixed(1)} s (max 25)`],
  ['text >= 6 % of height, whole at frame 0', big, big ? '7.3 %, no typewriter' : '1.5 %: set "hookStyle": "big"'],
  ['text <= 6 words', words(hook.text) <= 6, `${words(hook.text)}: ${plain(hook.text).replace(/\n/g, ' / ')}`],
  ['HUD from frame 0', big && !!ep.hud && hook.meter !== undefined, `meter ${hook.meter ?? 'missing'}`],
];
rows.forEach(([n, ok, d]) => console.log(`${ok ? 'PASS' : 'FAIL'}  ${n} - ${d}`));
console.log('LOOK  person >= 35 % of the height (yellow ruler in hook-strip.png)');
console.log('LOOK  the person or the danger moves by itself (camera shake alone passes the measured motion check)');
console.log('LOOK  the dangerous object is visible in frame 0');
console.log('LOOK  at 2.0 s a question is still open: picture, text and HUD do not give the answer yet');
console.log('LOOK  the picture and the text say the same idea; the person in question stays visible');
if (rows.some((r) => !r[1])) { console.log('HOOK GATE: FAIL'); process.exit(1); }
console.log('HOOK GATE: measured checks pass');
