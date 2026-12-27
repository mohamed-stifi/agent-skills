// Generates every sound effect and music loop as WAV with plain JS (no downloads, no licenses).
// usage: node scripts/make_audio.mjs   -> public/sfx/*.wav, public/music/*.wav  (skips files that exist; --force to redo)
import fs from 'node:fs';
import path from 'node:path';

const SR = 44100;
const force = process.argv.includes('--force');
let seed = 1;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const buf = (sec) => new Float32Array(Math.round(sec * SR));
const midi = (n) => 440 * 2 ** ((n - 69) / 12);

function write(file, data, gain = 0.9) {
  if (fs.existsSync(file) && !force) return;
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  const k = peak > 0 ? gain / peak : 0;
  const out = Buffer.alloc(44 + data.length * 2);
  out.write('RIFF', 0); out.writeUInt32LE(36 + data.length * 2, 4); out.write('WAVE', 8); out.write('fmt ', 12);
  out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(SR, 24);
  out.writeUInt32LE(SR * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write('data', 36);
  out.writeUInt32LE(data.length * 2, 40);
  data.forEach((v, i) => out.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(v * k * 32767))), 44 + i * 2));
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, out);
}

// ---- building blocks: each returns or mixes into a buffer
const lp = (x, a) => { let y = 0; for (let i = 0; i < x.length; i++) { y += a * (x[i] - y); x[i] = y; } return x; };
const hp = (x, a) => { let y = 0, px = 0; for (let i = 0; i < x.length; i++) { y = a * (y + x[i] - px); px = x[i]; x[i] = y; } return x; };
function tone(b, t0, dur, f0, f1 = f0, {wave = 'sine', vol = 1, attack = 0.005, decay = 8, duty = 0.5} = {}) {
  let ph = 0;
  const n = Math.round(dur * SR), s = Math.round(t0 * SR);
  for (let i = 0; i < n && s + i < b.length; i++) {
    const t = i / SR;
    const f = f0 * (f1 / f0) ** (t / dur);
    ph += f / SR;
    const p = ph % 1;
    let v = wave === 'sine' ? Math.sin(2 * Math.PI * p) : wave === 'square' ? (p < duty ? 1 : -1) : wave === 'tri' ? 4 * Math.abs(p - 0.5) - 1 : 2 * p - 1;
    const env = Math.min(1, t / attack) * Math.exp(-t * decay);
    b[s + i] += v * env * vol;
  }
}
function noise(b, t0, dur, {vol = 1, attack = 0.002, decay = 10, color = 1, high = 0} = {}) {
  const n = Math.round(dur * SR), s = Math.round(t0 * SR);
  let y = 0, px = 0, hy = 0;
  for (let i = 0; i < n && s + i < b.length; i++) {
    const t = i / SR;
    let v = rand();
    y += color * (v - y);
    v = y;
    if (high) { hy = high * (hy + v - px); px = v; v = hy; }
    b[s + i] += v * Math.min(1, t / attack) * Math.exp(-t * decay) * vol;
  }
}

// ---- sound effects
const S = {};
S.blip = () => { const b = buf(0.12); tone(b, 0, 0.1, 1320, 1320, {wave: 'square', duty: 0.25, decay: 30, vol: 0.5}); return b; };
S.type = () => { const b = buf(4); for (let i = 0; i < 4 * 32; i++) { const t = i / 32 + (rand() * 0.004); noise(b, t, 0.02, {decay: 300, vol: 0.6, high: 0.9}); tone(b, t, 0.015, 2400 + rand() * 300, 2000, {wave: 'square', decay: 400, vol: 0.12}); } return b; };
S.sting = () => { const b = buf(2); tone(b, 0, 1.8, 55, 40, {wave: 'saw', decay: 2, vol: 0.8}); tone(b, 0, 1.8, 110, 80, {decay: 2.5, vol: 0.6}); noise(b, 0, 0.6, {decay: 6, vol: 0.5, color: 0.3}); [69, 72, 75].forEach((n) => tone(b, 0.02, 1.5, midi(n), midi(n), {wave: 'saw', decay: 2.2, vol: 0.12})); return lp(b, 0.25); };
S.thud = () => { const b = buf(0.6); tone(b, 0, 0.5, 120, 40, {decay: 9, vol: 1}); noise(b, 0, 0.15, {decay: 30, vol: 0.4, color: 0.1}); return b; };
S.crack = () => { const b = buf(0.5); noise(b, 0, 0.08, {decay: 60, vol: 1, high: 0.6}); noise(b, 0.03, 0.05, {decay: 90, vol: 0.8, high: 0.8}); tone(b, 0, 0.12, 900, 300, {wave: 'square', decay: 40, vol: 0.3}); tone(b, 0, 0.3, 90, 50, {decay: 15, vol: 0.5}); return b; };
const heartLoop = (bpm, sec) => { const b = buf(sec); const p = 60 / bpm; for (let t = 0.05; t < sec - 0.3; t += p) { tone(b, t, 0.18, 70, 45, {decay: 22, vol: 1}); tone(b, t + 0.2, 0.16, 60, 40, {decay: 26, vol: 0.7}); } return lp(b, 0.15); };
S.heart = () => heartLoop(72, 10);
S.heartfast = () => heartLoop(130, 10);
S.beep = () => { const b = buf(0.3); tone(b, 0, 0.18, 988, 988, {decay: 10, vol: 0.6}); return b; };
S.flatline = () => { const b = buf(3); tone(b, 0, 3, 988, 988, {decay: 0.05, vol: 0.5, attack: 0.01}); return b; };
S.whoosh = () => { const b = buf(0.9); const n = b.length; for (let i = 0; i < n; i++) { const t = i / n; b[i] = rand() * Math.sin(Math.PI * t) ** 2; } return lp(b, 0.08); };
S.rewind = () => { const b = buf(1.4); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / SR; const f = 300 + 2600 * (t / 1.4) + 200 * Math.sin(t * 60); ph += f / SR; b[i] = ((ph % 1) < 0.5 ? 1 : -1) * 0.25 * (1 - t / 1.6) + rand() * 0.15; } return lp(b, 0.35); };
S.fail = () => { const b = buf(1.8); [52, 51, 49].forEach((n, i) => tone(b, i * 0.35, 0.9, midi(n), midi(n - 1), {wave: 'square', duty: 0.3, decay: 2.5, vol: 0.35})); tone(b, 0, 1.8, 41, 35, {decay: 1.5, vol: 0.6}); return lp(b, 0.2); };
S.success = () => { const b = buf(1.2); [72, 76, 79, 84].forEach((n, i) => tone(b, i * 0.09, 0.5, midi(n), midi(n), {wave: 'square', duty: 0.25, decay: 6, vol: 0.35})); return b; };
S.impact = () => { const b = buf(1.5); tone(b, 0, 1.2, 70, 35, {decay: 3, vol: 1}); noise(b, 0, 0.4, {decay: 9, vol: 0.6, color: 0.2}); return b; };
S.pop = () => { const b = buf(0.25); tone(b, 0, 0.2, 400, 1400, {wave: 'sine', decay: 14, vol: 0.8}); return b; };
S.click = () => { const b = buf(0.1); tone(b, 0, 0.05, 1800, 1200, {wave: 'square', decay: 80, vol: 0.5}); return b; };
S.ring = () => { const b = buf(3); for (const t of [0, 1.5]) { tone(b, t, 0.9, 440, 440, {decay: 0.5, vol: 0.4}); tone(b, t, 0.9, 480, 480, {decay: 0.5, vol: 0.4}); } return b; };
S.siren = () => { const b = buf(4); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / SR; const f = 700 + 400 * Math.sin(t * Math.PI * 1.2); ph += f / SR; b[i] = Math.sin(2 * Math.PI * ph) * 0.5 * Math.min(1, t * 2) * Math.min(1, (4 - t) * 2); } return b; };
S.tick = () => { const b = buf(8); for (let t = 0; t < 8; t += 1) { tone(b, t, 0.03, 3000, 2500, {wave: 'square', decay: 120, vol: 0.4}); tone(b, t + 0.5, 0.03, 2400, 2000, {wave: 'square', decay: 120, vol: 0.3}); } return b; };
S.splash = () => { const b = buf(1); noise(b, 0, 0.9, {decay: 5, vol: 1, color: 0.5}); return hp(b, 0.9); };
S.gasp = () => { const b = buf(0.8); noise(b, 0, 0.6, {decay: 4, vol: 0.8, color: 0.2, attack: 0.15}); return b; };
S.fire = () => { const b = buf(4); noise(b, 0, 4, {decay: 0.1, vol: 0.5, color: 0.08}); for (let i = 0; i < 40; i++) noise(b, Math.abs(rand()) * 3.8, 0.02, {decay: 200, vol: 0.8, high: 0.7}); return b; };
S.zap = () => { const b = buf(0.6); for (let i = 0; i < 8; i++) tone(b, i * 0.05, 0.05, 2000 + rand() * 1500, 200, {wave: 'square', decay: 40, vol: 0.5}); noise(b, 0, 0.5, {decay: 8, vol: 0.4, high: 0.5}); return b; };

// ---- music loops (64 s, seamless)
function tense() {
  const sec = 64, b = buf(sec), bpm = 96, beat = 60 / bpm;
  const prog = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am F C G
  for (let bar = 0; bar * 4 * beat < sec - 0.01; bar++) {
    const ch = prog[bar % 4];
    const t0 = bar * 4 * beat;
    ch.forEach((n) => { tone(b, t0, 4 * beat + 0.3, midi(n - 12), midi(n - 12), {wave: 'saw', attack: 0.6, decay: 0.25, vol: 0.09}); tone(b, t0, 4 * beat + 0.3, midi(n - 12) * 1.004, midi(n - 12) * 1.004, {wave: 'saw', attack: 0.6, decay: 0.25, vol: 0.09}); });
    for (let k = 0; k < 8; k++) tone(b, t0 + k * beat / 2, beat / 2, midi(ch[0] - 24), midi(ch[0] - 24), {wave: 'tri', decay: 6, vol: 0.35});
    for (let k = 0; k < 16; k++) if (k % 4 !== 0) noise(b, t0 + k * beat / 4, 0.05, {decay: 90, vol: 0.07, high: 0.95});
    for (let k = 0; k < 4; k++) tone(b, t0 + k * beat, 0.25, 110, 45, {decay: 18, vol: k % 2 === 0 ? 0.45 : 0.2});
    if (bar % 2 === 1) [ch[2] + 12, ch[1] + 12, ch[0] + 12, ch[1] + 12].forEach((n, k) => tone(b, t0 + 2 * beat + k * beat / 2, beat / 2, midi(n), midi(n), {wave: 'square', duty: 0.25, decay: 7, vol: 0.06}));
  }
  return lp(b, 0.3);
}
function chip() {
  const sec = 64, b = buf(sec), bpm = 132, e = 60 / bpm / 2;
  const prog = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]];
  for (let k = 0; k * e < sec - 0.01; k++) {
    const ch = prog[Math.floor(k / 8) % 4];
    const t = k * e;
    tone(b, t, e, midi(ch[[0, 1, 2, 1][k % 4]] + 12 * (1 + (Math.floor(k / 4) % 2))), undefined, {wave: 'square', duty: 0.25, decay: 9, vol: 0.12});
    tone(b, t, e, midi(ch[0] - 12), undefined, {wave: 'tri', decay: 3, vol: 0.25});
    noise(b, t, 0.04, {decay: 60, vol: 0.05, high: 0.9});
    if (k % 2 === 0) tone(b, t, 0.2, 120, 45, {decay: 14, vol: 0.35});
  }
  return b;
}

for (const [name, fn] of Object.entries(S)) write(`public/sfx/${name}.wav`, fn());
write('public/music/tense.wav', tense(), 0.8);
write('public/music/chip.wav', chip(), 0.8);
console.log('audio ready:', Object.keys(S).length, 'sfx + 2 music loops');
