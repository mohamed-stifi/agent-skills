import React, {createContext, useContext} from 'react';
import {useCurrentFrame} from 'remotion';
import {FPS, Tone} from './theme';
import {autoSec as autoSecJs, typeSec as typeSecJs, TYPE_CPS as CPS} from './durations.js';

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
  silent?: boolean; // caption beat on purpose without text: the picture speaks
  hudText?: string; // shown instead of the number, e.g. "??" or "MIN 5" (textStyle big)
  shade?: number; // fail beat: strength of the dither darkening, 0..1 (default 1, 0 = off)
  flat?: boolean; // ECG line goes flat
  badge?: string; // small top-left badge / shot timer, e.g. "▶▶ 9 HOURS LATER"
  labels?: Label[]; // shot labels with leader lines, drawn by the kit (no Scene code)
  say?: string; // optional voice line (local Kokoro TTS); defaults to the caption when the episode has voice
  sfx?: SfxRef[];
  // kind-specific
  to?: string; // rewind: beat id the scene rewinds to
  bad?: string; good?: string; badAt?: string; goodAt?: string; // compare
  options?: [string, string]; pick?: 0 | 1; // poll
};
export type Label = {text: string; x: number; y: number; tx: number; ty: number; tone?: Tone; at?: number};
export type Episode = {
  id: string;
  handle: string;
  voice?: {enabled: boolean; name?: string; speed?: number}; // optional local TTS (scripts/voice.sh)
  hookStyle?: 'card' | 'big'; // big = phone-size hook text + HUD from frame 0 (needs `meter` on the hook beat)
  textStyle?: 'small' | 'big'; // big = captions x2 with an outline, whole at once, and a HUD with one number and one word
  cover?: number; // seconds of the frame used as cover (default about 1 s)
  value?: string; // what the viewer will tell a friend (value gate, required with textStyle big)
  target?: [number, number]; // wanted total seconds, read by scripts/check.mjs and qc.mjs
  music?: 'tense' | 'chip' | 'none';
  musicVol?: number;
  autoSfx?: boolean; // false = only the sounds written in the beats
  hud?: {meter: {label: string; unit?: string; decimals?: number; good?: 'high' | 'low'; max?: number}; side?: {label: string}; tags?: string[]};
  beats: Beat[];
  post?: {title?: string; caption?: string; hashtags?: string[]; sources?: string[]; [field: string]: string | string[] | undefined}; // extra fields fill templates/post.txt
};

// ---------------------------------------------------------------- durations (shared with the Node scripts)
export const TYPE_CPS: number = CPS;
export const typeSec = (text = ''): number => typeSecJs(text);
export type VoiceTimes = Record<string, number>; // beat id -> seconds of voice
export const autoSec = (b: Beat, voice: VoiceTimes = {}): number => autoSecJs(b, voice);

export type TimedBeat = Beat & {i: number; from: number; dur: number}; // frames
export type Timeline = {beats: TimedBeat[]; total: number; byId: Record<string, TimedBeat>};

export function buildTimeline(ep: Episode, voice: VoiceTimes = {}): Timeline {
  let f = 0;
  const beats = ep.beats.map((b, i) => {
    const dur = Math.round(autoSec(b, voice) * FPS);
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
