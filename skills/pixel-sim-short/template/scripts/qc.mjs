// Checks on the final MP4. usage: node scripts/qc.mjs <slug>
import fs from 'node:fs';
import {execFileSync, spawnSync} from 'node:child_process';
import {BIG_CAPTION, letterPx, strokePx} from '../src/kit/textsize.js';
const slug = process.argv[2], dir = `out/${slug}`, mp4 = `${dir}/${slug}.mp4`;
const ep = JSON.parse(fs.readFileSync(`src/episodes/${slug}/episode.json`, 'utf8'));
const [lo, hi] = ep.target ?? [0, 75]; // without a target a short video is only a check.mjs warning
const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', mp4]));
const v = probe.streams.find((s) => s.codec_type === 'video'), a = probe.streams.find((s) => s.codec_type === 'audio');
const log = spawnSync('ffmpeg', ['-hide_banner', '-i', mp4, '-af', 'ebur128=peak=true', '-vn', '-f', 'null', '-'], {encoding: 'utf8'}).stderr;
const sum = log.slice(log.lastIndexOf('Summary:'));
const lufs = parseFloat(sum.match(/I:\s+(-?[\d.]+)/)?.[1]), peak = parseFloat(sum.match(/Peak:\s+(-?[\d.]+)/)?.[1]);
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', mp4, '-frames:v', '1', `${dir}/frame0.png`]);
const luma = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', `${dir}/frame0.png`, '-vf', 'scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'])[0];
const sec = parseFloat(probe.format.duration);
const scale = ep.textStyle === 'big' ? BIG_CAPTION.scale : 1, letters = letterPx(scale), stroke = strokePx(scale);
const rows = [
  ['duration', sec >= lo && sec <= hi, `${sec.toFixed(1)} s (${lo}-${hi})`],
  ['size', v.width === 1080 && v.height === 1920, `${v.width}x${v.height} ${v.r_frame_rate}`],
  ['loudness', !!a && Math.abs(lufs + 14) <= 2, `${lufs} LUFS (-14 +/- 2)`],
  ['true peak', peak <= -0.5, `${peak} dBTP (max -0.5)`],
  ['frame 0 not black', luma > 20, `mean brightness ${luma}/255 -> look at ${dir}/frame0.png`],
  ['cover + post.txt', fs.existsSync(`${dir}/cover.png`) && fs.existsSync(`${dir}/post.txt`), 'exist'],
];
// older small-text episodes are only told; an episode that asks for big text must have it
if (ep.textStyle === 'big') rows.push(['caption size', letters >= 56 && stroke >= 8, `letters ${letters} px, strokes ${stroke} px (min 56 and 8)`]);
else console.log(`NOTE  captions are small (letters ${letters} px, strokes ${stroke} px): set "textStyle": "big"`);
rows.forEach(([n, ok, d]) => console.log(`${ok ? 'PASS' : 'FAIL'}  ${n} - ${d}`));
if (rows.some((r) => !r[1])) { console.log('QC: FAIL'); process.exit(1); }
console.log('QC: PASS');
