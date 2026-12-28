import React from 'react';
import {HAIR, SKIN} from './theme';

// A 2D skeletal puppet drawn with thick aliased strokes => pixel-art characters.
// Local space: hip at (0,0), facing right, y down. Angles in degrees: 0 = down, 90 = right (forward), 180 = up, -90 = back.
export type Pose = {torso: number; tilt: number; armB: [number, number]; armF: [number, number]; legB: [number, number]; legF: [number, number]};

export const POSES: Record<string, Pose> = {
  stand: {torso: 180, tilt: 0, armB: [8, 4], armF: [-6, -2], legB: [6, 0], legF: [-6, 0]},
  worried: {torso: 182, tilt: 8, armB: [8, 4], armF: [70, 200], legB: [6, 0], legF: [-6, 0]}, // hand to chin
  point: {torso: 180, tilt: 0, armB: [8, 4], armF: [95, 92], legB: [6, 0], legF: [-6, 0]},
  sit: {torso: 182, tilt: 0, armB: [15, 75], armF: [10, 70], legB: [86, 4], legF: [92, 0]},
  slump: {torso: 196, tilt: 42, armB: [2, 0], armF: [-4, 2], legB: [80, 8], legF: [86, 4]},
  kneel: {torso: 176, tilt: 6, armB: [20, 40], armF: [35, 70], legB: [2, -90], legF: [12, -90]},
  lean: {torso: 150, tilt: 18, armB: [30, 20], armF: [40, 30], legB: [2, -90], legF: [14, -90]},
  sitFloor: {torso: 182, tilt: 4, armB: [-25, -20], armF: [25, 60], legB: [88, 88], legF: [92, 92]}, // on the ground, legs straight
  propped: {torso: 228, tilt: -28, armB: [-50, -20], armF: [30, 50], legB: [86, 86], legF: [90, 90]}, // half-sitting, back leaned (breathing trouble)
  lie: {torso: 180, tilt: 0, armB: [3, 0], armF: [-3, 0], legB: [2, 0], legF: [-2, 0]}, // use with rot={-90}
  legsUp: {torso: 180, tilt: 0, armB: [3, 0], armF: [-3, 0], legB: [42, 42], legF: [46, 46]}, // with rot={-90}: lying, legs raised ~45°
  fallen: {torso: 180, tilt: 0, armB: [40, 60], armF: [-30, -10], legB: [12, 0], legF: [-10, 5]}, // with rot={-90}
};

/** Floor-to-hip height for a pose (multiply by s). Place: y = floorY - HIP[pose] * s. */
export const HIP = {stand: 48, worried: 48, point: 48, kneel: 24, lean: 24, sit: 24, slump: 22, sitFloor: 5, propped: 5, lie: 9, fallen: 9, legsUp: 9} as const;
export type PoseName = keyof typeof HIP;

/**
 * Props for a person falling from standing (t = 0) to lying on the floor (t = 1). The feet stay at (x, floorY)
 * and the body pivots over them (like a real collapse); side -1 = falls to the left (head left, like `lie`).
 */
export const fall = (t: number, x: number, floorY: number, s = 1.6, side: 1 | -1 = -1) => {
  const k = Math.max(0, Math.min(1, t));
  const e = k * k; // gravity: slow start, fast end
  const th = side * 90 * e;
  const L = 48 * s, r = (th * Math.PI) / 180;
  return {x: x + L * Math.sin(r), y: floorY - L * Math.cos(r) - 9 * s * e, rot: th, pose: mixPose('stand', 'lie', k)};
};

export const mixPose = (a: Pose | string, b: Pose | string, t: number): Pose => {
  const A = typeof a === 'string' ? POSES[a] : a;
  const B = typeof b === 'string' ? POSES[b] : b;
  const k = Math.max(0, Math.min(1, t));
  const m = (x: number, y: number) => x + (y - x) * k;
  const m2 = (x: [number, number], y: [number, number]): [number, number] => [m(x[0], y[0]), m(x[1], y[1])];
  return {torso: m(A.torso, B.torso), tilt: m(A.tilt, B.tilt), armB: m2(A.armB, B.armB), armF: m2(A.armF, B.armF), legB: m2(A.legB, B.legB), legF: m2(A.legF, B.legF)};
};

/** Walking pose; phase in cycles (e.g. sec * 1.6). */
export const walkPose = (phase: number): Pose => {
  const s = Math.sin(phase * Math.PI * 2);
  return {torso: 178, tilt: 0, armB: [-20 * s, -10 * s - 5], armF: [20 * s, 10 * s - 5], legB: [24 * s, 24 * s - Math.max(0, s) * 30], legF: [-24 * s, -24 * s - Math.max(0, -s) * 30]};
};

type V = [number, number];
const D = Math.PI / 180;
const dir = (a: number, l: number): V => [Math.sin(a * D) * l, Math.cos(a * D) * l];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1]];
const L = {torso: 34, upper: 17, fore: 16, thigh: 24, shin: 24, foot: 7, head: 10};

/** 2-bone IK: elbow position so that the hand reaches `t` from shoulder `s`. bend: 1 or -1. */
function ik(s: V, t: V, l1: number, l2: number, bend: number): [V, V] {
  const dx = t[0] - s[0], dy = t[1] - s[1];
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
  const base = Math.atan2(dy, dx);
  const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const e: V = [s[0] + Math.cos(base + bend * a) * l1, s[1] + Math.sin(base + bend * a) * l1];
  const h: V = [s[0] + Math.cos(base) * d, s[1] + Math.sin(base) * d];
  return [e, h];
}

const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};

export type PersonProps = {
  x: number; y: number; s?: number; facing?: 1 | -1; rot?: number;
  pose?: Pose | string;
  /** World-space targets for the hands (IK). Overrides the arm angles. */
  handF?: V; handB?: V;
  skin?: string; hair?: string; hairStyle?: 'short' | 'long' | 'bun' | 'curly' | 'bald' | 'cap'; capColor?: string; // cap: own colour, else the hair colour
  shirt?: string; pants?: string; shoes?: string; sleeves?: 'short' | 'long';
  eyes?: 'open' | 'closed' | 'wide' | 'x' | 'half'; mouth?: 'flat' | 'open' | 'smile' | 'frown' | 'droop' | 'o';
  brow?: 'none' | 'worried' | 'angry';
  sweat?: boolean; pale?: number; // 0..1 face goes gray-blue
  hold?: 'phone' | 'none';
  phoneText?: string;
  opacity?: number;
};

export const Person: React.FC<PersonProps> = (p) => {
  const {x, y, s = 1.6, facing = 1, rot = 0} = p;
  const pose = typeof p.pose === 'string' || !p.pose ? POSES[(p.pose as string) ?? 'stand'] : p.pose;
  const skin = p.skin ?? SKIN[1];
  const face = p.pale ? mixHex(skin, '#9aa3b8', p.pale) : skin;
  const hair = p.hair ?? HAIR.black;
  const shirt = p.shirt ?? '#3f7fd1';
  const pants = p.pants ?? '#2c3350';
  const shoes = p.shoes ?? '#e8e8ee';
  const OL = '#0b0d1a';

  // world -> local (inverse of translate, rotate, scale(facing*s, s))
  const toLocal = (w: V): V => {
    const dx = w[0] - x, dy = w[1] - y;
    const c = Math.cos(-rot * D), sn = Math.sin(-rot * D);
    const rx = dx * c - dy * sn, ry = dx * sn + dy * c;
    return [rx / (facing * s), ry / s];
  };

  const neck = dir(pose.torso, L.torso);
  const sh = dir(pose.torso, L.torso - 3);
  const headC = add(neck, dir(pose.torso + pose.tilt, L.head + 1));
  const headRot = pose.torso + pose.tilt - 180;
  const arm = (ang: [number, number], target: V | undefined, off: number): [V, V, V] => {
    const S = add(sh, [off, 0]);
    if (target) {
      const [e, h] = ik(S, toLocal(target), L.upper, L.fore, -1);
      return [S, e, h];
    }
    const e = add(S, dir(ang[0], L.upper));
    return [S, e, add(e, dir(ang[1], L.fore))];
  };
  const leg = (ang: [number, number], off: number): [V, V, V, V] => {
    const H: V = [off, 0];
    const K = add(H, dir(ang[0], L.thigh));
    const A = add(K, dir(ang[1], L.shin));
    return [H, K, A, add(A, dir(ang[1] + 90, L.foot))];
  };
  const aB = arm(pose.armB, p.handB, -2);
  const aF = arm(pose.armF, p.handF, 2);
  const lB = leg(pose.legB, -2);
  const lF = leg(pose.legF, 2);
  const longSleeve = p.sleeves === 'long';

  const seg = (a: V, b: V, w: number, col: string, key: string, outline: boolean) => (
    <line key={key} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={outline ? OL : col} strokeWidth={outline ? w + 2 : w} strokeLinecap="round" />
  );
  const limbs = (outline: boolean, which: 'back' | 'front') => {
    const arm_ = which === 'back' ? aB : aF;
    const leg_ = which === 'back' ? lB : lF;
    const dk = which === 'back' ? 0.78 : 1;
    return [
      seg(leg_[0], leg_[1], 9, shade(pants, dk), `${which}t`, outline),
      seg(leg_[1], leg_[2], 8, shade(pants, dk), `${which}s`, outline),
      seg(leg_[2], leg_[3], 5, shade(shoes, dk), `${which}f`, outline),
      seg(arm_[0], arm_[1], 7, shade(shirt, dk), `${which}u`, outline),
      seg(arm_[1], arm_[2], 6, shade(longSleeve ? shirt : skin, dk), `${which}a`, outline),
      seg(arm_[2], arm_[2], 6, shade(skin, dk), `${which}h`, outline),
    ];
  };
  const torso = (outline: boolean) => [
    seg([0, 0], sh, 18, shirt, 'torso', outline),
    seg([0, 0], dir(pose.torso, 6), 18, pants, 'pelvis', outline),
  ];
  const head = (
    <g transform={`translate(${headC[0]} ${headC[1]}) rotate(${headRot})`}>
      <Head skin={face} hair={hair} capColor={p.capColor} style={p.hairStyle ?? 'short'} eyes={p.eyes ?? 'open'} mouth={p.mouth ?? 'flat'} brow={p.brow ?? 'none'} sweat={p.sweat} OL={OL} />
    </g>
  );
  const phone = p.hold === 'phone' ? (
    <g transform={`translate(${aF[2][0]} ${aF[2][1]})`}>
      <rect x={-2} y={-5} width={5} height={9} fill={OL} />
      <rect x={-1} y={-4} width={3} height={6} fill="#6be08a" />
    </g>
  ) : null;

  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${facing * s} ${s})`} opacity={p.opacity ?? 1}>
      {limbs(true, 'back')}
      {limbs(false, 'back')}
      {torso(true)}
      {torso(false)}
      {limbs(true, 'front').slice(0, 3)}
      {limbs(false, 'front').slice(0, 3)}
      {head}
      {limbs(true, 'front').slice(3)}
      {limbs(false, 'front').slice(3)}
      {phone}
    </g>
  );
};

const Head: React.FC<{skin: string; hair: string; style: string; eyes: string; mouth: string; brow: string; sweat?: boolean; OL: string; capColor?: string}> = ({
  skin, hair, style, eyes, mouth, brow, sweat, OL, capColor,
}) => {
  const dark = '#1a1420';
  const r = L.head;
  return (
    <g>
      {style === 'long' && <rect x={-r - 1} y={-2} width={8} height={17} fill={hair} stroke={OL} strokeWidth={1} />}
      {style === 'bun' && <circle cx={-r + 1} cy={-r + 2} r={4.5} fill={hair} stroke={OL} strokeWidth={1} />}
      <circle r={r + 1} fill={OL} />
      {style === 'curly' ? (
        <>
          {[[-6, -7], [0, -9], [6, -7], [-9, -1], [-8, 5]].map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r={5} fill={hair} />)}
        </>
      ) : style !== 'bald' && <circle r={r + 0.5} fill={hair} />}
      <circle cx={style === 'bald' ? 0 : 2} cy={style === 'bald' ? 0 : 2} r={style === 'bald' ? r : r - 1.5} fill={skin} />
      {style === 'cap' && <path d={`M${-r} -2 L${-r} ${-r + 3} L${r - 2} ${-r + 1} L${r + 5} -1 Z`} fill={capColor ?? hair} stroke={OL} strokeWidth={1} />}
      <rect x={r - 0.5} y={0} width={2} height={3} fill={skin} />
      <rect x={-2} y={0} width={2} height={4} fill={shade(skin, 0.8)} />
      {eyes === 'open' && <rect x={4} y={-2} width={2} height={3} fill={dark} />}
      {eyes === 'wide' && <><rect x={3} y={-3} width={4} height={4} fill="#fff" /><rect x={5} y={-2} width={2} height={2} fill={dark} /></>}
      {eyes === 'half' && <rect x={4} y={-1} width={3} height={2} fill={dark} />}
      {eyes === 'closed' && <rect x={3} y={0} width={4} height={1} fill={dark} />}
      {eyes === 'x' && <path d="M3 -2 l3 3 M6 -2 l-3 3" stroke={dark} strokeWidth={1} />}
      {brow === 'worried' && <path d="M3 -5 L7 -4" stroke={dark} strokeWidth={1} />}
      {brow === 'angry' && <path d="M3 -4 L7 -5" stroke={dark} strokeWidth={1} />}
      {mouth === 'flat' && <rect x={5} y={5} width={3} height={1} fill={dark} />}
      {mouth === 'open' && <rect x={5} y={4} width={3} height={3} fill={dark} />}
      {mouth === 'o' && <rect x={6} y={4} width={2} height={2} fill={dark} />}
      {mouth === 'smile' && <path d="M4 4 L5 6 L8 6 L9 4" fill="none" stroke={dark} strokeWidth={1} />}
      {mouth === 'frown' && <path d="M4 7 L5 5 L8 5 L9 7" fill="none" stroke={dark} strokeWidth={1} />}
      {mouth === 'droop' && <path d="M8 5 L5 6 L4 8" fill="none" stroke={dark} strokeWidth={1} />}
      {sweat && <><rect x={-5} y={-8} width={2} height={3} fill="#7fd8f0" /><rect x={-5} y={-9} width={1} height={1} fill="#c8f2ff" /></>}
    </g>
  );
};

export function mixHex(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (sh: number) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t);
  return `#${[16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, '0')).join('')}`;
}
