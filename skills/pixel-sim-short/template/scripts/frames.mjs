// Prints episode timing for shell scripts. usage: node scripts/frames.mjs <slug> total|sheet
//   total -> total frames ; sheet -> one frame per beat at 75 % of the beat
import fs from 'node:fs';
import {frames} from '../src/kit/durations.js';
const [slug, what = 'total'] = process.argv.slice(2);
const dir = `src/episodes/${slug}`;
const ep = JSON.parse(fs.readFileSync(`${dir}/episode.json`, 'utf8'));
const voice = fs.existsSync(`${dir}/voice.json`) ? JSON.parse(fs.readFileSync(`${dir}/voice.json`, 'utf8')) : {};
const fr = frames(ep, voice);
if (what === 'sheet') console.log(fr.map((b) => b.from + Math.floor(b.dur * 0.75)).join(' '));
else console.log(fr.reduce((s, b) => s + b.dur, 0));
