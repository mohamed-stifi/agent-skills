import React, {useContext} from 'react';
import {MiniCtx} from './ui';
import {PixelText} from './font';
import {C, VH, VW} from './theme';
import {mixHex} from './person';

// ---------------------------------------------------------------- helpers
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Vertical gradient in hard bands with a 2-row checker dither between bands (classic pixel sky). */
export const DitherGrad: React.FC<{x?: number; y: number; w?: number; h: number; from: string; to: string; bands?: number}> = ({x = 0, y, w = VW, h, from, to, bands = 5}) => {
  const bh = h / bands;
  const out: React.ReactNode[] = [];
  for (let i = 0; i < bands; i++) {
    const col = mixHex(from, to, i / (bands - 1));
    out.push(<rect key={`b${i}`} x={x} y={Math.round(y + i * bh)} width={w} height={Math.ceil(bh) + 1} fill={col} />);
    if (i < bands - 1) {
      const next = mixHex(from, to, (i + 1) / (bands - 1));
      const yy = Math.round(y + (i + 1) * bh) - 2;
      let d = '';
      for (let r = 0; r < 2; r++) for (let xx = x + (r % 2); xx < x + w; xx += 2) d += `M${xx} ${yy + r}h1v1h-1z`;
      out.push(<path key={`d${i}`} d={d} fill={next} />);
    }
  }
  return <>{out}</>;
};

export const Stars: React.FC<{sec: number; n?: number; y0?: number; y1?: number; x0?: number; x1?: number}> = ({sec, n = 30, y0 = 0, y1 = 200, x0 = 0, x1 = VW}) => (
  <>
    {Array.from({length: n}).map((_, i) => {
      const tw = Math.sin(sec * 2 + i) > 0.6;
      return <rect key={i} x={Math.round(x0 + rnd(i) * (x1 - x0))} y={Math.round(y0 + rnd(i + 99) * (y1 - y0))} width={1} height={1} fill={tw ? '#ffffff' : '#9aa6d8'} />;
    })}
  </>
);

export const Moon: React.FC<{x: number; y: number; r?: number}> = ({x, y, r = 10}) => (
  <g>
    <circle cx={x} cy={y} r={r + 3} fill="#f7f1c8" opacity={0.12} />
    <circle cx={x} cy={y} r={r} fill="#f4eebc" />
    <circle cx={x - r / 3} cy={y - r / 4} r={r / 4} fill="#ddd59c" />
    <circle cx={x + r / 3} cy={y + r / 3} r={r / 5} fill="#ddd59c" />
  </g>
);

export const Rain: React.FC<{sec: number; n?: number; color?: string}> = ({sec, n = 40, color = '#7f93b8'}) => (
  <>
    {Array.from({length: n}).map((_, i) => {
      const x = (rnd(i) * VW + sec * 20) % VW;
      const y = (rnd(i + 7) * VH + sec * 260 * (0.8 + rnd(i + 3) * 0.4)) % VH;
      return <rect key={i} x={Math.round(x)} y={Math.round(y)} width={1} height={5} fill={color} opacity={0.5} />;
    })}
  </>
);

export const Vignette: React.FC<{amount?: number}> = ({amount = 1}) => useContext(MiniCtx) ? null : (
  <g opacity={amount}>
    <rect x={0} y={0} width={VW} height={6} fill="url(#d50)" />
    <rect x={0} y={VH - 10} width={VW} height={10} fill="url(#d50)" />
    <rect x={0} y={0} width={5} height={VH} fill="url(#d25)" />
    <rect x={VW - 5} y={0} width={5} height={VH} fill="url(#d25)" />
  </g>
);

/** Screen shake offset; wrap a group: <g transform={shake(sec, start, dur)}>. */
export const shake = (sec: number, start: number, dur = 0.35, amp = 3) => {
  const t = sec - start;
  if (t < 0 || t > dur) return '';
  const k = (1 - t / dur) * amp;
  return `translate(${Math.round(Math.sin(t * 90) * k)} ${Math.round(Math.cos(t * 70) * k)})`;
};

export const Flash: React.FC<{amount: number; color?: string}> = ({amount, color = '#ffffff'}) =>
  amount > 0 ? <rect width={VW} height={VH} fill={color} opacity={Math.min(1, amount)} /> : null;

/** Floor with planks/tiles. */
export const Floor: React.FC<{y: number; color?: string; kind?: 'wood' | 'tile' | 'concrete' | 'carpet'}> = ({y, color = '#2e2a3e', kind = 'wood'}) => {
  const h = VH - y;
  const lines: React.ReactNode[] = [];
  if (kind === 'wood') for (let r = 0; y + r * 9 < VH; r++) {
    lines.push(<rect key={`h${r}`} x={0} y={y + r * 9} width={VW} height={1} fill={mixHex(color, '#000000', 0.35)} />);
    for (let k = 0; k < 4; k++) lines.push(<rect key={`v${r}-${k}`} x={Math.round(((k * 73 + r * 41) % VW))} y={y + r * 9} width={1} height={9} fill={mixHex(color, '#000000', 0.3)} />);
  }
  if (kind === 'tile') for (let r = 0; y + r * 16 < VH; r++) {
    lines.push(<rect key={`h${r}`} x={0} y={y + r * 16} width={VW} height={1} fill={mixHex(color, '#000000', 0.3)} />);
    for (let xx = (r % 2) * 8; xx < VW; xx += 16) lines.push(<rect key={`v${r}-${xx}`} x={xx} y={y + r * 16} width={1} height={16} fill={mixHex(color, '#000000', 0.3)} />);
  }
  if (kind === 'concrete') for (let i = 0; i < 60; i++) lines.push(<rect key={i} x={Math.round(rnd(i) * VW)} y={Math.round(y + rnd(i + 5) * h)} width={2} height={1} fill={mixHex(color, '#ffffff', 0.08)} />);
  return (
    <g>
      <rect x={0} y={y} width={VW} height={h} fill={color} />
      {lines}
      <rect x={0} y={y} width={VW} height={2} fill={mixHex(color, '#ffffff', 0.12)} />
    </g>
  );
};

// ---------------------------------------------------------------- backdrops (full frame)
export type BackdropProps = {sec: number; floorY?: number};

export const Room: React.FC<BackdropProps & {wall?: string; window?: boolean; lamp?: boolean}> = ({sec, floorY = 380, wall = '#2b2f4c', window = true, lamp = true}) => (
  <g>
    <rect width={VW} height={VH} fill={wall} />
    {Array.from({length: 14}).map((_, i) => <rect key={i} x={i * 20 + 6} y={0} width={1} height={floorY} fill={mixHex(wall, '#000000', 0.18)} />)}
    {window && (
      <g>
        <rect x={168} y={150} width={64} height={78} fill="#1a1530" />
        <DitherGrad x={172} y={154} w={56} h={70} from="#0e1430" to="#2a3a6a" bands={4} />
        <Stars sec={sec} n={10} x0={172} x1={228} y0={156} y1={210} />
        <Moon x={210} y={174} r={8} />
        <rect x={168} y={150} width={64} height={78} fill="none" stroke="#4a3a52" strokeWidth={3} />
        <rect x={199} y={152} width={2} height={74} fill="#4a3a52" />
        <rect x={164} y={226} width={72} height={4} fill="#4a3a52" />
      </g>
    )}
    {lamp && <g><rect x={30} y={255} width={2} height={floorY - 255} fill="#4a3a52" /><path d="M20 255 L42 255 L37 240 L25 240 Z" fill="#e8c46a" /><circle cx={31} cy={250} r={34} fill="#ffd27a" opacity={0.06} /></g>}
    <rect x={0} y={floorY - 6} width={VW} height={6} fill={mixHex(wall, '#000000', 0.35)} />
    <Floor y={floorY} />
  </g>
);

export const Street: React.FC<BackdropProps & {rain?: boolean}> = ({sec, floorY = 390, rain = true}) => (
  <g>
    <DitherGrad y={0} h={floorY} from="#0c1a1c" to="#173033" bands={5} />
    <rect x={96} y={60} width={78} height={floorY - 60} fill="#2f6a62" opacity={0.55} />
    <rect x={110} y={60} width={50} height={floorY - 60} fill="#4c9a8a" opacity={0.45} />
    <rect x={190} y={300} width={70} height={4} fill="#4a3a2e" />
    <rect x={194} y={304} width={3} height={floorY - 304} fill="#3a2e24" />
    <rect x={252} y={304} width={3} height={floorY - 304} fill="#3a2e24" />
    <rect x={190} y={288} width={70} height={3} fill="#4a3a2e" />
    <rect x={18} y={140} width={3} height={floorY - 140} fill="#53607a" />
    <circle cx={19} cy={140} r={9} fill="#3a7bd5" stroke="#cfe0ff" strokeWidth={1} />
    <rect x={14} y={137} width={10} height={5} fill="#ffffff" />
    <Floor y={floorY} color="#232a2c" kind="concrete" />
    {rain && <Rain sec={sec} />}
  </g>
);

export const Cabin: React.FC<BackdropProps> = ({sec, floorY = 400}) => (
  <g>
    <rect width={VW} height={VH} fill="#2c2026" />
    <rect x={0} y={90} width={VW} height={6} fill="#3d2c33" />
    {[20, 100, 180, 260].map((x, i) => (
      <g key={i}>
        <rect x={x - 22} y={150} width={44} height={56} rx={16} fill="#6a5a64" />
        <rect x={x - 17} y={155} width={34} height={46} rx={13} fill="#1a2550" />
        <Moon x={x + 6} y={168} r={5} />
        <rect x={x - 17} y={186} width={34} height={8} fill="#3a4a7a" opacity={0.8} />
      </g>
    ))}
    <Floor y={floorY} color="#3a3f52" kind="carpet" />
    <rect x={0} y={floorY} width={VW} height={1} fill="#5a6078" />
    <Stars sec={sec} n={0} />
  </g>
);

export const Kitchen: React.FC<BackdropProps> = ({sec, floorY = 390}) => (
  <g>
    <rect width={VW} height={VH} fill="#2a3346" />
    {Array.from({length: 12}).map((_, r) => <rect key={r} x={0} y={200 + r * 8} width={VW} height={1} fill="#36415a" />)}
    <rect x={10} y={120} width={250} height={50} fill="#3d3550" stroke="#1a1626" strokeWidth={1} />
    {[60, 110, 160, 210].map((x) => <rect key={x} x={x} y={120} width={1} height={50} fill="#1a1626" />)}
    <rect x={0} y={300} width={VW} height={8} fill="#8a8aa0" />
    <rect x={0} y={308} width={VW} height={floorY - 308} fill="#3d3550" />
    <rect x={150} y={292} width={60} height={8} fill="#22222e" />
    <circle cx={165} cy={296} r={4} fill="#3a3a48" />
    <circle cx={195} cy={296} r={4} fill="#3a3a48" />
    <Floor y={floorY} color="#33303e" kind="tile" />
    <Stars sec={sec} n={0} />
  </g>
);

export const Park: React.FC<BackdropProps> = ({sec, floorY = 380}) => (
  <g>
    <DitherGrad y={0} h={floorY} from="#0b1026" to="#24305e" bands={6} />
    <Stars sec={sec} n={40} y1={220} />
    <Moon x={210} y={70} r={12} />
    {[[30, 300, 40], [90, 320, 30], [240, 310, 36]].map(([x, y, r], i) => (
      <g key={i}><rect x={x - 3} y={y} width={6} height={floorY - y} fill="#1a1420" /><circle cx={x} cy={y - r / 3} r={r} fill="#14243a" /><circle cx={x - r / 3} cy={y - r / 2} r={r / 2} fill="#1b3048" /></g>
    ))}
    <rect x={150} y={250} width={2} height={floorY - 250} fill="#4a5068" />
    <circle cx={151} cy={250} r={4} fill="#ffe8a0" />
    <circle cx={151} cy={250} r={30} fill="#ffe8a0" opacity={0.07} />
    <Floor y={floorY} color="#1d3324" kind="concrete" />
  </g>
);

export const Hospital: React.FC<BackdropProps> = ({sec, floorY = 390}) => (
  <g>
    <rect width={VW} height={VH} fill="#33405a" />
    <rect x={0} y={260} width={VW} height={4} fill="#4a8a8a" />
    {[40, 140, 240].map((x) => <rect key={x} x={x - 20} y={30} width={40} height={4} fill="#d8e8ff" opacity={0.8} />)}
    <rect x={190} y={190} width={50} height={36} fill="#10141e" stroke="#7a86a8" strokeWidth={1} />
    <polyline points={Array.from({length: 46}, (_, i) => `${192 + i},${208 + ((i + Math.floor(sec * 30)) % 23 === 0 ? -8 : 0)}`).join(' ')} fill="none" stroke={C.g} strokeWidth={1} />
    <Floor y={floorY} color="#5a6478" kind="tile" />
  </g>
);

export const Void: React.FC<{color?: string}> = ({color = C.bgDeep}) => <rect width={VW} height={VH} fill={color} />;

// ---------------------------------------------------------------- camera + props
/**
 * Zoom the world around the fixed point (cx, cy): that point stays where it is on screen, everything else
 * grows around it. zoom = 1 changes nothing. `depth` 0..1 makes a layer react less (parallax): wrap the far
 * background in <Camera {...cam} depth={0.5}> and the foreground in <Camera {...cam}> for a 2.5D feel.
 */
export const Camera: React.FC<{zoom?: number; cx?: number; cy?: number; depth?: number; children: React.ReactNode}> = ({zoom = 1, cx = VW / 2, cy = VH / 2, depth = 1, children}) => {
  const z = 1 + (zoom - 1) * depth;
  return z === 1 ? <>{children}</> : <g transform={`translate(${cx} ${cy}) scale(${z}) translate(${-cx} ${-cy})`}>{children}</g>;
};

/** Scale a prop around its floor anchor (x, y); props take `s` (default 1.6 to match people). */
const Scaled: React.FC<{x: number; y: number; s: number; children: React.ReactNode}> = ({x, y, s, children}) => (
  <g transform={`translate(${x} ${y}) scale(${s}) translate(${-x} ${-y})`}>{children}</g>
);

export const Couch: React.FC<{x: number; y: number; s?: number; w?: number; color?: string}> = ({x, y, s = 1.6, w = 110, color = '#3d5a8a'}) => (
  <Scaled x={x} y={y} s={s}>
  <g>
    <rect x={x} y={y - 46} width={w} height={30} fill={mixHex(color, '#000000', 0.15)} stroke="#0b0d1a" strokeWidth={1} />
    <rect x={x} y={y - 20} width={w} height={16} fill={color} stroke="#0b0d1a" strokeWidth={1} />
    <rect x={x - 6} y={y - 32} width={10} height={28} fill={mixHex(color, '#000000', 0.25)} stroke="#0b0d1a" strokeWidth={1} />
    <rect x={x + w - 4} y={y - 32} width={10} height={28} fill={mixHex(color, '#000000', 0.25)} stroke="#0b0d1a" strokeWidth={1} />
    <rect x={x + 2} y={y - 4} width={4} height={4} fill="#1a1420" />
    <rect x={x + w - 6} y={y - 4} width={4} height={4} fill="#1a1420" />
  </g>
  </Scaled>
);

export const Chair: React.FC<{x: number; y: number; s?: number; color?: string; facing?: 1 | -1}> = ({x, y, s = 1.6, color = '#5a4a6a', facing = 1}) => (
  <Scaled x={x} y={y} s={s}>
  <g transform={`translate(${x} ${y}) scale(${facing} 1)`}>
    <rect x={-14} y={-60} width={6} height={40} fill={color} stroke="#0b0d1a" strokeWidth={1} />
    <rect x={-14} y={-24} width={32} height={6} fill={mixHex(color, '#ffffff', 0.1)} stroke="#0b0d1a" strokeWidth={1} />
    <rect x={-12} y={-18} width={3} height={18} fill="#1a1420" />
    <rect x={13} y={-18} width={3} height={18} fill="#1a1420" />
  </g>
  </Scaled>
);

export const Bed: React.FC<{x: number; y: number; s?: number; w?: number}> = ({x, y, s = 1.6, w = 140}) => (
  <Scaled x={x} y={y} s={s}>
  <g>
    <rect x={x} y={y - 26} width={w} height={14} fill="#e8ecf4" stroke="#0b0d1a" strokeWidth={1} />
    <rect x={x} y={y - 12} width={w} height={6} fill="#7a86a8" />
    <rect x={x + 4} y={y - 34} width={30} height={9} fill="#ffffff" stroke="#0b0d1a" strokeWidth={1} />
    <rect x={x + 2} y={y - 6} width={4} height={6} fill="#4a5068" />
    <rect x={x + w - 6} y={y - 6} width={4} height={6} fill="#4a5068" />
  </g>
  </Scaled>
);

export const Table: React.FC<{x: number; y: number; s?: number; w?: number; h?: number; color?: string}> = ({x, y, s = 1.6, w = 50, h = 34, color = '#6a4a3a'}) => (
  <Scaled x={x} y={y} s={s}>
  <g>
    <rect x={x} y={y - h} width={w} height={5} fill={color} stroke="#0b0d1a" strokeWidth={1} />
    <rect x={x + 3} y={y - h + 5} width={3} height={h - 5} fill={mixHex(color, '#000000', 0.3)} />
    <rect x={x + w - 6} y={y - h + 5} width={3} height={h - 5} fill={mixHex(color, '#000000', 0.3)} />
  </g>
  </Scaled>
);

/** Wall clock; `minutes` since midnight (e.g. 21*60+40 for 9:40). */
export const Clock: React.FC<{x: number; y: number; r?: number; minutes: number; label?: boolean}> = ({x, y, r = 14, minutes, label = true}) => {
  const h = ((minutes / 60) % 12) * 30;
  const m = (minutes % 60) * 6;
  const D = Math.PI / 180;
  const hh = Math.floor(minutes / 60) % 24;
  const txt = `${((hh + 11) % 12) + 1}:${String(Math.floor(minutes % 60)).padStart(2, '0')}`;
  return (
    <g>
      <circle cx={x} cy={y} r={r + 2} fill="#0b0d1a" />
      <circle cx={x} cy={y} r={r} fill="#efe8d8" />
      {Array.from({length: 12}).map((_, i) => <rect key={i} x={Math.round(x + Math.sin(i * 30 * D) * (r - 3))} y={Math.round(y - Math.cos(i * 30 * D) * (r - 3))} width={1} height={1} fill="#3a3040" />)}
      <line x1={x} y1={y} x2={x + Math.sin(h * D) * r * 0.5} y2={y - Math.cos(h * D) * r * 0.5} stroke="#1a1420" strokeWidth={2} />
      <line x1={x} y1={y} x2={x + Math.sin(m * D) * r * 0.8} y2={y - Math.cos(m * D) * r * 0.8} stroke="#1a1420" strokeWidth={1} />
      <rect x={x - 1} y={y - 1} width={2} height={2} fill={C.r} />
      {label && <PixelText text={txt} x={x} y={y + r + 5} size="sm" align="center" color={C.y} />}
    </g>
  );
};

/** Big phone screen card (call in progress). */
export const PhoneCall: React.FC<{x: number; y: number; number?: string; sec: number; status?: string}> = ({x, y, number = '911', sec, status = 'CALLING'}) => (
  <g>
    <rect x={x - 14} y={y - 24} width={28} height={48} rx={3} fill="#0b0d1a" />
    <rect x={x - 11} y={y - 20} width={22} height={38} fill="#173a2a" />
    <PixelText text={number} x={x} y={y - 14} size="sm" align="center" color="#ffffff" />
    <PixelText text={status} x={x} y={y - 4} size="sm" align="center" color={Math.floor(sec * 3) % 2 ? C.g : '#4a9a6a'} />
    <circle cx={x} cy={y + 11} r={4} fill={C.g} />
  </g>
);

export const Cup: React.FC<{x: number; y: number; s?: number; spilled?: number}> = ({x, y, s = 1.6, spilled = 0}) => (
  <Scaled x={x} y={y} s={s}>
  <g>
    {spilled > 0 && <ellipse cx={x + 10} cy={y} rx={14 * spilled} ry={2} fill="#7a4a2a" opacity={0.8} />}
    <g transform={`translate(${x} ${y}) rotate(${spilled > 0 ? 90 : 0})`}>
      <rect x={-4} y={-9} width={8} height={9} fill="#e8e8f0" stroke="#0b0d1a" strokeWidth={1} />
      <rect x={4} y={-7} width={2} height={4} fill="none" stroke="#e8e8f0" strokeWidth={1} />
    </g>
  </g>
  </Scaled>
);

export const Door: React.FC<{x: number; y: number; s?: number; open?: number}> = ({x, y, s = 1.6, open = 0}) => (
  <Scaled x={x} y={y} s={s}>
  <g>
    <rect x={x} y={y - 90} width={44} height={90} fill="#14101c" />
    <rect x={x} y={y - 90} width={44 * (1 - open * 0.7)} height={90} fill="#5a3e34" stroke="#0b0d1a" strokeWidth={1} />
    <rect x={x + 44 * (1 - open * 0.7) - 7} y={y - 48} width={3} height={3} fill="#e8c46a" />
  </g>
  </Scaled>
);

/** Ambulance (side view), bottom anchor x,y; lights blink with sec. */
export const Ambulance: React.FC<{x: number; y: number; s?: number; sec: number; facing?: 1 | -1}> = ({x, y, s = 1.6, sec, facing = 1}) => {
  const on = Math.floor(sec * 4) % 2 === 0;
  return (
    <g transform={`translate(${x} ${y}) scale(${facing * s} ${s})`}>
      <rect x={-40} y={-34} width={56} height={26} fill="#f2f2f6" stroke="#0b0d1a" strokeWidth={1} />
      <path d="M16 -26 L30 -26 L36 -16 L36 -8 L16 -8 Z" fill="#f2f2f6" stroke="#0b0d1a" strokeWidth={1} />
      <path d="M19 -24 L28 -24 L32 -17 L19 -17 Z" fill="#7fb6e8" />
      <rect x={-40} y={-20} width={76} height={4} fill="#e2323a" />
      <rect x={-20} y={-31} width={4} height={10} fill="#e2323a" /><rect x={-23} y={-28} width={10} height={4} fill="#e2323a" />
      <rect x={-30} y={-38} width={6} height={4} fill={on ? '#ff4040' : '#5a1a1a'} /><rect x={6} y={-38} width={6} height={4} fill={on ? '#5a6aff' : '#1a1a5a'} />
      <circle cx={-26} cy={-6} r={6} fill="#1a1420" /><circle cx={24} cy={-6} r={6} fill="#1a1420" />
      <circle cx={-26} cy={-6} r={2} fill="#8a8aa0" /><circle cx={24} cy={-6} r={2} fill="#8a8aa0" />
    </g>
  );
};

/** Adrenaline auto-injector pen; rot in degrees. */
export const Injector: React.FC<{x: number; y: number; rot?: number; s?: number}> = ({x, y, rot = 0, s = 1.6}) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    <rect x={-2} y={-12} width={5} height={20} fill="#ffd23a" stroke="#0b0d1a" strokeWidth={1} />
    <rect x={-2} y={-12} width={5} height={4} fill="#3a7bd5" />
    <rect x={-2} y={6} width={5} height={3} fill="#ff7a2a" />
  </g>
);

/** A bee that buzzes around (x, y). */
export const Bee: React.FC<{x: number; y: number; sec: number; s?: number}> = ({x, y, sec, s = 1.6}) => {
  const bx = x + Math.sin(sec * 7) * 4, by = y + Math.cos(sec * 11) * 3;
  const wing = Math.floor(sec * 20) % 2 === 0;
  return (
    <g transform={`translate(${bx} ${by}) scale(${s})`}>
      <rect x={-2} y={wing ? -5 : -4} width={3} height={2} fill="#dff4ff" opacity={0.9} />
      <rect x={-3} y={-2} width={6} height={4} fill="#ffd23a" stroke="#0b0d1a" strokeWidth={1} />
      <rect x={-1} y={-2} width={1} height={4} fill="#0b0d1a" /><rect x={1} y={-2} width={1} height={4} fill="#0b0d1a" />
    </g>
  );
};

/** Falling snow (deterministic). */
export const Snow: React.FC<{sec: number; n?: number; wind?: number}> = ({sec, n = 60, wind = 12}) => (
  <>
    {Array.from({length: n}).map((_, i) => {
      const sp = 20 + rnd(i + 5) * 25;
      const x = (((rnd(i) * VW + sec * wind + Math.sin(sec + i) * 4) % VW) + VW) % VW;
      const y = (rnd(i + 9) * VH + sec * sp) % VH;
      const big = rnd(i + 2) > 0.7;
      return <rect key={i} x={Math.round(x)} y={Math.round(y)} width={big ? 2 : 1} height={big ? 2 : 1} fill="#f2f6ff" opacity={0.9} />;
    })}
  </>
);

/** Snowy night ground + sky (full frame). */
export const SnowField: React.FC<BackdropProps> = ({sec, floorY = 400}) => (
  <g>
    <DitherGrad y={0} h={floorY} from="#0b1026" to="#2a3a66" bands={6} />
    <Stars sec={sec} n={30} y1={200} />
    {[[30, 330, 34], [235, 320, 40]].map(([x, y, r], i) => (
      <g key={i}><rect x={x - 3} y={y} width={6} height={floorY - y} fill="#1a1420" /><path d={`M${x} ${y - r * 1.6} L${x - r * 0.8} ${y} L${x + r * 0.8} ${y} Z`} fill="#1b3048" /><path d={`M${x} ${y - r * 1.6} L${x - r * 0.35} ${y - r * 0.9} L${x + r * 0.35} ${y - r * 0.9} Z`} fill="#e8eef8" /></g>
    ))}
    <rect x={0} y={floorY} width={VW} height={VH - floorY} fill="#dfe8f2" />
    <rect x={0} y={floorY} width={VW} height={2} fill="#ffffff" />
    {Array.from({length: 30}).map((_, i) => <rect key={i} x={Math.round(rnd(i + 40) * VW)} y={Math.round(floorY + 4 + rnd(i + 70) * (VH - floorY - 6))} width={3} height={1} fill="#b8c8dc" />)}
  </g>
);
