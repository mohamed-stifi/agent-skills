// Draw the frames of an episode into out/<slug>/cache/frames, all of them or only a part.
// usage: node scripts/draw.mjs <slug> [--beat id,id] [--from s] [--to s]
// exit 3: the part cannot be reused (nothing is changed on disk); the message says what to do.
import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {bundle} from '@remotion/bundler';
import {renderFrames, selectComposition} from '@remotion/renderer';
import {frames as timing} from '../src/kit/durations.js';
import {guardFrames, nameFrames, partFrames, sameTiming} from './parts.mjs';

const {values, positionals: [slug]} = parseArgs({allowPositionals: true, options: {from: {type: 'string'}, to: {type: 'string'}, beat: {type: 'string'}}});
const stop = (m) => { console.error(`PART: ${m}`); process.exit(3); };
const ep = JSON.parse(fs.readFileSync(`src/episodes/${slug}/episode.json`, 'utf8'));
const vf = `src/episodes/${slug}/voice.json`, beats = timing(ep, fs.existsSync(vf) ? JSON.parse(fs.readFileSync(vf, 'utf8')) : {});
const total = beats.reduce((a, b) => a + b.dur, 0), all = Array.from({length: total}, (_, f) => f);
const cache = path.resolve(`out/${slug}/cache`), dir = `${cache}/frames`, tmp = `${cache}/new`, stateFile = `${cache}/state.json`;
const file = (d, f) => `${d}/${String(f).padStart(5, '0')}.png`;

let draw = all, guard = [];
const wantsPart = Object.keys(values).length > 0;
if (wantsPart) {
  if (!fs.existsSync(stateFile)) stop('no saved frames yet: run the full render once');
  if (!sameTiming(JSON.parse(fs.readFileSync(stateFile, 'utf8')).beats, beats)) stop('the length of a beat changed, so later frames move: run the full render');
  try { draw = partFrames(beats, values); } catch (e) { stop(e.message); }
  guard = guardFrames(beats, draw);
}
fs.rmSync(tmp, {recursive: true, force: true}); fs.mkdirSync(tmp, {recursive: true});
const t0 = Date.now(), isDraw = new Set(draw), leaks = [];
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const composition = await selectComposition({serveUrl, id: slug});
await renderFrames({
  serveUrl, composition, inputProps: {}, outputDir: null, imageFormat: 'png', muted: true, logLevel: 'error',
  frames: [...draw, ...guard].sort((a, b) => a - b), concurrency: Number(process.env.CONCURRENCY) || null,
  onStart: () => undefined, onFrameUpdate: () => undefined,
  onFrameBuffer: (png, f) => { if (isDraw.has(f)) fs.writeFileSync(file(tmp, f), png); else if (!png.equals(fs.readFileSync(file(dir, f)))) leaks.push(f); },
});
fs.rmSync(serveUrl, {recursive: true, force: true});
if (leaks.length) {
  fs.rmSync(tmp, {recursive: true, force: true});
  stop(`the change also touches: ${nameFrames(beats, leaks).join(', ')}. Add these beats, or run the full render. The video was not changed.`);
}
if (wantsPart) { for (const f of draw) fs.renameSync(file(tmp, f), file(dir, f)); fs.rmSync(tmp, {recursive: true}); }
else { fs.rmSync(dir, {recursive: true, force: true}); fs.renameSync(tmp, dir); }
fs.writeFileSync(stateFile, JSON.stringify({beats}));
console.log(`drew ${draw.length} of ${total} frames${guard.length ? ` + compared ${guard.length} others (same)` : ''} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exit(0);
