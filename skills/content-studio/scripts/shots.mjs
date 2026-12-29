#!/usr/bin/env node
// The shooting script of a video: checked before drawing, played as an animatic, compared with the film. Lives in <project>/content/shots.mjs.
// node content/shots.mjs check SLUG              every rule below (exit 1 = fix the script, not the drawing)
// node content/shots.mjs animatic SLUG           content/SLUG/animatic.html: boxes, texts and sounds at their real times
// node content/shots.mjs film SLUG VIDEO         the rendered film against the script + start, middle and end picture of every shot
// node content/shots.mjs frames SLUG VIDEO [step] [to]   neutral numbered pictures for a viewer who knows nothing
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync, spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
// a script may change these in "rules", with the reason in "rulesWhy"
export const RULES = {
  firstEvent: 0.5,       // something happens before this second
  gap: 2,                // longest time without an event
  charsPerSecond: 15,    // reading speed of on-screen text
  minText: 1,            // shortest time a text stays
  wordsPerSecond: 3.5,   // fastest voice
  sameFrame: 3,          // this many shots in a row with one framing = monotone
  still: 1.2,            // film: longest picture without any change
  safe: {top: 0.1, bottom: 0.2, left: 0.04, right: 0.12},   // parts of the picture under the platform's buttons
};
const FRAMES = ['wide', 'full', 'medium', 'close', 'insert'], MOVES = ['hold', 'push', 'pull', 'pan', 'tilt', 'track', 'shake', 'zoom'], NEXT = ['cut', 'match', 'jump', 'loop', 'end'];
const E = 0.02, num = (n) => typeof n === 'number' && Number.isFinite(n), said = (s) => typeof s === 'string' && s.trim().length > 0;
const isBox = (b) => Array.isArray(b) && b.length === 4 && b.every((n) => num(n)) && b[2] > 0 && b[3] > 0;
const overlap = (a, b) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
export const at = (block, k) => (block.to ? block.at.map((n, i) => n + (block.to[i] - n) * k) : block.at);

export function review(script) {
  const errors = [], warnings = [], shots = script?.shots;
  if (!Array.isArray(shots) || !shots.length) return {errors: ['"shots" is empty'], warnings};
  const R = {...RULES, ...script.rules, safe: {...RULES.safe, ...script.rules?.safe}};
  if (script.rules && Object.keys(script.rules).length && !said(script.rulesWhy)) errors.push('"rules" are changed: write the reason in "rulesWhy"');
  if (!said(script.place)) errors.push('"place" is empty: what stands left, right, near and far of what, for the whole film');
  const events = [], ids = new Set();
  let run = 1;
  shots.forEach((s, i) => {
    const name = said(s.id) ? s.id : `shot ${i + 1}`, err = (m) => errors.push(`${name}: ${m}`), warn = (m) => warnings.push(`${name}: ${m}`);
    const before = shots[i - 1], after = shots[i + 1];
    if (!said(s.id)) err('needs an "id"'); else if (ids.has(s.id)) err('this id is used twice'); else ids.add(s.id);
    if (!num(s.from) || !num(s.to) || s.to <= s.from) return err('"from" and "to" must be seconds, and "to" is later');
    const start = before ? before.to : 0;
    if (Math.abs(s.from - start) > E) err(`starts at ${s.from}, but ${before ? `${before.id} ends` : 'the film starts'} at ${start}`);
    for (const k of ['new', 'start', 'middle', 'end']) if (!said(s[k])) err(`"${k}" is empty`);
    if (said(s.start) && s.start.trim() === s.end?.trim()) err('"start" and "end" are the same picture: nothing happens in this shot');
    if (!FRAMES.includes(s.frame)) err(`"frame" must be ${FRAMES.join(', ')}`);
    if (!said(s.view)) err('"view" is empty: from where do we look?');
    if (!MOVES.includes(s.camera?.move)) err(`"camera.move" must be one of ${MOVES.join(', ')} (one move in a shot)`);
    else if (s.camera.move !== 'hold' && !said(s.camera.why)) err('the camera moves without a reason: fill "camera.why" or use "hold"');
    run = before && before.frame === s.frame ? run + 1 : 1;
    if (run === R.sameFrame) warn(`${run} shots in a row are "${s.frame}": change the framing or say why it helps`);

    // what happens, and what is heard
    const inside = (t) => num(t) && t >= s.from - E && t <= s.to + E;
    if (!s.events?.length) err('has no "events"');
    let last = -Infinity;
    for (const e of s.events ?? []) {
      if (!inside(e.at)) { err(`event "${e.does ?? '?'}" at ${e.at} is outside the shot`); continue; }
      if (!said(e.does)) err(`the event at ${e.at} does not say who does what`);
      if (!said(e.sound)) err(`the event at ${e.at} has no "sound" (write "silent: reason" if that is wanted)`);
      if (e.at < last) err(`the event at ${e.at} is written after a later one`);
      last = e.at; events.push(e.at);
    }

    // where things are
    const names = new Set();
    for (const b of s.blocks ?? []) {
      if (!said(b.name) || !isBox(b.at) || (b.to && !isBox(b.to))) { err(`block "${b.name ?? '?'}" needs "at" (and "to") as [x, y, width, height] in parts of the picture, 0 to 1`); continue; }
      names.add(b.name);
    }
    const focus = (s.blocks ?? []).find((b) => b.name === s.focus);
    if (!said(s.focus) || !names.has(s.focus)) err('"focus" must name the one block the viewer should look at');
    else for (const [w, k] of [['start', 0], ['end', 1]]) {
      const b = at(focus, k), seen = overlap(b, [0, 0, 1, 1]) / (b[2] * b[3]);
      if (seen < 0.5 && !said(s.focusWhy)) err(`"${s.focus}" is mostly outside the picture at the ${w} (say why in "focusWhy" if that is wanted)`);
    }

    // text and voice
    const texts = [...(s.text ?? [])].sort((a, b) => a.at - b.at);
    texts.forEach((t, k) => {
      const words = said(t.words) ? t.words.replace(/\s+/g, ' ').trim() : '', q = `text "${words.slice(0, 28)}"`;
      if (!words) return err('a text without words');
      if (!inside(t.at) || !inside(t.until) || t.until <= t.at) return err(`${q} must start and end inside the shot`);
      const need = Math.max(R.minText, words.length / R.charsPerSecond);
      if (t.until - t.at < need - E) err(`${q} stays ${(t.until - t.at).toFixed(1)} s, reading it takes ${need.toFixed(1)} s: cut words or give time`);
      if (texts[k + 1] && texts[k + 1].at < t.until - E && !t.label && !texts[k + 1].label) err(`${q} is still there when the next text comes: one at a time (a small label: "label": true)`);
      if (!isBox(t.box)) return err(`${q} needs "box" [x, y, width, height]`);
      const [x, y, w, h] = t.box;
      if (x < R.safe.left - 1e-6 || y < R.safe.top - 1e-6 || x + w > 1 - R.safe.right + 1e-6 || y + h > 1 - R.safe.bottom + 1e-6) (t.label ? warn : err)(`${q} goes under the platform's buttons (safe: x ${R.safe.left} to ${(1 - R.safe.right).toFixed(2)}, y ${R.safe.top} to ${(1 - R.safe.bottom).toFixed(2)})`);
      if (focus && isBox(focus.at) && (!focus.to || isBox(focus.to))) {
        const cover = Math.max(...[t.at, (t.at + t.until) / 2, t.until].map((time) => { const b = at(focus, (time - s.from) / (s.to - s.from)); return overlap(t.box, b) / (b[2] * b[3]); }));
        if (cover > 0.1) err(`${q} covers ${Math.round(cover * 100)}% of "${s.focus}"`);
      }
    });
    for (const v of s.voice ?? []) {
      const n = said(v.says) ? v.says.trim().split(/\s+/).length : 0;
      if (!n || !num(v.at) || !num(v.until) || v.until <= v.at) { err('a voice line needs "at", "until" and "says"'); continue; }
      if (n / (v.until - v.at) > R.wordsPerSecond + E) err(`voice "${v.says.slice(0, 28)}" needs ${(n / (v.until - v.at)).toFixed(1)} words a second (max ${R.wordsPerSecond})`);
    }

    // what must stay true across the cut
    for (const k of ['in', 'out']) if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k]) || !Object.keys(s[k]).length) err(`"${k}" is empty: people, things, numbers and light, with their state`);
    if (!NEXT.includes(s.next)) err(`"next" must be ${NEXT.join(', ')}`);
    if (['jump', 'loop', 'match'].includes(s.next) && !said(s.nextWhy)) err(`"next" is "${s.next}": say in "nextWhy" ${s.next === 'jump' ? 'how the viewer sees that time or place changed' : 'what carries the eye over the cut'}`);
    if (!after && !['loop', 'end'].includes(s.next)) err('the last shot ends with "loop" or "end"');
    if (after && ['loop', 'end'].includes(s.next)) err(`"${s.next}" is only for the last shot`);
    if (after && ['cut', 'match'].includes(s.next)) {
      const o = s.out ?? {}, n = after.in ?? {};
      for (const k of new Set([...Object.keys(o), ...Object.keys(n)])) {
        if (!(k in n)) err(`"${k}" (${o[k]}) disappears: ${after.id} does not say where it is`);
        else if (!(k in o)) err(`"${k}" (${n[k]}) appears in ${after.id} from nowhere`);
        else if (String(o[k]) !== String(n[k])) err(`"${k}" is "${o[k]}" at the end, but "${n[k]}" when ${after.id} starts`);
      }
    }
  });
  if (errors.some((e) => e.includes('"from" and "to"'))) return {errors, warnings};
  const end = shots.at(-1).to;
  if (num(script.length) && Math.abs(script.length - end) > E) errors.push(`"length" is ${script.length}, but the last shot ends at ${end}`);
  const times = events.sort((a, b) => a - b);
  if (times.length && times[0] > R.firstEvent + E) errors.push(`nothing happens before ${times[0]} s (max ${R.firstEvent})`);
  [...times, end].forEach((t, i, all) => { if (i && t - all[i - 1] > R.gap + E) errors.push(`nothing happens from ${all[i - 1]} to ${t} s (max ${R.gap})`); });
  return {errors, warnings};
}

const stop = (m) => { console.error(`SCRIPT: ${m}`); process.exit(1); };
const load = (dir) => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'shots.json'), 'utf8')); } catch (e) { return stop(`shots.json is missing or not valid JSON (${e.message})`); } };

function animatic(script, slug) {
  const data = JSON.stringify(script).replace(/</g, '\\u003c');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${slug} animatic</title>
<style>:root{color-scheme:light dark}body{margin:0;font:16px/1.45 system-ui;display:flex;flex-wrap:wrap;gap:24px;justify-content:center;padding:16px}canvas{height:min(78vh,640px);background:#20242c;border-radius:8px}
#side{width:min(100%,380px)}button{font:inherit;padding:8px 18px;margin-right:8px}input{width:100%}dt{font-weight:600;margin-top:8px}dd{margin:0}</style>
<div><canvas id="c"></canvas></div><div id="side"><p><button id="play">Play</button><button id="prev">Previous shot</button><button id="next">Next shot</button></p><input id="bar" type="range" min="0" step="0.01" aria-label="Time"><p id="time"></p><dl id="info"></dl></div>
<script>const S=${data};const $=i=>document.getElementById(i),c=$('c'),g=c.getContext('2d'),shots=S.shots,end=shots[shots.length-1].to,[W,H]=S.size||[1080,1920];c.width=W/2;c.height=H/2;$('bar').max=end;
const colors=['#7aa2f7','#9ece6a','#e0af68','#bb9af7','#7dcfff','#f7768e'];let t=0,on=false,last=0,heard=-1,audio;
const lerp=(b,k)=>b.to?b.at.map((n,i)=>n+(b.to[i]-n)*k):b.at,shotAt=x=>shots.find(s=>x<s.to)||shots[shots.length-1];
function tick(){audio=audio||new AudioContext();const o=audio.createOscillator(),v=audio.createGain();o.frequency.value=520;v.gain.setValueAtTime(.15,audio.currentTime);v.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.09);o.connect(v).connect(audio.destination);o.start();o.stop(audio.currentTime+.1)}
function wrap(words,max){const out=[];for(const part of words.split('\\n')){let line='';for(const w of part.split(' ')){if(line&&g.measureText(line+' '+w).width>max){out.push(line);line=w}else line=line?line+' '+w:w}out.push(line)}return out}
function draw(){const s=shotAt(t),k=(t-s.from)/(s.to-s.from),w=c.width,h=c.height;g.fillStyle='#20242c';g.fillRect(0,0,w,h);
(s.blocks||[]).forEach((b,i)=>{const [x,y,bw,bh]=lerp(b,k);g.globalAlpha=b.name===s.focus?.95:.5;g.fillStyle=colors[i%colors.length];g.fillRect(x*w,y*h,bw*w,bh*h);g.globalAlpha=1;g.fillStyle='#fff';g.font='15px system-ui';g.textAlign='left';g.fillText(b.name,x*w+5,y*h+18)});
(s.text||[]).filter(x=>t>=x.at&&t<x.until).forEach(x=>{const [bx,by,bw,bh]=x.box;g.fillStyle='rgba(0,0,0,.75)';g.fillRect(bx*w,by*h,bw*w,bh*h);g.fillStyle='#fff';g.textAlign='center';let size=44,lines;do{size-=2;g.font='700 '+size+'px system-ui';lines=wrap(x.words,bw*w-12)}while(size>12&&(lines.length*size*1.15>bh*h||lines.some(l=>g.measureText(l).width>bw*w-8)));lines.forEach((l,i)=>g.fillText(l,(bx+bw/2)*w,(by+bh/2)*h+(i-(lines.length-1)/2)*size*1.15+size*.35))});
$('bar').value=t;$('time').textContent=t.toFixed(1)+' / '+end+' s   '+s.id+'   '+s.frame+', '+s.view+'   camera: '+s.camera.move;
const now=(s.events||[]).filter(e=>e.at<=t).pop(),v=(s.voice||[]).find(x=>t>=x.at&&t<x.until),rows=[['Now',now?now.does+'  ('+now.sound+')':''],['Voice',v?v.says:''],['Start',s.start],['Middle',s.middle],['End',s.end],['New for the viewer',s.new]];
$('info').replaceChildren(...rows.filter(r=>r[1]).flatMap(([a,b])=>{const x=document.createElement('dt'),y=document.createElement('dd');x.textContent=a;y.textContent=b;return[x,y]}))}
const all=shots.flatMap(s=>s.events||[]);function loop(n){if(!on)return;const from=t;t+=(n-last)/1000;last=n;if(all.some(e=>e.at>from&&e.at<=t||from===0&&e.at===0&&heard<0)){tick();heard=1}if(t>=end){t=0;heard=-1;if(shots[shots.length-1].next!=='loop'){on=false;$('play').textContent='Play'}}draw();if(on)requestAnimationFrame(loop)}
$('play').onclick=()=>{on=!on;$('play').textContent=on?'Pause':'Play';last=performance.now();if(on)requestAnimationFrame(loop)};$('bar').oninput=e=>{t=+e.target.value;draw()};
$('prev').onclick=()=>{const i=shots.indexOf(shotAt(t));t=shots[Math.max(0,i-1)].from;draw()};$('next').onclick=()=>{const i=shots.indexOf(shotAt(t));t=shots[Math.min(shots.length-1,i+1)].from;draw()};draw()</script></html>`;
}

const picture = (video, sec, file) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', Math.max(0, sec).toFixed(3), '-i', video, '-frames:v', '1', '-vf', 'scale=360:-2', file]);
const probe = (video) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', video], {encoding: 'utf8'}));

function film(script, dir, video) {
  const R = {...RULES, ...script.rules}, info = probe(video), end = script.shots.at(-1).to, length = Number(info.format.duration), bad = [], look = [];
  if (Math.abs(length - end) > 0.15) bad.push(`the film is ${length.toFixed(2)} s, the script ${end} s`);
  // every frame, small and grey: how bright, and how much changed since the one before
  const w = 90, h = 160, fps = 30, raw = execFileSync('ffmpeg', ['-v', 'error', '-i', video, '-vf', `fps=${fps},scale=${w}:${h}:flags=area,format=gray`, '-f', 'rawvideo', '-'], {maxBuffer: 1 << 30});
  const n = Math.floor(raw.length / (w * h)), mean = [], diff = [0];
  for (let f = 0; f < n; f++) {
    let sum = 0, d = 0;
    for (let i = 0; i < w * h; i++) { const v = raw[f * w * h + i]; sum += v; if (f) d += Math.abs(v - raw[(f - 1) * w * h + i]); }
    mean.push(sum / (w * h)); if (f) diff.push(d / (w * h));
  }
  const spans = (test, min) => { const out = []; let a = -1; for (let f = 0; f <= n; f++) { const yes = f < n && test(f); if (yes && a < 0) a = f; if (!yes && a >= 0) { if (f - a >= min) out.push([a / fps, f / fps]); a = -1; } } return out; };
  const s = ([a, b]) => `${a.toFixed(1)}-${b.toFixed(1)} s`;
  spans((f) => mean[f] < 8, 3).forEach((x) => bad.push(`black picture at ${s(x)}`));
  spans((f) => f > 0 && diff[f] < 0.05, R.still * fps).forEach((x) => bad.push(`nothing moves at ${s(x)} (max ${R.still} s)`));
  const planned = [...script.shots.map((x) => x.from), ...script.shots.flatMap((x) => (x.events ?? []).map((e) => e.at))];
  for (let f = 1; f < n; f++) {
    const near = diff.slice(Math.max(1, f - 8), f + 9).sort((a, b) => a - b), middle = near[near.length >> 1];
    if (diff[f] > 3 * middle + 8 && !planned.some((p) => Math.abs(p - f / fps) <= 0.12)) look.push(`sudden change at ${(f / fps).toFixed(2)} s that no cut or event explains`);
  }
  const voiceless = info.streams.every((x) => x.codec_type !== 'audio');
  if (voiceless && !said(script.noSound)) bad.push('the film has no sound (wanted? write the reason in "noSound")');
  if (!voiceless) for (const m of spawnSync('ffmpeg', ['-hide_banner', '-i', video, '-map', '0:a:0', '-af', 'silencedetect=n=-50dB:d=1', '-f', 'null', '-'], {encoding: 'utf8'}).stderr.matchAll(/silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g)) look.push(`no sound for ${Number(m[2]).toFixed(1)} s, until ${Number(m[1]).toFixed(1)} s`);
  const out = path.join(dir, 'inspect'); fs.rmSync(out, {recursive: true, force: true}); fs.mkdirSync(out);
  script.shots.forEach((x, i) => [['1-start', x.from + 0.05], ['2-middle', (x.from + x.to) / 2], ['3-end', Math.min(x.to, length) - 0.1]].forEach(([k, t]) => picture(video, t, path.join(out, `${String(i + 1).padStart(2, '0')}-${x.id}-${k}.png`))));
  look.forEach((m) => console.log(`LOOK  ${m}`)); bad.forEach((m) => console.log(`FIX   ${m}`));
  console.log(`pictures: ${out}`);
  if (bad.length) stop(`the film has ${bad.length} problem(s)`);
  console.log('FILM OK: measured checks pass. A person or the inspector must still look');
}

function main() {
  const [cmd, slug, video, step, to] = process.argv.slice(2);
  if (!['check', 'animatic', 'film', 'frames'].includes(cmd) || !/^[a-z0-9][a-z0-9-]*$/.test(slug ?? '')) stop('usage: shots.mjs check|animatic SLUG, or film|frames SLUG VIDEO');
  const dir = path.join(ROOT, slug);
  if (['film', 'frames'].includes(cmd) && !fs.existsSync(video ?? '')) stop('the video file does not exist');
  if (cmd === 'frames') {
    const every = Number(step ?? 0.5), length = Math.min(Number(to ?? Infinity), Number(probe(video).format.duration));
    if (!(every > 0) || !(length > 0)) stop('step and end are seconds');
    const out = fs.mkdtempSync(path.join(process.env.TMPDIR ?? '/tmp', 'clip-'));
    let k = 0; for (let t = 0; t < length - 0.05; t += every) picture(video, t, path.join(out, `${String(++k).padStart(2, '0')}.png`));
    return console.log(`${k} pictures, ${every} s between them: ${out}`);
  }
  const script = load(dir), {errors, warnings} = review(script);
  if (cmd !== 'film') warnings.forEach((m) => console.log(`LOOK  ${m}`));
  if (errors.length) stop(`fix shots.json first:\n  - ${errors.join('\n  - ')}`);
  if (cmd === 'check') console.log(`SCRIPT OK: ${script.shots.length} shots, ${script.shots.at(-1).to} s`);
  if (cmd === 'animatic') { const f = path.join(dir, 'animatic.html'); fs.writeFileSync(f, animatic(script, slug)); console.log(`ANIMATIC: ${f}`); }
  if (cmd === 'film') film(script, dir, video);
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
