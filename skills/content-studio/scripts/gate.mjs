#!/usr/bin/env node
// Gates of one video: who approved what, and for which version of the plan. Lives in <project>/content/gate.mjs.
// node content/gate.mjs new SLUG
// node content/gate.mjs status SLUG
// node content/gate.mjs record SLUG critic|viewer-frames|inspector ready|fix   (after the agent's report is saved)
// node content/gate.mjs fixed SLUG critic "must 1: what changed..."               (the plan was corrected after the critic; no second critic)
// node content/gate.mjs auto SLUG "the user's own words"                           ("make everything now": the reports open D)
// node content/gate.mjs approve SLUG A|B|D "the user's own words" [--small]      (--small: a change the user asked for)
// node content/gate.mjs require SLUG A|B|D                                       (render scripts call this; exit 1 = stop)
// node content/gate.mjs round SLUG plan|frames                                (counts correction rounds; exit 1 after 1)
// node content/gate.mjs adopt SLUG "why"                                           (a video made before the gates)
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {review as reviewShots} from './shots.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const GATES = {A: 'topic and facts', B: 'scenes', D: 'film'};   // there was a C (hook): the user wants to judge the whole film, not 3 seconds
const REVIEW = {B: ['critic'], D: ['viewer-frames', 'inspector']};   // the reports each gate needs
const REPORT = {critic: 'review.md', 'viewer-frames': 'viewer-frames.md', inspector: 'inspector.md'};
const MAX_ROUNDS = 1;   // a second round cost as much as the first and found almost nothing
const STAGE = {D: 'frames'};
const stop = (m) => { console.error(`GATE: ${m}`); process.exit(1); };

const [cmd, rawSlug, arg, ...rest] = process.argv.slice(2);
if (!cmd || !/^[a-z0-9][a-z0-9-]*$/.test(rawSlug ?? '')) stop('usage: gate.mjs new|status|record|fixed|auto|approve|require|round|adopt SLUG ...');
// three hooks of one video are drawn as SLUG-hook-a, -b, -c: they share the gates of SLUG
const slug = rawSlug.replace(/-hook-[a-z]$/, '');
const dir = path.join(ROOT, slug), file = (f) => path.join(dir, f);
const has = (f) => fs.existsSync(file(f));
const hash = (f) => (has(f) ? createHash('sha256').update(fs.readFileSync(file(f))).digest('hex').slice(0, 12) : null);
// the plan is the story (plan.md) and the shooting script (shots.json): a change in either is a change of the plan
const planHash = () => (has('shots.json') ? `${hash('plan.md')}+${hash('shots.json')}` : hash('plan.md'));
// a video started before the shooting script existed has no inspector either
const needs = (s, g) => (REVIEW[g] ?? []).filter((x) => x !== 'inspector' || s.script);
const load = () => (has('gates.json') ? JSON.parse(fs.readFileSync(file('gates.json'), 'utf8')) : stop(`"${slug}" has no gates yet. Start it with: node content/gate.mjs new ${slug}`));
const save = (s) => fs.writeFileSync(file('gates.json'), JSON.stringify(s, null, 2) + '\n');
const now = () => new Date().toISOString().slice(0, 16) + 'Z';

function factProblems() {
  let f;
  try { f = JSON.parse(fs.readFileSync(file('facts.json'), 'utf8')); } catch { return ['facts.json is missing or not valid JSON']; }
  const out = [];
  if ((f.value ?? '').trim().split(/\s+/).filter(Boolean).length < 6) out.push('"value": one full sentence the viewer will tell a friend');
  if (!f.facts?.length && !f.no_facts) out.push('"facts" is empty; if this video states no fact, say why in "no_facts"');
  for (const x of f.facts ?? []) {
    const good = (x.sources ?? []).filter((s) => /^https?:\/\//.test(s.url ?? '') && (s.quote ?? '').trim() && /^\d{4}-\d\d-\d\d$/.test(s.opened ?? ''));
    const sites = new Set(good.map((s) => new URL(s.url).hostname.replace(/^www\./, '')));
    if (sites.size < 2) out.push(`fact "${x.claim ?? '?'}": needs 2 opened sources from different sites (url, quote, opened date); has ${sites.size}`);
  }
  return out;
}
// why gate g does not hold right now, or null
function problem(s, g) {
  if (s.adopted) return null;
  for (const k of Object.keys(GATES)) {
    const a = s.gates[k];
    if (!a) return `gate ${k} (${GATES[k]}) is not approved`;
    if (k === 'A' && a.facts !== hash('facts.json')) return 'facts.json changed after gate A was approved';
    if (k === 'B' && a.plan !== planHash()) return 'plan.md or shots.json changed after gate B was approved';
    if (k === g) return null;
  }
}

if (cmd === 'new') {
  if (has('gates.json')) stop(`"${slug}" already exists`);
  fs.mkdirSync(dir, {recursive: true});
  for (const f of ['facts.json', 'plan.md', 'shots.json']) {
    const t = path.join(ROOT, 'templates', f);
    if (!has(f) && fs.existsSync(t)) fs.copyFileSync(t, file(f));
  }
  save({slug, created: now(), script: true, gates: {}, reviews: {}, rounds: {}});
  console.log(`created content/${slug}/`);
} else if (cmd === 'adopt') {
  if (!arg?.trim()) stop('adopt needs a reason');
  if (has('gates.json')) stop(`"${slug}" already has gates; adopt is only for a video made before them`);
  fs.mkdirSync(dir, {recursive: true});
  save({slug, created: now(), adopted: arg, gates: {}, reviews: {}, rounds: {}});
  console.log(`adopted ${slug}: made before the gates`);
} else if (cmd === 'record') {
  const s = load(), verdict = rest[0];
  if (!REPORT[arg] || !['ready', 'fix'].includes(verdict)) stop('usage: record SLUG critic|viewer-frames|inspector ready|fix');
  if (!has(REPORT[arg])) stop(`save the report in content/${slug}/${REPORT[arg]} first`);
  s.reviews[arg] = {verdict, plan: planHash(), report: hash(REPORT[arg]), at: now()};
  const g = Object.keys(STAGE).find((k) => k in STAGE && REVIEW[k].includes(arg));
  let opened = '';
  if (g && s.auto) {   // the user said "make everything now"
    const open = needs(s, g).filter((x) => s.reviews[x]?.plan !== planHash());
    if (open.length) opened = `. Gate ${g} still needs: ${open.join(', ')}`;
    else if (needs(s, g).some((x) => s.reviews[x].verdict === 'fix') && !s.rounds[STAGE[g]]) opened = `. Gate ${g} waits for one repair: round ${slug} ${STAGE[g]}`;
    else {
      const p = problem(s, Object.keys(GATES)[Object.keys(GATES).indexOf(g) - 1]);
      if (p) stop(p);
      s.gates[g] = {words: s.auto.words, at: now(), auto: true};
      opened = `. Gate ${g} (${GATES[g]}): opened by the user's "make everything now"`;
    }
  }
  save(s); console.log(`${arg}: ${verdict}${opened}`);
} else if (cmd === 'fixed') {
  const s = load(), r = s.reviews.critic, how = rest[0];
  if (arg !== 'critic') stop('only the critic\'s report can be answered with "fixed"');
  if (!r) stop('there is no critic report to answer');
  if (!how?.trim()) stop('write what changed for each must');
  if (r.fixed) stop('the plan was already corrected once after this report. Show the user what is still open and ask');
  s.reviews.critic = {...r, plan: planHash(), fixed: how, at: now()};
  save(s); console.log('critic: corrected, not read again by the critic. Tell the user that');
} else if (cmd === 'auto') {
  const s = load();
  if (!arg?.trim()) stop('write the user\'s own words. No clear yes from the user = no approval');
  const p = problem(s, 'B');
  if (p) stop(p);
  s.auto = {words: arg, at: now()};
  save(s); console.log('the reports now open gate D');
} else if (cmd === 'approve') {
  const s = load(), small = rest.includes('--small'), words = rest.find((r) => r !== '--small');
  if (!GATES[arg]) stop('gate must be A, B or D');
  if (!words?.trim()) stop('write the user\'s own words. No clear yes from the user = no approval');
  const keys = Object.keys(GATES), before = keys[keys.indexOf(arg) - 1];
  if (before) { const p = problem(s, before); if (p) stop(p); }
  if (small && !s.gates[arg]) stop('--small is only for a change to something already approved');
  if (arg === 'A') { const p = factProblems(); if (p.length) stop('facts are not ready:\n  - ' + p.join('\n  - ')); }
  if (arg === 'B' && !has('plan.md')) stop('plan.md is missing');
  if (arg === 'B' && s.script) {
    let script; try { script = JSON.parse(fs.readFileSync(file('shots.json'), 'utf8')); } catch { stop('shots.json is missing or not valid JSON'); }
    const {errors} = reviewShots(script);
    if (errors.length) stop(`the shooting script is not ready:\n  - ${errors.join('\n  - ')}`);
  }
  if (!small) for (const need of needs(s, arg)) {
    const r = s.reviews[need], who = need.split('-')[0];
    if (!r) stop(`gate ${arg} needs a report from the ${who} first (content/${slug}/${REPORT[need]})`);
    if (r.plan !== planHash()) stop(`the ${who} looked at an older plan.md or shots.json; run it again`);
  }
  const answers = small ? [] : needs(s, arg).map((x) => [x, s.reviews[x]]);
  if (!small) for (const k of keys.slice(keys.indexOf(arg) + 1)) delete s.gates[k];
  if (!small && 'AB'.includes(arg)) delete s.auto;   // a new story needs a new yes
  s.gates[arg] = {words, at: now(), ...(small && {small: true}), ...(arg === 'A' && {facts: hash('facts.json')}), ...(arg === 'B' && {plan: planHash()})};
  save(s); console.log(`gate ${arg} (${GATES[arg]}): approved${answers.map(([x, r]) => (r.fixed ? `, corrected after the ${x}: ${r.fixed}` : r.verdict === 'fix' ? `, although the last ${x} verdict was "fix"` : '')).join('')}`);
} else if (cmd === 'require') {
  const g = arg === 'C' ? 'B' : arg;   // render scripts made before 4.0.0 ask for C before a draft
  if (!GATES[g]) stop('gate must be A, B or D');
  const p = problem(load(), g);
  if (p) stop(`${p}. Show the user, wait for a clear yes, then: node content/gate.mjs approve ${slug} ...`);
  console.log(`gates up to ${g}: ok`);
} else if (cmd === 'round') {
  if (!['plan', 'frames'].includes(arg)) stop('usage: round SLUG plan|frames');
  const s = load();
  const n = (s.rounds[arg] ?? 0) + 1;
  if (n > MAX_ROUNDS) stop(`${arg}: the ${MAX_ROUNDS} correction round is used. Stop, show the user the best try and ask`);
  s.rounds[arg] = n; save(s); console.log(`${arg}: correction round ${n} of ${MAX_ROUNDS}`);
} else if (cmd === 'status') {
  const s = load();
  if (s.adopted) console.log(`${slug}: adopted (${s.adopted})`);
  else {
    if (s.auto) console.log(`make everything now: "${s.auto.words}"`);
    for (const [k, name] of Object.entries(GATES)) {
      const p = problem(s, k), a = s.gates[k];
      console.log(`${k} ${name}: ${a ? (p ? `STALE, ${p}` : `approved ${a.at} "${a.words}"`) : 'waiting'}`);
    }
  }
} else stop(`unknown command "${cmd}"`);
