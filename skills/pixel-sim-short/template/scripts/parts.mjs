// Which frames to draw when only a part of a finished video changes. Pure functions, no browser.
export const STEP = 10; // outside the part, one frame out of 10 (1/3 s) is drawn again and compared

/** Seconds or beat ids -> sorted list of frames. Throws a message for the user. */
export function partFrames(beats, {from, to, beat}) {
  const total = beats.reduce((a, b) => Math.max(a, b.from + b.dur), 0), out = new Set();
  const add = (a, b) => { for (let f = Math.max(0, a); f <= Math.min(total - 1, b); f++) out.add(f); };
  for (const id of beat ? beat.split(',') : []) {
    const b = beats.find((x) => x.id === id);
    if (!b) throw new Error(`unknown beat "${id}"; beats: ${beats.map((x) => x.id).join(', ')}`);
    add(b.from, b.from + b.dur - 1);
  }
  if (from !== undefined || to !== undefined) {
    const a = Number(from ?? 0), z = Number(to ?? total / 30);
    if (!(a >= 0 && z > a && a * 30 < total)) throw new Error(`bad range ${from ?? 0}-${to ?? 'end'} s; the video is ${(total / 30).toFixed(1)} s`);
    add(Math.floor(a * 30), Math.ceil(z * 30) - 1);
  }
  return [...out].sort((a, b) => a - b);
}

/** Frames outside the part that prove it did not leak: every STEP frames, both sides of the part, both ends of each beat. */
export function guardFrames(beats, part) {
  const total = beats.reduce((a, b) => Math.max(a, b.from + b.dur), 0), inPart = new Set(part), out = new Set();
  for (let f = 0; f < total; f += STEP) out.add(f);
  for (const b of beats) { out.add(b.from); out.add(b.from + b.dur - 1); }
  for (const f of part) { out.add(f - 1); out.add(f + 1); }
  return [...out].filter((f) => f >= 0 && f < total && !inPart.has(f)).sort((a, b) => a - b);
}

/** Old frames can be reused only if every beat starts at the same frame and lasts as long. */
export const sameTiming = (a, b) => JSON.stringify(a.map(({id, from, dur}) => [id, from, dur])) === JSON.stringify(b.map(({id, from, dur}) => [id, from, dur]));

/** The beats that hold these frames, as "id (1.2-3.4 s)". */
export const nameFrames = (beats, frames) => beats.filter((b) => frames.some((f) => f >= b.from && f < b.from + b.dur)).map((b) => `${b.id} (${(b.from / 30).toFixed(1)}-${((b.from + b.dur) / 30).toFixed(1)} s)`);
