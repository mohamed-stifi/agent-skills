import React, {useId} from 'react';
import LAYERS from './layers.gen.json';
import {BeatCtx, ease} from './timeline';
import {VW} from './theme';
import {mixHex} from './person';

// ---------------------------------------------------------------- cross-section of the body (8bit-style)
// Layers are PNG tiles in public/layers/ (made by scripts/make_layers.mjs; repaint them in Pixelorama if you like).
export type Tissue = 'epidermis' | 'dermis' | 'vessel' | 'fat' | 'muscle' | 'bone' | 'nerve' | 'alveoli';
type LayerData = {w: number; h: number; paths: Record<string, string>};
const DATA = LAYERS as unknown as Record<string, LayerData>;
export const TISSUE_H = Object.fromEntries(Object.entries(DATA).map(([k, v]) => [k, v.h])) as Record<Tissue, number>;
export type LayerSpec = {t: Tissue; h?: number};
export type LaidLayer = LayerSpec & {y0: number; y1: number; i: number};

/** Where each layer sits: use it to put cells inside the vessel band, labels on the fat, etc. */
export function layout(y: number, layers: LayerSpec[]): LaidLayer[] {
  let yy = y;
  return layers.map((l, i) => {
    const h = l.h ?? TISSUE_H[l.t];
    const r = {...l, h, y0: yy, y1: yy + h, i};
    yy += h;
    return r;
  });
}

/**
 * Horizontal slice of tissue layers from y downwards, x from `x` to `x + w`.
 * - `scroll` slides the tiles (px) — e.g. sec * 6 for a slow drift.
 * - `cut` opens a V wound: centre x, half-width at the surface, depth (px), `fill` 0..1 blood rising, `heal` 0..1 closes it.
 * - `tint` washes every layer toward a color (frost cyan, burn orange, dead gray), amount 0..1.
 */
export const CrossSection: React.FC<{
  y: number; layers: LayerSpec[]; x?: number; w?: number; scroll?: number;
  cut?: {x: number; hw: number; depth: number; fill?: number; heal?: number};
  tint?: {color: string; amount: number};
}> = ({y, layers, x = 0, w = VW, scroll = 0, cut, tint}) => {
  const L = layout(y, layers);
  const uid = useId().replace(/:/g, '');
  const bottom = L[L.length - 1].y1;
  return (
    <g>
      <defs>
        {L.map((l) => {
          const d = DATA[l.t];
          return (
            <pattern key={l.i} id={`tl${uid}${l.i}`} patternUnits="userSpaceOnUse" width={d.w} height={d.h} x={x - scroll} y={l.y0}>
              {Object.entries(d.paths).map(([col, path]) => <path key={col} d={path} fill={col} />)}
            </pattern>
          );
        })}
      </defs>
      {L.map((l) => <rect key={l.i} x={x} y={l.y0} width={w} height={l.h} fill={`url(#tl${uid}${l.i})`} />)}
      {tint && tint.amount > 0 && <rect x={x} y={y} width={w} height={bottom - y} fill={tint.color} opacity={Math.min(0.8, tint.amount * 0.6)} />}
      {cut && <Wound {...cut} top={y} />}
    </g>
  );
};

const Wound: React.FC<{x: number; hw: number; depth: number; fill?: number; heal?: number; top: number}> = ({x, hw, depth, fill = 0, heal = 0, top}) => {
  const k = 1 - Math.max(0, Math.min(1, heal));
  if (k <= 0.02) return null;
  const h = hw * k, d = depth * (0.4 + 0.6 * k);
  const level = top + d - d * Math.max(0, Math.min(1, fill));
  const hwAt = (yy: number) => h * (1 - (yy - top) / d);
  return (
    <g>
      <polygon points={`${x - h},${top} ${x + h},${top} ${x},${top + d}`} fill="#16262e" />
      {fill > 0 && <polygon points={`${x - hwAt(level)},${level} ${x + hwAt(level)},${level} ${x},${top + d}`} fill="#9a1426" />}
      {heal > 0 && <polygon points={`${x - hw},${top} ${x - h},${top} ${x},${top + depth} ${x - hw * 0.2},${top + depth * 0.5}`} fill="#f2b0bc" opacity={0.45} />}
    </g>
  );
};

// ---------------------------------------------------------------- particles
export type CellKind = 'rbc' | 'platelet' | 'wbc' | 'bacteria' | 'virus' | 'ice' | 'uv' | 'o2' | 'co' | 'smoke' | 'water' | 'spark' | 'tear';
const hash = (i: number, s = 0) => {
  const v = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

const Cell: React.FC<{kind: CellKind; x: number; y: number; size?: number; i: number; sec: number}> = ({kind, x, y, size = 1, i, sec}) => {
  const X = Math.round(x), Y = Math.round(y);
  switch (kind) {
    case 'rbc': return <g><rect x={X - 2} y={Y - 1} width={5} height={3} fill="#e03a4e" /><rect x={X - 1} y={Y - 2} width={3} height={1} fill="#e03a4e" /><rect x={X - 1} y={Y + 2} width={3} height={1} fill="#e03a4e" /><rect x={X} y={Y} width={1} height={1} fill="#9a1426" /></g>;
    case 'platelet': return <rect x={X} y={Y} width={2} height={2} fill="#f6d65a" stroke="#8a6a1a" strokeWidth={0.5} />;
    case 'wbc': return <g><circle cx={X} cy={Y} r={4 * size} fill="#eef0fa" stroke="#8a90b8" strokeWidth={1} /><rect x={X - 2} y={Y - 1} width={2} height={2} fill="#8a52b0" /><rect x={X} y={Y} width={2} height={2} fill="#8a52b0" /></g>;
    case 'bacteria': return <g><rect x={X - 3} y={Y - 1} width={6} height={3} rx={1} fill="#6ac04a" stroke="#2a5a1a" strokeWidth={0.5} /><rect x={X + 3} y={Y + (Math.floor(sec * 8 + i) % 2)} width={2} height={1} fill="#2a5a1a" /></g>;
    case 'virus': return <g><circle cx={X} cy={Y} r={2.5 * size} fill="#a05ad0" />{[0, 1, 2, 3].map((k) => <rect key={k} x={X + Math.round(Math.cos(k * 1.57) * 4 * size)} y={Y + Math.round(Math.sin(k * 1.57) * 4 * size)} width={1} height={1} fill="#e0b0ff" />)}</g>;
    case 'ice': { const s = Math.max(1, Math.round(3 * size)); return <g><rect x={X - s} y={Y} width={2 * s + 1} height={1} fill="#dff6ff" /><rect x={X} y={Y - s} width={1} height={2 * s + 1} fill="#dff6ff" /><rect x={X} y={Y} width={1} height={1} fill="#7fd8f0" /></g>; }
    case 'uv': return <path d={`M${X} ${Y - 6} l2 2 l-2 2 l2 2 l-2 2`} stroke="#ffe25e" strokeWidth={1} fill="none" />;
    case 'o2': return <g><rect x={X - 2} y={Y} width={2} height={2} fill="#5fd6e6" /><rect x={X + 1} y={Y} width={2} height={2} fill="#5fd6e6" /></g>;
    case 'co': return <g><rect x={X - 2} y={Y} width={2} height={2} fill="#4a4a5a" /><rect x={X + 1} y={Y} width={2} height={2} fill="#ff5f5a" /></g>;
    case 'smoke': return <circle cx={X} cy={Y} r={3 + 3 * size} fill="#5a5e6e" opacity={0.55} />;
    case 'water': return <rect x={X} y={Y} width={2} height={3} fill="#5aa8f0" />;
    case 'tear': return <g><rect x={X - 1} y={Y - 1} width={3} height={1} fill="#ff5f5a" /><rect x={X} y={Y} width={2} height={1} fill="#7a0f1e" /></g>;
    case 'spark': return <rect x={X} y={Y} width={1} height={1} fill={hash(i, Math.floor(sec * 10)) > 0.5 ? '#ffe25e' : '#ffa24a'} />;
  }
};

/**
 * Deterministic particles.
 * - mode "flow": n cells stream through `area` [x0,y0,x1,y1] at `speed` px/s (negative = leftwards), with a little wobble.
 * - mode "gather": cells travel from random points in `from` to random points in `to` as `t` goes 0 -> 1, then stick
 *   there (platelets plugging a wound, white cells swarming bacteria, ice crystals packing a cell).
 * - mode "drift": cells float randomly inside `area` (smoke, gas molecules, bacteria waiting).
 * `amount` 0..1 hides part of the swarm (fewer cells = less blood, less oxygen); `size` grows each cell (ice crystals growing).
 */
export const Cells: React.FC<{
  kind: CellKind; n?: number; sec: number; mode?: 'flow' | 'gather' | 'drift';
  area?: [number, number, number, number]; from?: [number, number, number, number]; to?: [number, number, number, number];
  speed?: number; t?: number; amount?: number; size?: number; seed?: number;
}> = ({kind, n = 20, sec, mode = 'flow', area = [0, 0, VW, 10], from, to, speed = 30, t = 1, amount = 1, size = 1, seed = 1}) => {
  const out: React.ReactNode[] = [];
  const shown = Math.round(n * Math.max(0, Math.min(1, amount)));
  for (let i = 0; i < shown; i++) {
    let x: number, y: number;
    if (mode === 'flow') {
      const [x0, y0, x1, y1] = area;
      const w = x1 - x0;
      x = x0 + ((((hash(i, seed) * w + sec * speed * (0.8 + hash(i, seed + 3) * 0.4)) % w) + w) % w);
      y = y0 + 2 + hash(i, seed + 1) * (y1 - y0 - 4) + Math.sin(sec * 3 + i) * 0.8;
    } else if (mode === 'gather') {
      const A = from ?? area, B = to ?? area;
      const k = ease(t * (0.75 + hash(i, seed + 5) * 0.5));
      const ax = A[0] + hash(i, seed) * (A[2] - A[0]), ay = A[1] + hash(i, seed + 1) * (A[3] - A[1]);
      const bx = B[0] + hash(i, seed + 2) * (B[2] - B[0]), by = B[1] + hash(i, seed + 3) * (B[3] - B[1]);
      x = ax + (bx - ax) * k + (k < 1 ? Math.sin(sec * 5 + i) : 0);
      y = ay + (by - ay) * k;
    } else {
      const [x0, y0, x1, y1] = area;
      x = x0 + (x1 - x0) * (0.5 + 0.45 * Math.sin(sec * (0.4 + hash(i, seed) * 0.6) + i * 2.1));
      y = y0 + (y1 - y0) * (0.5 + 0.45 * Math.cos(sec * (0.3 + hash(i, seed + 1) * 0.5) + i * 1.3));
    }
    out.push(<Cell key={i} kind={kind} x={x} y={y} size={size} i={i} sec={sec} />);
  }
  return <g>{out}</g>;
};

// ---------------------------------------------------------------- camera keyframes
export type CamKey = {at: string; zoom: number; cx: number; cy: number; dur?: number};

/**
 * Camera moves written as keyframes on beats: at the start of beat `at` the camera glides (over `dur` s, default 0.8)
 * to {zoom, cx, cy}. Spread the result into <Camera {...cameraAt(ctx, keys)}>. Before the first key: zoom 1.
 */
export function cameraAt(ctx: BeatCtx, keys: CamKey[]): {zoom: number; cx: number; cy: number} {
  let cur = {zoom: 1, cx: VW / 2, cy: 240};
  for (const k of keys) {
    const s = ctx.since(k.at);
    if (s < 0) break;
    const e = ease(s / (k.dur ?? 0.8));
    cur = {zoom: cur.zoom + (k.zoom - cur.zoom) * e, cx: cur.cx + (k.cx - cur.cx) * e, cy: cur.cy + (k.cy - cur.cy) * e};
  }
  return cur;
}

/** Cold / heat / death color for skin and tissue: 0 = normal, 1 = full effect. */
export const frostColor = (base: string, k: number) => mixHex(base, '#dfe8f2', Math.max(0, Math.min(1, k)));
