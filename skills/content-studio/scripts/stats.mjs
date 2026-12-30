#!/usr/bin/env node
// Numbers of the page, counted by a script and not by an agent. Lives in <project>/content/stats.mjs, reads content/stats.csv.
// node content/stats.mjs check                     every row is usable (exit 1 = no)
// node content/stats.mjs report [platform]         last reading per video, lift against the platform's middle video, growth between readings
// insights.mjs and rivals.mjs use the exported parts.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const HERE = path.dirname(fs.realpathSync(fileURLToPath(import.meta.url)));
const FILE = path.join(HERE, 'stats.csv');
export const COLS = ['read_at', 'platform', 'video', 'posted_at', 'length_s', 'views', 'viewers', 'likes', 'comments', 'saves', 'shares', 'follows',
  'avg_watch_s', 'full_pct', 'at1_pct', 'at3_pct', 'stayed_pct', 'engaged_views', 'note'];
export const PLATFORMS = ['tiktok', 'instagram', 'youtube', 'facebook'];
const TEXT = ['read_at', 'platform', 'video', 'posted_at', 'note'];
const stop = (m) => { console.error(`STATS: ${m}`); process.exit(1); };
// local clock times without a zone: only differences matter, so read them as UTC
export const time = (s) => (/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(s) ? Date.parse(s.replace(' ', 'T') + 'Z') : NaN);
export const hours = (a, b) => (time(b) - time(a)) / 36e5;
export const median = (v) => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export function load() {
  if (!fs.existsSync(FILE)) stop('content/stats.csv is missing. Run start.sh of the content-studio skill');
  const lines = fs.readFileSync(FILE, 'utf8').split(/\r?\n/), problems = [], rows = [], seen = new Set();
  if (lines[0] !== COLS.join(',')) stop(`the first line must be: ${COLS.join(',')}`);
  lines.slice(1).forEach((l, i) => {
    if (!l.trim()) return;
    const bad = (m) => problems.push(`line ${i + 2}: ${m}`);
    const cells = l.split(','), r = Object.fromEntries(COLS.map((c, k) => [c, (cells[k] ?? '').trim()]));
    if (cells.length !== COLS.length) return bad(`has ${cells.length} cells, needs ${COLS.length} (no commas inside a note)`);
    if (!PLATFORMS.includes(r.platform)) bad(`platform "${r.platform}" is not one of ${PLATFORMS.join(', ')}`);
    if (!r.video) bad('video is empty');
    for (const c of ['read_at', 'posted_at']) if (Number.isNaN(time(r[c]))) bad(`${c} "${r[c]}" must look like 2026-12-29 16:30`);
    if (hours(r.posted_at, r.read_at) < 0) bad('was read before it was posted');
    for (const c of COLS.filter((c) => !TEXT.includes(c))) {
      if (r[c] === '') { r[c] = null; continue; }
      if (!/^\d+(\.\d+)?$/.test(r[c])) bad(`${c} "${r[c]}" is not a number (not read = leave it empty)`);
      else if (c.endsWith('_pct') && Number(r[c]) > 100) bad(`${c} is over 100`);
      r[c] = Number(r[c]);
    }
    if (r.views === null) bad('views is empty');
    const key = [r.read_at, r.platform, r.video, r.posted_at].join('|');
    if (seen.has(key)) bad('is written twice');
    seen.add(key); rows.push(r);
  });
  if (problems.length) stop('fix these rows first:\n  - ' + problems.join('\n  - '));
  return rows;
}

export const table = (head, rows) => {
  const w = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
  for (const r of [head, ...rows]) console.log(('  ' + r.map((c, i) => (i ? c.padStart(w[i]) : c.padEnd(w[i]))).join('  ')).trimEnd());
};
const show = (v, unit = '') => (v === null ? '-' : `${v}${unit}`);

function report(only) {
  const rows = load().filter((r) => !only || r.platform === only);
  if (!rows.length) stop(only ? `no rows for "${only}"` : 'content/stats.csv has no rows yet');
  for (const p of PLATFORMS) {
    const posts = new Map();   // the same video posted twice is two posts
    for (const r of rows.filter((r) => r.platform === p)) { const k = `${r.video}|${r.posted_at}`; posts.set(k, [...(posts.get(k) ?? []), r]); }
    if (!posts.size) continue;
    const series = [...posts.values()].map((v) => v.sort((a, b) => time(a.read_at) - time(b.read_at)));
    const last = series.map((v) => v.at(-1)).sort((a, b) => b.views - a.views), mid = median(last.map((r) => r.views));
    const age = (r) => hours(r.posted_at, r.read_at), oldest = Math.max(...last.map(age));
    const enough = last.length >= 4;
    console.log(`\n${p.toUpperCase()}  ${last.length} posts, middle ${mid} views${enough ? (last.length < 10 ? ', low confidence (under 10 posts)' : '') : ', no lift yet (needs 4 posts)'}`);
    table(['video', 'age h', 'views', 'lift', 'watch s', 'watch %', 'full %', 'at 3 s %', 'stayed %', 'saves+shares'], last.map((r) => [
      r.video + (age(r) < 24 ? ' *' : age(r) < oldest / 2 ? ' +' : ''), age(r).toFixed(0), `${r.views}`,
      enough && mid ? `${(r.views / mid).toFixed(1)}x` : '-', show(r.avg_watch_s),
      r.avg_watch_s !== null && r.length_s ? `${Math.round(100 * r.avg_watch_s / r.length_s)}` : '-', show(r.full_pct), show(r.at3_pct), show(r.stayed_pct),
      r.saves === null && r.shares === null ? '-' : `${(r.saves ?? 0) + (r.shares ?? 0)}`]));
    if (last.some((r) => age(r) < 24)) console.log('  * under 24 h old: do not judge it yet');
    if (last.some((r) => age(r) >= 24 && age(r) < oldest / 2)) console.log('  + less than half the age of the oldest: its views can still grow');
    const steps = series.flatMap((v) => v.slice(1).map((b, i) => [v[i], b])).filter(([a, b]) => hours(a.read_at, b.read_at) > 0);
    if (steps.length) {
      console.log('  growth between readings');
      table(['video', 'from', 'to', 'views', 'per hour'], steps.map(([a, b]) => [b.video, a.read_at.slice(5), b.read_at.slice(5), `${b.views - a.views >= 0 ? '+' : ''}${b.views - a.views}`,
        ((b.views - a.views) / hours(a.read_at, b.read_at)).toFixed(1)]));
    }
  }
}

const isMain = process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
if (isMain) {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === 'check') console.log(`ok: ${load().length} rows`);
  else if (cmd === 'report') { if (arg && !PLATFORMS.includes(arg)) stop(`platform must be ${PLATFORMS.join(', ')}`); report(arg); }
  else stop('usage: stats.mjs check | report [tiktok|instagram|youtube|facebook]');
}
