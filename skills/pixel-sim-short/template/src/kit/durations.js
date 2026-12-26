// Single source of truth for beat durations. Plain JS so both the kit (TS) and the Node scripts
// (check.mjs, render.sh) import the same code.
export const FPS = 30;
export const TYPE_CPS = 32; // typewriter characters per second
export const VOICE_PAD = 0.45; // seconds of air after a voiced line

/** @param {string} [t] */
export const plain = (t = '') => t.replace(/\{[rgypcowd/]\}/g, '');
/** @param {string} [t] */
export const words = (t = '') => plain(t).split(/\s+/).filter(Boolean).length;
/** @param {string} [t] */
export const typeSec = (t = '') => plain(t).length / TYPE_CPS;

/**
 * Seconds a beat lasts. A voiced line (voice[beat.id] seconds) makes the beat at least that long.
 * @param {{kind?: string, text?: string, sec?: number, id: string}} b
 * @param {Record<string, number>} [voice]
 */
export function autoSec(b, voice = {}) {
  let s;
  if (b.sec) s = b.sec;
  else {
    const w = words(b.text);
    switch (b.kind ?? 'caption') {
      case 'hook': s = Math.max(2.4, 1.2 + w * 0.22); break;
      case 'rewind': s = 1.6; break;
      case 'compare': s = 3.2; break;
      case 'rule': s = Math.max(2.6, 1.4 + w * 0.25); break;
      case 'poll': s = 3.6; break;
      case 'fail': s = Math.max(3.2, typeSec(b.text) + 1.4 + w * 0.2); break;
      default: s = Math.max(2.2, typeSec(b.text) + 1.0 + w * 0.2);
    }
  }
  const v = voice[b.id];
  return v ? Math.max(s, v + VOICE_PAD) : s;
}

/**
 * Frame ranges for all beats.
 * @param {{beats: any[]}} ep
 * @param {Record<string, number>} [voice]
 */
export function frames(ep, voice = {}) {
  let f = 0;
  return ep.beats.map((b) => {
    const dur = Math.round(autoSec(b, voice) * FPS);
    const r = {id: b.id, from: f, dur};
    f += dur;
    return r;
  });
}
