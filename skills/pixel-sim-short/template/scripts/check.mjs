// Validate src/episodes/<slug>/episode.json against the format and the style rules.
// usage: node scripts/check.mjs <slug>    exit 1 on errors; warnings are advice.
import fs from 'node:fs';
import path from 'node:path';

const slug = process.argv[2];
if (!slug) { console.error('usage: node scripts/check.mjs <slug>'); process.exit(2); }
const file = path.resolve('src/episodes', slug, 'episode.json');
const ep = JSON.parse(fs.readFileSync(file, 'utf8'));
const errors = [], warns = [];
const E = (m) => errors.push(m), W = (m) => warns.push(m);

// keep in sync with src/kit/timeline.tsx + font.tsx
const plain = (t = '') => t.replace(/\{[rgypcowd/]\}/g, '');
const GLYPHS = new Set([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?\'":;%-+=/()@#&<>*$_▶▷◀✓✗█♥ \n']);
const CPS = 32;
const words = (t) => plain(t).split(/\s+/).filter(Boolean).length;
const typeSec = (t) => plain(t).length / CPS;
function autoSec(b) {
  if (b.sec) return b.sec;
  const w = words(b.text ?? '');
  switch (b.kind ?? 'caption') {
    case 'hook': return Math.max(2.4, 1.2 + w * 0.22);
    case 'rewind': return 1.6;
    case 'compare': return 3.2;
    case 'rule': return Math.max(2.6, 1.4 + w * 0.25);
    case 'poll': return 3.6;
    case 'fail': return Math.max(3.2, typeSec(b.text) + 1.4 + w * 0.2);
    default: return Math.max(2.2, typeSec(b.text) + 1.0 + w * 0.2);
  }
}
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
  if (['hook', 'caption', 'fail', 'rule', 'summary'].includes(kind) && !b.text) E(`${where}: needs text`);
  if (b.text) {
    const opens = (b.text.match(/\{[rgypcow]\}/g) ?? []).length, closes = (b.text.match(/\{\/\}/g) ?? []).length;
    if (opens !== closes) E(`${where}: ${opens} color tags opened, ${closes} closed`);
    const bad = [...new Set([...plain(b.text).toUpperCase()].filter((c) => !GLYPHS.has(c)))];
    if (bad.length) E(`${where}: characters not in the pixel font: ${bad.join(' ')}`);
    const max = kind === 'rule' ? 17 : kind === 'hook' ? 34 : 38;
    const ls = lines(b.text, max);
    if (ls.length > 2 && kind !== 'summary') E(`${where}: ${ls.length} lines (max 2 at ${max} chars) -> shorten: "${plain(b.text)}"`);
    if (ls.length > 3) E(`${where}: summary has ${ls.length} lines (max 3)`);
    if (kind === 'caption' && words(b.text) > 14) W(`${where}: ${words(b.text)} words; keep captions <= 12 words`);
    if (['caption', 'fail'].includes(kind) && opens === 0) W(`${where}: no colored keyword; color 1-2 key words`);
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
if (kinds[kinds.length - 1] !== 'poll') W('last beat should be a "poll" (loops back to the hook and invites comments)');
for (const k of ['fail', 'rewind', 'compare', 'rule']) if (!kinds.includes(k)) W(`no "${k}" beat; the format works best with wrong-way -> rewind -> right-way -> compare -> rule`);
if (ep.hud && !beats.some((b) => b.meter !== undefined)) E('hud is set but no beat sets "meter"');
const hook = beats.find((b) => (b.kind ?? 'caption') === 'hook');
if (hook && !/\?/.test(plain(hook.text))) W('hook should end with a "WHY ...?" question');

const total = beats.reduce((a, b) => a + autoSec(b), 0);
if (total < 55) W(`total ${total.toFixed(1)} s; target 60-72 s (add a beat or two)`);
if (total > 75) E(`total ${total.toFixed(1)} s; max 75 s (cut beats or words)`);
if (!(ep.post?.sources?.length >= 2)) E('post.sources needs at least 2 trusted sources (Red Cross, AHA, NHS, Mayo Clinic, WHO, CDC...)');
if (!ep.post?.caption) W('post.caption missing (text for the TikTok description)');

console.log(`${slug}: ${beats.length} beats, ${total.toFixed(1)} s`);
warns.forEach((w) => console.log('  warn:', w));
errors.forEach((e) => console.log('  ERROR:', e));
if (errors.length) process.exit(1);
console.log('CHECK OK');
