import React, {useId} from 'react';
import {Callout} from './ui';
import {C} from './theme';
import {mixHex} from './person';

/**
 * X-ray lens: a circle that shows the inside of the body at (x, y).
 * Children are drawn in lens space: (0,0) = lens center, radius r. `open` 0..1 animates the pop-in.
 */
export const Lens: React.FC<{x: number; y: number; r: number; open?: number; label?: string; labelAt?: [number, number]; labelColor?: string; children?: React.ReactNode}> = ({
  x, y, r, open = 1, label, labelAt, labelColor = C.text, children,
}) => {
  const id = useId().replace(/:/g, '');
  if (open <= 0.01) return null;
  const k = open < 1 ? 1 - Math.pow(1 - open, 3) : 1;
  const rr = Math.max(1, Math.round(r * k));
  return (
    <g>
      <clipPath id={`lens${id}`}><circle cx={x} cy={y} r={rr} /></clipPath>
      <circle cx={x} cy={y} r={rr} fill="#0f1428" opacity={0.96} />
      <g clipPath={`url(#lens${id})`}>
        <g transform={`translate(${x} ${y}) scale(${k})`}>{children}</g>
      </g>
      <circle cx={x} cy={y} r={rr} fill="none" stroke="#c8d0f0" strokeWidth={1} opacity={0.8} />
      {label && labelAt && k > 0.95 && <Callout text={label} x={x} y={y - rr} tx={labelAt[0]} ty={labelAt[1]} color={labelColor} />}
    </g>
  );
};

/** Pixel heart that beats. `bpm` 0 = stopped (gray). */
export const Heart: React.FC<{x?: number; y?: number; size?: number; bpm?: number; sec: number; color?: string}> = ({x = 0, y = 0, size = 1, bpm = 70, sec, color = C.p}) => {
  const ph = bpm > 0 ? (sec * bpm) / 60 : 0;
  const beat = bpm > 0 ? (ph % 1 < 0.12 ? 1.15 : ph % 1 < 0.24 ? 1.05 : 1) : 1;
  const col = bpm > 0 ? color : '#6b6f86';
  const s = size * beat;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 9 L-9 0 L-9 -4 L-6 -7 L-3 -7 L0 -4 L3 -7 L6 -7 L9 -4 L9 0 Z" fill={col} stroke="#2a0f1e" strokeWidth={1} />
      <rect x={-6} y={-5} width={2} height={2} fill="#ffffff" opacity={0.6} />
    </g>
  );
};

/** Brain seen from the side. health 1 = pink, 0 = gray. `dead` 0..1 grows a dark gray zone at the back. */
export const Brain: React.FC<{x?: number; y?: number; size?: number; health?: number; dead?: number}> = ({x = 0, y = 0, size = 1, health = 1, dead = 0}) => {
  const col = mixHex('#6d7088', '#f08cb4', Math.max(0, Math.min(1, health)));
  const fold = mixHex('#4a4c60', '#b04a7c', Math.max(0, Math.min(1, health)));
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M-20 4 L-21 -4 L-17 -11 L-9 -15 L2 -16 L12 -13 L19 -7 L21 1 L18 7 L10 10 L-2 10 L-12 9 Z" fill={col} stroke="#2a1830" strokeWidth={1} />
      {dead > 0 && <ellipse cx={-10} cy={-2} rx={11 * dead} ry={9 * dead} fill="#3c3e52" opacity={0.95} />}
      <path d="M-15 -6 l4 -3 l4 3 l4 -3 l4 3 l4 -3 l4 3 l4 -3 M-14 2 l4 -3 l4 3 l4 -3 l4 3 l4 -3 l4 3" fill="none" stroke={fold} strokeWidth={1} />
      <path d="M2 10 L4 16 L8 16 L7 10" fill={mixHex('#6d7088', '#e07aa0', health)} stroke="#2a1830" strokeWidth={1} />
    </g>
  );
};

/** Two lungs; `o2` 0..1 sets how many oxygen dots are inside. */
export const Lungs: React.FC<{x?: number; y?: number; size?: number; o2?: number; sec: number; breathing?: boolean}> = ({x = 0, y = 0, size = 1, o2 = 1, sec, breathing = true}) => {
  const b = breathing ? 1 + 0.05 * Math.sin(sec * 2.4) : 1;
  const dots = Array.from({length: 18}, (_, i) => [((i * 37) % 24) - 12, ((i * 53) % 22) - 6] as [number, number]);
  return (
    <g transform={`translate(${x} ${y}) scale(${size * b} ${size})`}>
      <path d="M-3 -16 L-3 -6 M3 -16 L3 -6 M0 -18 L0 -10" stroke="#e8e0f0" strokeWidth={2} />
      <path d="M-3 -8 L-12 -6 L-16 2 L-16 14 L-10 16 L-4 12 Z" fill="#e88a98" stroke="#3a1420" strokeWidth={1} />
      <path d="M3 -8 L12 -6 L16 2 L16 14 L10 16 L4 12 Z" fill="#e88a98" stroke="#3a1420" strokeWidth={1} />
      {dots.slice(0, Math.round(o2 * dots.length)).map(([dx, dy], i) => (
        <rect key={i} x={dx + (dx < 0 ? -2 : 2)} y={dy + 1} width={2} height={2} fill={C.c} />
      ))}
    </g>
  );
};

/**
 * Blood (or air/water) flowing along a polyline. `speed` px/s; `blockAt` 0..1 = position of a clot/blockage:
 * dots stop there and the vessel after it fades. Coordinates in the parent space (e.g. lens space).
 */
export const Flow: React.FC<{pts: [number, number][]; sec: number; color?: string; dot?: string; width?: number; speed?: number; gap?: number; blockAt?: number; amount?: number}> = ({
  pts, sec, color = '#a3203a', dot = '#ff6b7a', width = 4, speed = 30, gap = 7, blockAt, amount = 1,
}) => {
  const segs = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  const total = segs.reduce((a, b) => a + b, 0);
  const at = (d: number): [number, number] => {
    let r = d;
    for (let i = 0; i < segs.length; i++) {
      if (r <= segs[i]) {
        const t = r / segs[i];
        return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
      }
      r -= segs[i];
    }
    return pts[pts.length - 1];
  };
  const stop = blockAt !== undefined ? blockAt * total : total;
  const n = Math.floor(total / gap);
  const dots: React.ReactNode[] = [];
  for (let i = 0; i < n * amount; i++) {
    let d = (i * gap + sec * speed) % total;
    if (d > stop) {
      // dots pile up before the blockage
      d = Math.max(0, stop - ((i * 2) % 12));
    }
    const [px, py] = at(d);
    dots.push(<rect key={i} x={Math.round(px - 1)} y={Math.round(py - 1)} width={2} height={2} fill={dot} />);
  }
  const path = pts.map((p) => p.join(',')).join(' ');
  const clot = blockAt !== undefined ? at(stop) : null;
  return (
    <g>
      <polyline points={path} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" opacity={0.85} />
      {clot && <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="#3a2a3a" strokeWidth={width} strokeDasharray={`0 ${stop} ${total}`} />}
      {dots}
      {clot && <rect x={clot[0] - 3} y={clot[1] - 3} width={6} height={6} fill="#5a1020" stroke="#1a0408" strokeWidth={1} />}
    </g>
  );
};

/** Long bone, optional crack (0..1 opens a gap). */
export const Bone: React.FC<{x?: number; y?: number; len?: number; angle?: number; crack?: number}> = ({x = 0, y = 0, len = 50, angle = 0, crack = 0}) => {
  const g = Math.round(crack * 4);
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <rect x={-len / 2} y={-3} width={len / 2 - g / 2} height={6} fill="#efe6d2" stroke="#3a3020" strokeWidth={1} />
      <rect x={g / 2} y={-3} width={len / 2 - g / 2} height={6} fill="#efe6d2" stroke="#3a3020" strokeWidth={1} />
      <circle cx={-len / 2} cy={-3} r={4} fill="#efe6d2" stroke="#3a3020" strokeWidth={1} />
      <circle cx={-len / 2} cy={3} r={4} fill="#efe6d2" stroke="#3a3020" strokeWidth={1} />
      <circle cx={len / 2} cy={-3} r={4} fill="#efe6d2" stroke="#3a3020" strokeWidth={1} />
      <circle cx={len / 2} cy={3} r={4} fill="#efe6d2" stroke="#3a3020" strokeWidth={1} />
      {crack > 0 && <path d={`M${-g / 2 - 1} -3 l2 2 l-2 2 l2 2`} stroke="#ff5f5a" strokeWidth={1} fill="none" />}
    </g>
  );
};

/** Silhouette of a body inside a lens (head + torso), for "inside her chest" shots. */
export const BodyGhost: React.FC<{x?: number; y?: number; size?: number; rot?: number}> = ({x = 0, y = 0, size = 1, rot = 0}) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${size})`} opacity={0.55}>
    <circle cx={0} cy={-38} r={10} fill="#2a3150" />
    <rect x={-13} y={-26} width={26} height={40} fill="#2a3150" />
    <rect x={-11} y={14} width={9} height={36} fill="#2a3150" />
    <rect x={2} y={14} width={9} height={36} fill="#2a3150" />
  </g>
);

/** Throat seen in cross-section (lens space): `swell` 0..1 closes the airway. */
export const Airway: React.FC<{size?: number; swell?: number; sec: number}> = ({size = 1, swell = 0, sec}) => {
  const open = Math.max(2, Math.round(14 * (1 - swell * 0.85)));
  const breath = 1 + 0.06 * Math.sin(sec * 3);
  return (
    <g transform={`scale(${size})`}>
      <circle r={30} fill="#e07a8a" stroke="#3a1420" strokeWidth={1} />
      <circle r={22 + swell * 4} fill="#f09aa8" />
      <circle r={open * breath} fill="#10142a" stroke="#ffd0d8" strokeWidth={1} />
      {swell > 0.3 && [0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={Math.cos(i) * 18 - 1} y={Math.sin(i) * 18 - 1} width={2} height={2} fill="#ffffff" opacity={0.7} />)}
    </g>
  );
};
