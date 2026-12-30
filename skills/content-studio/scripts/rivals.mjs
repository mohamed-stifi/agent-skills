#!/usr/bin/env node
// Public numbers of similar pages, free and without a login (yt-dlp). Lives in <project>/content/, writes content/rivals.json.
// node content/rivals.mjs scan <page url>...   last videos of each page (TikTok profile, or YouTube channel /videos)
// node content/rivals.mjs report               strongest and weakest videos of each page against its own middle
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {HERE, median, table} from './stats.mjs';

const FILE = path.join(HERE, 'rivals.json');
const LAST = 40, SETTLED_DAYS = 7, MIN_VIDEOS = 10, OUTLIER = 3, FLOP = 0.3;
const stop = (m) => { console.error(`RIVALS: ${m}`); process.exit(1); };
const read = () => (fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {pages: []});
const PAGE = /^https:\/\/www\.(tiktok\.com\/(@[\w.-]+)|youtube\.com\/(@[\w.-]+)\/(videos|shorts))\/?$/;

function scan(urls) {
  const wrong = urls.filter((u) => !PAGE.test(u));
  if (!urls.length || wrong.length) stop(`give page addresses like https://www.tiktok.com/@name or https://www.youtube.com/@name/videos${wrong.length ? `, not: ${wrong.join(' ')}` : ''}`);
  const data = read(); let failed = 0;
  for (const url of urls) {
    const m = PAGE.exec(url), handle = m[2] ?? m[3], platform = m[2] ? 'tiktok' : 'youtube';
    let raw;
    try {
      raw = JSON.parse(execFileSync(process.env.YTDLP ?? 'yt-dlp', ['--no-cache-dir', '--socket-timeout', '15', '--flat-playlist', '--playlist-end', String(LAST), '-J', '--', url],
        {encoding: 'utf8', maxBuffer: 64e6, timeout: 90000, stdio: ['ignore', 'pipe', 'pipe']}));
    } catch (e) { console.error(`NOT READ ${handle}: ${String(e.stderr || e.message).trim().split('\n').at(-1).slice(0, 200)}`); failed++; continue; }
    const now = Date.now(), videos = (raw.entries ?? []).filter((e) => e && Number.isFinite(e.view_count)).map((e) => ({
      id: String(e.id), url: e.url ?? e.webpage_url ?? '', title: String(e.title ?? '').replace(/\s+/g, ' ').slice(0, 140), views: e.view_count,
      posted: e.timestamp ? new Date(e.timestamp * 1000).toISOString().slice(0, 10) : null, days: e.timestamp ? Math.floor((now - e.timestamp * 1000) / 864e5) : null,
      length_s: e.duration ?? null, comments: e.comment_count ?? null}));
    if (!videos.length) { console.error(`NOT READ ${handle}: the page shows no view counts${platform === 'youtube' ? ' (Shorts lists have none)' : ''}`); failed++; continue; }
    // a list without dates (YouTube) can hide a new video: it counts in the middle, but is never called a flop
    // new videos still grow: they would pull the middle down, and look like failures
    const settled = videos.filter((v) => v.days === null || v.days >= SETTLED_DAYS), middle = settled.length >= MIN_VIDEOS ? median(settled.map((v) => v.views)) : null;
    for (const v of videos) {
      v.lift = middle ? Number((v.views / middle).toFixed(v.views < middle ? 2 : 1)) : null;
      v.mark = !middle ? null : v.views >= OUTLIER * middle ? 'outlier' : !settled.includes(v) ? 'new' : v.days !== null && v.views <= FLOP * middle ? 'flop' : null;
    }
    const recent = settled.slice(0, 10), tiring = middle && settled.length >= 20 ? Math.round(10 * median(recent.map((v) => v.views)) / middle) / 10 : null;
    data.pages = [...data.pages.filter((p) => !(p.handle === handle && p.platform === platform)), {handle, platform, url, read_at: new Date(now).toISOString().slice(0, 10), middle, recent_against_middle: tiring, videos}];
    fs.writeFileSync(FILE, JSON.stringify(data, null, 1) + '\n');
    console.log(`ok ${handle}: ${videos.length} videos`);
  }
  if (failed === urls.length) process.exit(1);
}

function report() {
  const {pages} = read();
  if (!pages.length) stop('no pages yet: rivals.mjs scan <page url>');
  for (const p of pages) {
    console.log(`\n${p.handle} (${p.platform}, read ${p.read_at})  ${p.videos.length} videos, middle ${p.middle || (p.middle === 0 ? '0: too few views to compare' : 'unknown: under 10 videos older than a week')}`);
    if (!p.middle) continue;
    if (p.recent_against_middle !== null) console.log(`  newest 10 against the page's middle: ${p.recent_against_middle}x${p.recent_against_middle < 0.5 ? ' - the format is tiring' : ''}`);
    const pick = [...p.videos.filter((v) => v.mark === 'outlier').sort((a, b) => b.views - a.views).slice(0, 5), ...p.videos.filter((v) => v.mark === 'flop').sort((a, b) => a.views - b.views).slice(0, 3)];
    if (pick.length) table(['kind', 'id', 'views', 'lift', 'posted', 'length s', 'comments/1000', 'title'], pick.map((v) => [v.mark, v.id, `${v.views}`, `${v.lift}x`, v.posted ?? '-', `${v.length_s ?? '-'}`, v.comments === null || !v.views ? '-' : (1000 * v.comments / v.views).toFixed(1), v.title.slice(0, 70)]));
    else console.log('  no video stands out');
  }
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'scan') scan(args);
else if (cmd === 'report') report();
else stop('usage: rivals.mjs scan <page url>... | report');
