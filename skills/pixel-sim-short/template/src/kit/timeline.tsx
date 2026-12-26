import React, {createContext, useContext} from 'react';
import {useCurrentFrame} from 'remotion';
import {plain} from './font';
import {FPS, Tone} from './theme';

// ---------------------------------------------------------------- episode spec (episode.json)
export type SfxRef = string | {id: string; at?: number; vol?: number; loop?: boolean; len?: number};
export type Side = {bar?: number; clock?: [number, number]; clockFormat?: 'ms' | 'hm'; text?: string; status?: string; tone?: Tone};
export type BeatKind = 'hook' | 'caption' | 'fail' | 'rewind' | 'compare' | 'rule' | 'summary' | 'poll';
export type Beat = {
  id: string;
  kind?: BeatKind; // default 'caption'
  text?: string; // markup: {r}..{/} {g} {y} {p} {c} {o} {w} {d}
  sec?: number; // override the automatic duration
  meter?: number; // HUD left value (animates from the previous value)
  meterTone?: Tone;
  side?: Side; // HUD right block
  flat?: boolean; // ECG line goes flat
  badge?: string; // small top-left badge, e.g. "▶▶ 9 HOURS LATER"
  sfx?: SfxRef[];
  // kind-specific
  to?: string; // rewind: beat id the scene rewinds to
  bad?: string; good?: string; badAt?: string; goodAt?: string; // compare
  options?: [string, string]; pick?: 0 | 1; // poll
};
export type Episode = {
  id: string;
  handle: string;
  music?: 'tense' | 'chip' | 'none';
  musicVol?: number;
  hud?: {meter: {label: string; unit?: string; decimals?: number; good?: 'high' | 'low'; max?: number}; side?: {label: string}; tags?: string[]};
  beats: Beat[];
  post?: {title?: string; caption?: string; hashtags?: string[]; sources?: string[]};
};

// ---------------------------------------------------------------- durations
export const TYPE_CPS = 32; // typewriter characters per second
export const typeSec = (text = '') => plain(text).length / TYPE_CPS;

export function autoSec(b: Beat): number {
  if (b.sec) return b.sec;
  const words = plain(b.text ?? '').split(/\s+/).filter(Boolean).length;
  switch (b.kind ?? 'caption') {
    case 'hook': return Math.max(2.4, 1.2 + words * 0.22);
    case 'rewind': return 1.6;
    case 'compare': return 3.2;
    case 'rule': return Math.max(2.6, 1.4 + words * 0.25);
    case 'poll': return 3.6;
    case 'fail': return Math.max(3.2, typeSec(b.text) + 1.4 + words * 0.2);
    default: return Math.max(2.2, typeSec(b.text) + 1.0 + words * 0.2);
  }
}

export type TimedBeat = Beat & {i: number; from: number; dur: number}; // frames
export type Timeline = {beats: TimedBeat[]; total: number; byId: Record<string, TimedBeat>};

export function buildTimeline(ep: Episode): Timeline {
  let f = 0;
  const beats = ep.beats.map((b, i) => {
    const dur = Math.round(autoSec(b) * FPS);
    const tb = {...b, i, from: f, dur};
    f += dur;
    return tb;
  });
  const byId = Object.fromEntries(beats.map((b) => [b.id, b]));
  return {beats, total: f, byId};
}

// ---------------------------------------------------------------- context for scenes
export type BeatCtx = {
  ep: Episode;
  tl: Timeline;
  frame: number; // scene frame (may be overridden for rewind/compare/poll)
  beat: TimedBeat; // beat at `frame`
  t: number; // seconds since the beat started
  p: number; // 0..1 progress in the beat
  sec: number; // seconds since the start of the video
  /** seconds since beat `id` started (negative = not yet). */
  since: (id: string) => number;
  /** 0..1 progress of beat `id` (0 before, 1 after). */
  prog: (id: string) => number;
  /** true when the current beat is `id` or later. */
  after: (id: string) => boolean;
};

const Ctx = createContext<BeatCtx | null>(null);

export function makeCtx(ep: Episode, tl: Timeline, frame: number): BeatCtx {
  const fr = Math.max(0, Math.min(tl.total - 1, frame));
  const beat = tl.beats.find((b) => fr >= b.from && fr < b.from + b.dur) ?? tl.beats[tl.beats.length - 1];
  const get = (id: string) => {
    const b = tl.byId[id];
    if (!b) throw new Error(`episode.json: unknown beat id "${id}"`);
    return b;
  };
  return {
    ep, tl, frame: fr, beat,
    t: (fr - beat.from) / FPS,
    p: (fr - beat.from) / beat.dur,
    sec: fr / FPS,
    since: (id) => (fr - get(id).from) / FPS,
    prog: (id) => {
      const b = get(id);
      return Math.max(0, Math.min(1, (fr - b.from) / b.dur));
    },
    after: (id) => fr >= get(id).from,
  };
}

export const BeatProvider: React.FC<{value: BeatCtx; children: React.ReactNode}> = ({value, children}) => (
  <Ctx.Provider value={value}>{children}</Ctx.Provider>
);

/** Use inside Scene components. */
export function useBeat(): BeatCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useBeat() outside an Episode');
  return v;
}

/** Real (not overridden) video frame, for overlays. */
export const useVideoFrame = () => useCurrentFrame();

// ---------------------------------------------------------------- small math helpers for scenes
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const ease = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** ease from 0 to 1 over `d` seconds starting `s` seconds after beat `id` started. */
export const ramp = (ctx: BeatCtx, id: string, d = 0.6, s = 0) => ease((ctx.since(id) - s) / d);
