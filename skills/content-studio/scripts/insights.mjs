#!/usr/bin/env node
// Why the numbers are like this, and what to try. Counts and checks; an agent or a person writes the reasons. Lives in <project>/content/.
// node content/insights.mjs facts [video|platform]       what the numbers show: each video on each platform, where it is uneven, signals, patterns
// node content/insights.mjs check                        insights.json: every reason points to a real number, every hypothesis can fail (exit 1 = no)
// node content/insights.mjs dashboard [video|platform]   content/dashboard.html: the facts, the rivals and the checked insights on one page
import fs from 'node:fs';
import path from 'node:path';
import {HERE, COLS, PLATFORMS, hours, median, table, load, time} from './stats.mjs';

const file = (n) => path.join(HERE, n);
const stop = (m) => { console.error(`INSIGHTS: ${m}`); process.exit(1); };
const readJson = (n, empty) => {
  if (!fs.existsSync(file(n))) return empty;
  try { return JSON.parse(fs.readFileSync(file(n), 'utf8')); } catch (e) { return stop(`content/${n} is not valid JSON: ${e.message}`); }
};
const round = (v) => (v < 1 ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10);
const per1000 = (n, views) => (n === null || !views ? null : round(1000 * n / views));

// ---- the facts ----
const SETTLED_H = 24, HIGH = 1.3, LOW = 0.7, UNEVEN = 2, CEILING = 1.25, MIN_POSTS = 4, MIN_COUNT = 10, APART = 1.2;
// signal: [name on the page, value, the count behind it when it is a rate of few events]
const SIGNALS = {
  watch_pct: ['watched, % of length', (r) => (r.avg_watch_s === null || !r.length_s ? null : round(100 * r.avg_watch_s / r.length_s))],
  full_pct: ['watched to the end %', (r) => r.full_pct],
  at1_pct: ['still there at 1 s %', (r) => r.at1_pct],
  at3_pct: ['still there at 3 s %', (r) => r.at3_pct],
  stayed_pct: ['stayed to watch %', (r) => r.stayed_pct],
  engaged_pct: ['engaged views %', (r) => (r.engaged_views === null || !r.views ? null : round(100 * r.engaged_views / r.views))],
  sends_per_1000: ['saves + shares per 1000', (r) => (r.saves === null && r.shares === null ? null : per1000((r.saves ?? 0) + (r.shares ?? 0), r.views)), (r) => (r.saves ?? 0) + (r.shares ?? 0)],
  likes_per_1000: ['likes per 1000', (r) => per1000(r.likes, r.views), (r) => r.likes],
  comments_per_1000: ['comments per 1000', (r) => per1000(r.comments, r.views), (r) => r.comments],
};
const METRICS = [...Object.keys(SIGNALS), 'lift', ...COLS.slice(5, -1)];

// One post per video and platform (posted twice: the one with more views), last reading not later than `until`.
function state(rows, until = null) {
  const platforms = {};
  for (const p of PLATFORMS) {
    const last = new Map();
    for (const r of rows) {
      if (r.platform !== p || (until && time(r.read_at) > time(until))) continue;
      const k = `${r.video}|${r.posted_at}`;
      if (!last.has(k) || time(last.get(k).read_at) < time(r.read_at)) last.set(k, r);
    }
    if (!last.size) continue;
    const all = [...last.values()], mid = median(all.map((r) => r.views)), best = new Map();
    for (const r of all) if (!best.has(r.video) || best.get(r.video).views < r.views) best.set(r.video, r);
    const posts = [...best.values()].map((r) => ({...r, age: hours(r.posted_at, r.read_at), settled: hours(r.posted_at, r.read_at) >= SETTLED_H,
      lift: all.length >= MIN_POSTS && mid ? round(r.views / mid) : null, exact: all.length >= MIN_POSTS && mid ? r.views / mid : null,
      signals: Object.fromEntries(Object.entries(SIGNALS).map(([k, [, f]]) => [k, f(r)]))}));
    const mids = {};
    for (const k of Object.keys(SIGNALS)) {
      // the first hours show a small first audience: use them only when there is nothing else
      const have = posts.filter((x) => x.signals[k] !== null), old = have.filter((x) => x.settled), v = (old.length >= 3 ? old : have).map((x) => x.signals[k]); mids[k] = v.length >= 3 ? median(v) : null; }
    for (const x of posts) x.against = Object.fromEntries(Object.keys(SIGNALS).map((k) => {
      // 2 likes against 4 is noise: compare only when there are 10 events, or there should have been 10
      const count = SIGNALS[k][2], few = count && Math.max(count(x) ?? 0, (mids[k] ?? 0) * x.views / 1000) < MIN_COUNT;
      return [k, x.signals[k] === null || !mids[k] || few ? null : x.signals[k] / mids[k]];
    }));
    platforms[p] = {mid, posts, mids, n: all.length};
  }
  return platforms;
}

const videosOf = (st) => [...new Set(Object.values(st).flatMap((p) => p.posts.map((x) => x.video)))].sort();
const postOf = (st, p, v) => st[p]?.posts.find((x) => x.video === v);

// The same film on several platforms: is the film the problem, or the place?
function verdict(st, v) {
  const posts = Object.keys(st).map((p) => ({p, x: postOf(st, p, v)})).filter(({x}) => x), ready = posts.filter(({x}) => x.settled && x.exact !== null).sort((a, b) => b.x.exact - a.x.exact);
  const wait = posts.filter(({x}) => !x.settled).map(({p}) => p);
  if (ready.length < 2) return {kind: 'wait', text: `needs 2 platforms with ${SETTLED_H} h and ${MIN_POSTS} posts`, wait};
  const hi = ready[0], lo = ready.at(-1), name = ({p, x}) => `${p} ${x.lift}x`;
  if (lo.x.exact >= HIGH) return {kind: 'strong', text: `strong everywhere (${ready.map(name).join(', ')}): the subject or the film carries it`, wait};
  if (hi.x.exact <= LOW) return {kind: 'weak', text: `weak everywhere (${ready.map(name).join(', ')}): look at the subject and the film, not at the platforms`, wait};
  if (hi.x.exact / lo.x.exact >= UNEVEN) return {kind: 'uneven', hi: hi.p, lo: lo.p, text: `uneven: ${name(hi)}, ${name(lo)}. The film is the same, so look at what differs on ${lo.p}`, wait};
  return {kind: 'even', text: `about the same everywhere (${ready.map(name).join(', ')})`, wait};
}

const ceiling = (st, p) => {
  const v = (st[p]?.posts ?? []).filter((x) => x.settled).map((x) => x.views);
  return v.length >= MIN_POSTS && Math.max(...v) / Math.min(...v) <= CEILING ? [Math.min(...v), Math.max(...v)] : null;
};

// Traits come from videos.json. A video's score is its middle lift over the platforms, so one platform cannot decide alone.
function patterns(st) {
  const info = readJson('videos.json', {}), groups = new Map(), scores = new Map();
  for (const v of videosOf(st)) {
    const l = Object.keys(st).map((p) => postOf(st, p, v)).filter((x) => x?.settled && x.exact !== null).map((x) => x.exact);
    if (l.length) scores.set(v, median(l));
  }
  for (const key of new Set([...scores.keys()].flatMap((v) => Object.keys(info[v]?.traits ?? {})))) {
    const by = new Map();
    for (const v of scores.keys()) { const t = info[v]?.traits?.[key]; if (['string', 'number', 'boolean'].includes(typeof t) && t !== '') by.set(String(t), [...(by.get(String(t)) ?? []), v]); }
    if (by.size < 2) continue;
    const vals = [...by].map(([value, vs]) => ({value, videos: vs, score: median(vs.map((v) => scores.get(v)))})).sort((a, b) => b.score - a.score);
    const split = vals.map((x) => x.videos.join('+')).sort().join('|');
    const a = vals[0], b = vals.at(-1), apart = Math.min(...a.videos.map((v) => scores.get(v))) > Math.max(...b.videos.map((v) => scores.get(v)));
    const level = a.videos.length >= 3 && b.videos.length >= 3 && apart && a.score / b.score >= HIGH ? 'pattern' : 'hint';
    const g = groups.get(split);
    if (g) g.keys.push(`${key}: ${vals.map((x) => x.value).join(' / ')}`);
    else groups.set(split, {keys: [`${key}: ${vals.map((x) => x.value).join(' / ')}`], vals, level, ratio: b.score ? a.score / b.score : Infinity});
  }
  const all = [...groups.values()].sort((a, b) => b.ratio - a.ratio);
  return {list: all.filter((g) => g.ratio >= APART), same: all.filter((g) => g.ratio < APART).flatMap((g) => g.keys.map((k) => k.split(':')[0])), missing: videosOf(st).filter((v) => !Object.keys(info[v]?.traits ?? {}).length)};
}

function scope(st, arg) {
  if (!Object.keys(st).length) stop('content/stats.csv has no rows yet: read the numbers first');
  if (!arg) return {videos: videosOf(st), platforms: Object.keys(st)};
  if (PLATFORMS.includes(arg)) return st[arg] ? {platform: arg, videos: videosOf({[arg]: st[arg]}), platforms: [arg]} : stop(`no numbers for ${arg} yet`);
  if (!videosOf(st).includes(arg)) stop(`no numbers for "${arg}". Videos: ${videosOf(st).join(', ')}`);
  return {video: arg, videos: [arg], platforms: Object.keys(st).filter((p) => postOf(st, p, arg))};
}
const cell = (x) => (x ? `${x.views}${x.lift === null ? '' : ` ${x.lift}x`}${x.settled ? '' : ' *'}` : '-');
const mark = (a) => (a === null ? '' : a <= 0.8 ? ' LOW' : a >= 1.2 ? ' HIGH' : '');

function facts(arg) {
  const st = state(load()), s = scope(st, arg);
  console.log('EACH VIDEO ON EACH PLATFORM  views, lift against the platform\'s middle video, * under 24 h');
  table(['video', ...s.platforms], s.videos.map((v) => [v, ...s.platforms.map((p) => cell(postOf(st, p, v)))]));
  if (!s.platform) {
    console.log('\nTHE SAME FILM, DIFFERENT PLATFORMS');
    for (const v of s.videos) { const r = verdict(st, v); console.log(`  ${v}: ${r.text}${r.wait.length ? ` [still young: ${r.wait.join(', ')}]` : ''}`); }
  }
  console.log('\nSIGNALS  value, LOW or HIGH = 20% from the middle of the same platform');
  for (const p of s.platforms) {
    const keys = Object.keys(SIGNALS).filter((k) => st[p].posts.some((x) => s.videos.includes(x.video) && x.signals[k] !== null));
    if (!keys.length) { console.log(`\n  ${p}: only views were read`); continue; }
    console.log(`\n  ${p}`);
    table(['video', 'posted', ...keys], s.videos.map((v) => postOf(st, p, v)).filter(Boolean).map((x) => [x.video, x.posted_at.slice(5),
      ...keys.map((k) => (x.signals[k] === null ? '-' : `${x.signals[k]}${mark(x.against[k])}`))]));
  }
  for (const p of s.platforms) { const c = ceiling(st, p); if (c) console.log(`\nCEILING  ${p}: every video stops between ${c[0]} and ${c[1]} views, good or bad. The film alone does not explain it`); }
  if (s.video || s.platform) return;
  const {list, same, missing} = patterns(st);
  console.log('\nPATTERNS  middle lift of the videos with each trait. "hint" = under 3 videos on a side, or the sides overlap: an idea to test, not a rule');
  if (same.length) console.log(`  no difference yet: ${same.join(', ')}`);
  if (!list.length && !same.length) console.log('  none: videos.json needs the same trait with two different values');
  for (const g of list) {
    console.log(`  [${g.level}] ${g.keys.join('  =  ')}`);
    for (const x of g.vals) console.log(`      ${x.value}: ${round(x.score)}x (${x.videos.join(', ')})`);
    if (g.keys.length > 1) console.log('      these traits always came together: the numbers cannot say which one matters');
  }
  if (missing.length) console.log(`  no traits written for: ${missing.join(', ')}`);
}

// ---- the insights ----
const KINDS = ['measured', 'likely', 'unknown'], AREAS = ['video', 'method', 'platform'], STATUS = ['proposed', 'running', 'held', 'failed'];
function evidenceError(ref, st, rivals) {
  let m = /^rival\/(@[^/]+)\/([^/]+)\/(views|lift)=([\d.]+)$/.exec(ref);
  if (m) {
    const v = rivals.pages?.find((p) => p.handle === m[1])?.videos.find((x) => String(x.id) === m[2]);
    if (!v) return 'is not in rivals.json';
    return Number(m[4]) === v[m[3]] ? null : `rivals.json says ${v[m[3]]}`;
  }
  m = /^([a-z]+)\/(.+)\/([a-z0-9_]+)=([\d.]+)$/.exec(ref);
  if (!m) return 'must look like tiktok/001/at3_pct=30 or rival/@page/ID/views=5000';
  const x = postOf(st, m[1], m[2]);
  if (!x) return 'no such video on that platform';
  if (!METRICS.includes(m[3])) return `"${m[3]}" is not a number we read (${METRICS.join(', ')})`;
  const real = m[3] in x.signals ? x.signals[m[3]] : x[m[3]];
  if (real === null) return `${m[3]} was not read`;
  return Number(m[4]) === real ? null : `the numbers say ${real}`;
}

function insightProblems(data, rows) {
  const problems = [], bad = (w, m) => problems.push(`${w}: ${m}`), said = (v) => typeof v === 'string' && v.trim().length > 0;
  for (const k of ['findings', 'changes', 'hypotheses']) if (!Array.isArray(data[k])) bad(k, 'is missing (a list)');
  if (Number.isNaN(time(data.read_at ?? ''))) bad('read_at', 'must be the time of the reading that was explained, like 2026-12-29 16:30');
  if (problems.length) return problems;
  const st = state(rows, data.read_at), rivals = readJson('rivals.json', {}), ids = new Set();
  if (!Object.keys(st).length) return [`read_at: no numbers were read before ${data.read_at}`];
  if (!data.findings.length) bad('findings', 'is empty');
  data.findings.forEach((f, i) => {
    if (!f || typeof f !== 'object') return bad(`finding ${i + 1}`, 'is empty');
    const w = `finding ${f.id ?? i + 1}`;
    if (f.evidence !== undefined && !Array.isArray(f.evidence)) return bad(w, 'evidence must be a list');
    const ev = f.evidence ?? [];
    if (!said(f.id)) bad(w, 'needs an id'); else if (ids.has(f.id)) bad(w, 'the id is used twice'); else ids.add(f.id);
    if (!said(f.what)) bad(w, 'what is empty');
    if (!KINDS.includes(f.kind)) bad(w, `kind must be ${KINDS.join(', ')}`);
    if (f.kind !== 'unknown' && !ev.length) bad(w, 'needs evidence. No number for it: kind "unknown"');
    if (f.kind !== 'measured' && !said(f.check)) bad(w, 'is not measured: "check" says how we will know');
    for (const e of ev) { const m = evidenceError(e, st, rivals); if (m) bad(w, `evidence "${e}": ${m}`); }
  });
  const known = (w, from) => { if (!Array.isArray(from) || !from.length) bad(w, '"from" must name the findings it comes from'); else for (const f of from) if (!ids.has(f)) bad(w, `finding "${f}" does not exist`); };
  if (data.changes.length > 5) bad('changes', 'more than 5: keep the ones that matter');
  data.changes.forEach((c, i) => {
    const w = `change ${i + 1}`;
    if (!c || typeof c !== 'object') return bad(w, 'is empty');
    if (!AREAS.includes(c.where)) bad(w, `where must be ${AREAS.join(', ')}`);
    if (c.where === 'platform' && !PLATFORMS.includes(c.platform)) bad(w, 'names no platform');
    for (const k of ['now', 'then']) if (!said(c[k])) bad(w, `${k} is empty`);
    known(w, c.from);
  });
  if (!data.hypotheses.length || data.hypotheses.length > 3) bad('hypotheses', 'give 1 to 3');
  if (data.hypotheses.filter((h) => h?.next === true).length !== 1) bad('hypotheses', 'exactly one has "next": true, the one to test first');
  data.hypotheses.forEach((h, i) => {
    if (!h || typeof h !== 'object') return bad(`hypothesis ${i + 1}`, 'is empty');
    const w = `hypothesis ${h.id ?? i + 1}`;
    for (const k of ['id', 'believe', 'change_one', 'keep_same']) if (!said(h[k])) bad(w, `${k} is empty`);
    if (!METRICS.includes(h.metric)) bad(w, `metric must be one of ${METRICS.join(', ')}`);
    if (!Array.isArray(h.platforms) || !h.platforms.length || h.platforms.some((p) => !PLATFORMS.includes(p))) bad(w, 'platforms must name where it is read');
    for (const k of ['wins_if', 'wrong_if']) if (!said(h[k]) || !/\d/.test(h[k])) bad(w, `${k} needs a number, decided before posting`);
    if (!Number.isInteger(h.videos) || h.videos < 3) bad(w, 'videos: at least 3 before it is a rule');
    if (!STATUS.includes(h.status)) bad(w, `status must be ${STATUS.join(', ')}`);
    known(w, h.from);
  });
  return problems;
}

function check() {
  if (!fs.existsSync(file('insights.json'))) stop('content/insights.json is missing');
  const d = readJson('insights.json'), rows = load(), problems = insightProblems(d, rows);
  if (problems.length) stop('fix these first:\n  - ' + problems.join('\n  - '));
  console.log(`ok: ${d.findings.length} findings, ${d.changes.length} changes, ${d.hypotheses.length} hypotheses`);
}

// ---- the page ----
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// the user's own words: a line with Arabic or Hebrew letters runs right to left, also when it starts with an English name
const said = (s, tag = 'span') => `<${tag} dir="${/[\u0590-\u08ff]/.test(s ?? '') ? 'rtl' : 'ltr'}">${esc(s)}</${tag}>`;
const link = (u, t) => (/^https:\/\//.test(u ?? '') ? `<a href="${esc(u)}">${esc(t)}</a>` : esc(t));
// blue = above the middle, red = under, grey = the middle; the number is always written too
const tint = (a) => { if (a === null || a === undefined) return ''; const s = Math.max(-1, Math.min(1, Math.log2(Math.max(a, 0.01)) / 2)); return ` style="background:color-mix(in srgb,var(${s >= 0 ? '--up' : '--down'}) ${Math.round(Math.abs(s) * 50)}%,var(--mid))"`; };
const CSS = `:root{color-scheme:light dark;--bg:#f6f6f4;--card:#fff;--ink:#191919;--soft:#666;--line:#e2e2df;--mid:#efefef;--up:#257de0;--down:#ec4647}
@media(prefers-color-scheme:dark){:root{--bg:#111;--card:#191919;--ink:#efefef;--soft:#9c9c9c;--line:#333;--mid:#383838;--up:#338ced;--down:#eb6263}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,sans-serif}main{max-width:1080px;margin:auto;padding:28px 18px 60px}
h1{font-size:26px;margin:0}h2{font-size:19px;margin:36px 0 4px}h3{font-size:15px;margin:18px 0 6px;text-transform:capitalize}p{margin:4px 0 12px}.soft{color:var(--soft);font-size:14px}
.row{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-top:18px}.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:14px 16px}
.card b.big{display:block;font-size:28px;line-height:1.2;font-variant-numeric:tabular-nums}.scroll{overflow-x:auto;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px}
table{border-collapse:separate;border-spacing:2px;width:100%;font-size:14px;font-variant-numeric:tabular-nums}th{text-align:start;font-weight:600;color:var(--soft);padding:6px 8px}td{padding:7px 8px;border-radius:4px;vertical-align:top}
td small{color:inherit;opacity:.85}.list{display:grid;gap:10px}.tag{display:inline-block;border:1px solid var(--line);border-radius:99px;padding:0 9px;font-size:13px;color:var(--soft);margin-inline-end:6px}.first{border:2px solid var(--up)}.card>p{font-weight:600;margin:6px 0}
code{font-size:12.5px;color:var(--soft);overflow-wrap:anywhere}dl{margin:8px 0 0;display:grid;grid-template-columns:auto 1fr;gap:3px 12px;font-size:15px}dt{color:var(--soft)}dd{margin:0}a{color:inherit}`;

function dashboard(arg) {
  const rows = load(), st = state(rows), s = scope(st, arg), info = readJson('videos.json', {}), rivals = readJson('rivals.json', {});
  const newest = rows.map((r) => r.read_at).sort().at(-1), name = (v) => (info[v]?.title ? `${v} · ${info[v].title}` : v);
  const td = (x) => (x ? `<td${tint(x.exact)}>${x.views.toLocaleString('en')}${x.lift === null ? '' : ` <small>${x.lift}x</small>`}${x.settled ? '' : ' *'}</td>` : '<td>-</td>');
  const out = [`<h1>${esc(s.video ? name(s.video) : s.platform ?? 'All platforms')}</h1><p class="soft">Last reading: ${esc(newest)}. Lift = views against the middle video of the same platform. * = under 24 h, do not judge yet.</p>`];
  out.push('<div class="row">' + s.platforms.map((p) => {
    const c = ceiling(st, p), x = s.video && postOf(st, p, s.video);
    return `<div class="card"><span class="soft">${p}</span><b class="big">${(x ? x.views : Math.round(st[p].mid)).toLocaleString('en')}</b><span class="soft">${x ? `views, middle is ${Math.round(st[p].mid).toLocaleString('en')}` : `views, middle of ${st[p].n} posts`}${c ? `<br>Ceiling: all between ${c[0]} and ${c[1]}` : ''}</span></div>`;
  }).join('') + '</div>');
  if (!s.video) out.push(`<h2>Each video on each platform</h2><p class="soft">Blue is above that platform's middle, red is under, grey is the middle.</p><div class="scroll"><table><tr><th>Video</th>${s.platforms.map((p) => `<th>${p}</th>`).join('')}</tr>${s.videos.map((v) => `<tr><th dir="auto">${esc(name(v))}</th>${s.platforms.map((p) => td(postOf(st, p, v))).join('')}</tr>`).join('')}</table></div>`);
  if (fs.existsSync(file('insights.json'))) {
    const d = readJson('insights.json'), problems = insightProblems(d, rows);
    if (problems.length) stop('insights.json does not pass, so it is not shown:\n  - ' + problems.join('\n  - '));
    const about = (ev) => (ev ?? []).some((e) => s.videos.includes(e.split('/').slice(1, -1).join('/')) && s.platforms.includes(e.split('/')[0]));
    const shown = arg ? d.findings.filter((f) => about(f.evidence)) : d.findings, ids = new Set(shown.map((f) => f.id)), from = (x) => !arg || x.from.some((f) => ids.has(f));
    out.push(`<h2>Why</h2>${d.read_at < newest ? `<p class="soft">Written for the reading of ${esc(d.read_at)}. There are newer numbers.</p>` : ''}<div class="list">${shown.map((f) => `<div class="card"><span class="tag">${f.kind}</span>${said(f.what, 'p')}${f.check ? `<div class="soft">How we will know${said(f.check, 'p')}</div>` : ''}<div><code dir="ltr">${(f.evidence ?? []).map(esc).join(' · ')}</code></div></div>`).join('') || '<p class="soft">Nothing written about this one.</p>'}</div>`);
    const ch = d.changes.filter(from), hy = d.hypotheses.filter(from).sort((a, b) => (b.next === true) - (a.next === true));
    if (ch.length) out.push(`<h2>What to change</h2><div class="scroll"><table><tr><th>Where</th><th>Now</th><th>Change to</th></tr>${ch.map((c) => `<tr><th>${esc(c.platform ?? c.where)}</th>${said(c.now, 'td')}${said(c.then, 'td')}</tr>`).join('')}</table></div>`);
    if (hy.length) out.push(`<h2>What to test</h2><div class="list">${hy.map((h) => `<div class="card${h.next ? ' first' : ''}"><span class="tag">${h.next ? 'first' : 'later'}</span><span class="tag">${h.status}</span>${said(h.believe, 'p')}<dl><dt>Change only</dt>${said(h.change_one, 'dd')}<dt>Keep the same</dt>${said(h.keep_same, 'dd')}<dt>Read</dt><dd>${esc(h.metric)} on ${h.platforms.join(', ')}, ${h.videos} videos</dd><dt>True if</dt>${said(h.wins_if, 'dd')}<dt>Wrong if</dt>${said(h.wrong_if, 'dd')}</dl></div>`).join('')}</div>`);
  }
  if (!s.platform) out.push(`<h2>The same film, different platforms</h2><div class="card">${s.videos.map((v) => { const r = verdict(st, v); return `<p><b>${esc(v)}</b> ${esc(r.text)}${r.wait.length ? ` <span class="soft">Still young: ${r.wait.join(', ')}.</span>` : ''}</p>`; }).join('')}</div>`);
  out.push('<h2>What people did</h2><p class="soft">Each number is coloured against the middle of its own platform. No colour: too few numbers to compare.</p>');
  for (const p of s.platforms) {
    const posts = s.videos.map((v) => postOf(st, p, v)).filter(Boolean), keys = Object.keys(SIGNALS).filter((k) => posts.some((x) => x.signals[k] !== null));
    out.push(`<h3>${p}</h3>` + (keys.length ? `<div class="scroll"><table><tr><th>Video</th>${keys.map((k) => `<th>${SIGNALS[k][0]}</th>`).join('')}</tr>${posts.map((x) => `<tr><th>${esc(x.video)}</th>${keys.map((k) => `<td${tint(x.against[k])}>${x.signals[k] ?? '-'}</td>`).join('')}</tr>`).join('')}</table></div>` : '<p class="soft">Only views were read.</p>'));
  }
  if (!arg) {
    const {list, same} = patterns(st);
    if (list.length || same.length) out.push(`<h2>Patterns in our videos</h2><p class="soft">"hint" is an idea to test. "pattern" has 3 or more videos on each side that do not overlap.${same.length ? ` No difference yet: ${esc(same.join(', '))}.` : ''}</p><div class="list">${list.slice(0, 6).map((g) => `<div class="card"><span class="tag">${g.level}</span><b dir="auto">${esc(g.keys.join('  =  '))}</b><br>${g.vals.map((x) => `${esc(x.value)}: ${round(x.score)}x <span class="soft">(${esc(x.videos.join(', '))})</span>`).join('<br>')}${g.keys.length > 1 ? '<br><span class="soft">These always came together: the numbers cannot say which one matters.</span>' : ''}</div>`).join('')}</div>`);
  }
  if (rivals.pages?.length && !s.video) out.push(`<h2>Other pages</h2><p class="soft">Public numbers. Lift is against each page's own middle video.</p><div class="scroll"><table><tr><th>Page</th><th>Middle views</th><th>Strongest videos</th></tr>${rivals.pages.map((p) => `<tr><th>${esc(p.handle)}<br><small>${esc(p.read_at)}</small></th><td>${p.middle ? p.middle.toLocaleString('en') : '-'}</td><td>${p.videos.filter((v) => v.mark === 'outlier').sort((a, b) => b.lift - a.lift).slice(0, 3).map((v) => `${v.lift}x ${link(v.url, v.title)}`).join('<br>') || '-'}</td></tr>`).join('')}</table></div>`);
  fs.writeFileSync(file('dashboard.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page dashboard</title><style>${CSS}</style><main>${out.join('\n')}</main></html>\n`);
  console.log(`READY: ${file('dashboard.html')}`);
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === 'facts') facts(arg);
else if (cmd === 'check') check();
else if (cmd === 'dashboard') dashboard(arg);
else stop('usage: insights.mjs facts [video|platform] | check | dashboard [video|platform]');
