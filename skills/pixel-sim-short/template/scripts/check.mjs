// Validate src/episodes/<slug>/episode.json against the format and the style rules.
// usage: node scripts/check.mjs <slug>    exit 1 on errors; warnings are advice.
import fs from 'node:fs';
import path from 'node:path';
import {autoSec as autoSec0, plain, words} from '../src/kit/durations.js';
import {BIG_CAPTION, HUD_ROOM, hudWidth} from '../src/kit/textsize.js';

const slug = process.argv[2];
if (!slug) { console.error('usage: node scripts/check.mjs <slug>'); process.exit(2); }
const file = path.resolve('src/episodes', slug, 'episode.json');
const ep = JSON.parse(fs.readFileSync(file, 'utf8'));
const errors = [], warns = [];
const E = (m) => errors.push(m), W = (m) => warns.push(m);

const voiceFile = path.resolve('src/episodes', slug, 'voice.json');
const voice = fs.existsSync(voiceFile) ? JSON.parse(fs.readFileSync(voiceFile, 'utf8')) : {};
const autoSec = (b) => autoSec0(b, voice);
// keep in sync with src/kit/font.tsx
const GLYPHS = new Set([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?\'":;%-+=/()@#&<>*$_▶▷◀✓✗█♥ \n']);
function lines(text, max) {
  const out = [];
  for (const para of plain(text).toUpperCase().split('\n')) {
    let line = '';
    for (const w of para.split(/\s+/).filter(Boolean)) {
      if (line && (line + ' ' + w).length > max) { out.push(line); line = w; } else line = line ? line + ' ' + w : w;
    }
    out.push(line);
  }
  return out;
}

const KINDS = ['hook', 'caption', 'fail', 'rewind', 'compare', 'rule', 'summary', 'poll'];
const beats = ep.beats ?? [];
const bigText = ep.textStyle === 'big';
let hudValue = '', hudWord = ep.hud?.meter?.label ?? '';
const ids = new Set();
if (!/^[a-z0-9][a-z0-9-]*$/.test(ep.id ?? '')) E('id must be kebab-case');
if (ep.id !== slug) E(`id "${ep.id}" must equal the folder name "${slug}"`);
if (!ep.handle?.startsWith('@')) W('handle should look like "@yourpage"');
beats.forEach((b, i) => {
  const where = `beat ${i} (${b.id})`;
  if (!b.id) E(`beat ${i}: missing id`);
  if (ids.has(b.id)) E(`${where}: duplicate id`);
  ids.add(b.id);
  const kind = b.kind ?? 'caption';
  if (!KINDS.includes(kind)) E(`${where}: unknown kind "${kind}"`);
  if (['hook', 'caption', 'fail', 'rule', 'summary'].includes(kind) && !b.text && !(kind === 'caption' && b.silent)) E(`${where}: needs text (or "silent": true on a caption)`);
  if (b.text) {
    const opens = (b.text.match(/\{[rgypcow]\}/g) ?? []).length, closes = (b.text.match(/\{\/\}/g) ?? []).length;
    if (opens !== closes) E(`${where}: ${opens} color tags opened, ${closes} closed`);
    const bad = [...new Set([...plain(b.text).toUpperCase()].filter((c) => !GLYPHS.has(c)))];
    if (bad.length) E(`${where}: characters not in the pixel font: ${bad.join(' ')}`);
    const big = kind === 'hook' && ep.hookStyle === 'big';
    const max = big ? 11 : bigText && kind !== 'poll' ? BIG_CAPTION.chars : kind === 'rule' ? 17 : kind === 'hook' ? 34 : 38;
    const ls = lines(b.text, max);
    if (big) {
      if (ls.length > 3) E(`${where}: big hook has ${ls.length} lines (max 3 at 11 chars)`);
      if (ls.some((l) => l.length > 11)) E(`${where}: big hook word longer than 11 characters`);
      if (words(b.text) > 6) E(`${where}: big hook has ${words(b.text)} words (max 6)`);
      if (b.meter === undefined) E(`${where}: big hook needs "meter" so the HUD is on from frame 0`);
    } else if (bigText && kind !== 'poll') {
      if (ls.length > BIG_CAPTION.lines) E(`${where}: ${ls.length} lines (max ${BIG_CAPTION.lines} at ${max} chars) -> cut words, not the size: "${plain(b.text)}"`);
      if (ls.some((l) => l.length > max)) E(`${where}: a word is longer than ${max} characters`);
    } else if (ls.length > 2 && kind !== 'summary') E(`${where}: ${ls.length} lines (max 2 at ${max} chars) -> shorten: "${plain(b.text)}"`);
    if (ls.length > 3) E(`${where}: summary has ${ls.length} lines (max 3)`);
    if (kind === 'caption' && words(b.text) > 14) W(`${where}: ${words(b.text)} words; keep captions <= 12 words`);
    if (['caption', 'fail'].includes(kind) && opens === 0) W(`${where}: no colored keyword; color 1-2 key words`);
  }
  if (bigText && ep.hud) {
    if (b.hudText !== undefined || b.meter !== undefined) hudValue = b.hudText || `${b.meter}${ep.hud.meter?.unit ?? ''}`;
    if (b.side?.status) hudWord = b.side.status;
    if (hudWidth(hudValue, hudWord) > HUD_ROOM) E(`${where}: HUD "${hudValue}" + "${hudWord}" is too wide for the big HUD -> shorter word`);
  } else if (b.side && ((b.side.text ?? '') + (b.side.status ?? '')).length > 13) E(`${where}: side text "${b.side.text}" + status "${b.side.status}" = ${((b.side.text ?? '') + (b.side.status ?? '')).length} chars; max 13 together or they overlap in the HUD`);
  for (const l of b.labels ?? []) {
    if (!l.text || [l.x, l.y, l.tx, l.ty].some((v) => typeof v !== 'number')) E(`${where}: label needs text, x, y, tx, ty`);
    const bad = [...new Set([...String(l.text).toUpperCase()].filter((c) => !GLYPHS.has(c)))];
    if (bad.length) E(`${where}: label "${l.text}" has characters not in the pixel font: ${bad.join(' ')}`);
    if (l.ty < 120 || l.ty > 400) W(`${where}: label "${l.text}" at ty=${l.ty}; keep labels in y 120-400 (caption above, TikTok UI below)`);
  }
  for (const ref of ['to', 'badAt', 'goodAt']) if (b[ref] && !beats.some((x) => x.id === b[ref])) E(`${where}: ${ref} -> unknown beat "${b[ref]}"`);
  if (kind === 'compare' && (!b.badAt || !b.goodAt)) E(`${where}: compare needs badAt and goodAt beat ids`);
  if (kind === 'poll' && (!b.options || b.options.length !== 2)) E(`${where}: poll needs options: [a, b]`);
  for (const s of b.sfx ?? []) {
    const id = typeof s === 'string' ? s : s.id;
    if (!fs.existsSync(path.resolve('public/sfx', `${id}.wav`))) E(`${where}: sfx "${id}" not found in public/sfx`);
  }
});

const kinds = beats.map((b) => b.kind ?? 'caption');
if (kinds[0] !== 'hook') E('first beat must be kind "hook"');
if (!bigText && kinds[kinds.length - 1] !== 'poll') W('last beat should be a "poll" (loops back to the hook and invites comments)');
if (bigText) {
  if (words(ep.value) < 6) E('value gate: "value" must say in one full sentence what the viewer will tell a friend');
  if (!ep.post?.ask) E('post.ask missing: the one request, the same in the video and in the post');
  if (kinds.includes('poll')) W('a poll is a second request; keep only post.ask');
} else for (const k of ['fail', 'rewind', 'compare', 'rule']) if (!kinds.includes(k)) W(`no "${k}" beat; the format works best with wrong-way -> rewind -> right-way -> compare -> rule`);
if (ep.hud && !beats.some((b) => b.meter !== undefined)) E('hud is set but no beat sets "meter"');
const hook = beats.find((b) => (b.kind ?? 'caption') === 'hook');
if (!bigText && hook && !/\?/.test(plain(hook.text))) W('hook should end with a "WHY ...?" question');

const total = beats.reduce((a, b) => a + autoSec(b), 0);
if (ep.voice?.enabled && !Object.keys(voice).length) W('voice is enabled but voice.json is missing -> run scripts/voice.sh <slug> first (durations will change)');
const [lo, hi] = ep.target ?? [55, 75];
if (total < lo) W(`total ${total.toFixed(1)} s; target ${lo}-${hi} s (add a beat)`);
if (total > hi) E(`total ${total.toFixed(1)} s; max ${hi} s (cut beats or words)`);
if (!(ep.post?.sources?.length >= 2)) E('post.sources needs at least 2 trusted sources (Red Cross, AHA, NHS, Mayo Clinic, WHO, CDC...)');
if (!ep.post?.caption) W('post.caption missing (text for the TikTok description)');

console.log(`${slug}: ${beats.length} beats, ${total.toFixed(1)} s`);
warns.forEach((w) => console.log('  warn:', w));
errors.forEach((e) => console.log('  ERROR:', e));
if (errors.length) process.exit(1);
console.log('CHECK OK');
