import React, {createContext, useContext} from 'react';
import {GlyphLine, PixelText, measure, parseMarkup, textWidth} from './font';
import {BeatCtx, TimedBeat, TYPE_CPS, Side, clamp01, ease, lerp} from './timeline';
import {C, FPS, Tone, VH, VW, tone} from './theme';
import {BIG_CAPTION} from './textsize.js';

// ---------------------------------------------------------------- shared defs (dither patterns)
export const Defs: React.FC = () => (
  <defs>
    <pattern id="d25" width="2" height="2" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="#000" /></pattern>
    <pattern id="d50" width="2" height="2" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="#000" /><rect x="1" y="1" width="1" height="1" fill="#000" /></pattern>
    <pattern id="d75" width="2" height="2" patternUnits="userSpaceOnUse"><rect width="2" height="1" fill="#000" /><rect y="1" width="1" height="1" fill="#000" /></pattern>
  </defs>
);

/** True while a scene is drawn shrunk (compare panels): dither patterns would alias to solid black there. */
export const MiniCtx = createContext(false);

/** Pixel dither darkening, amount 0..1 (stepped like old games). */
export const DitherShade: React.FC<{amount: number; x?: number; y?: number; w?: number; h?: number}> = ({amount, x = 0, y = 0, w = VW, h = VH}) => {
  const mini = useContext(MiniCtx);
  if (amount <= 0.02) return null;
  if (mini) return <rect x={x} y={y} width={w} height={h} fill="#000" opacity={amount * 0.55} />;
  const step = amount < 0.25 ? 'd25' : amount < 0.5 ? 'd50' : 'd75';
  return (
    <>
      <rect x={x} y={y} width={w} height={h} fill={`url(#${step})`} />
      {amount > 0.75 && <rect x={x} y={y} width={w} height={h} fill="#000" opacity={(amount - 0.75) * 3} />}
    </>
  );
};

const Box: React.FC<{x: number; y: number; w: number; h: number; line?: string; fill?: string}> = ({x, y, w, h, line = C.boxLine, fill = C.panel}) => (
  <>
    <rect x={x} y={y} width={w} height={h} fill={fill} opacity={0.94} />
    <rect x={x + 0.5} y={y + 0.5} width={w - 1} height={h - 1} fill="none" stroke={line} strokeWidth={1} />
  </>
);

// ---------------------------------------------------------------- HUD
const lastDefined = <T,>(beats: TimedBeat[], upto: number, pick: (b: TimedBeat) => T | undefined): [T | undefined, T | undefined] => {
  let prev: T | undefined;
  let cur: T | undefined;
  for (let i = 0; i <= upto; i++) {
    const v = pick(beats[i]);
    if (v !== undefined) {
      if (i < upto) prev = v;
      cur = v;
    }
  }
  if (pick(beats[upto]) === undefined) prev = cur;
  return [prev ?? cur, cur];
};

const fmtClock = (s: number, f: 'ms' | 'hm' = 'ms') => {
  const v = Math.max(0, Math.round(s));
  const a = Math.floor(v / 60);
  const b = v % 60;
  return f === 'hm' ? `${a}:${String(b).padStart(2, '0')}` : `${a}:${String(b).padStart(2, '0')}`;
};

const autoTone = (v: number, good: 'high' | 'low', max: number): Tone => {
  const n = good === 'high' ? v / max : 1 - v / max;
  return n < 0.34 ? 'r' : n < 0.67 ? 'y' : 'g';
};

export const Hud: React.FC<{ctx: BeatCtx; frame: number}> = ({ctx, frame}) => {
  const {ep, tl, beat} = ctx;
  const cfg = ep.hud;
  if (!cfg) return null;
  const k = ease(ctx.p / 0.7);
  const [m0, m1] = lastDefined(tl.beats, beat.i, (b) => b.meter);
  if (m1 === undefined) return null;
  const val = lerp(m0 ?? m1, m1, k);
  const meta = cfg.meter;
  const max = meta.max ?? 100;
  const tn: Tone = beat.meterTone ?? autoTone(val, meta.good ?? 'high', max);
  const [s0, s1] = lastDefined<Side>(tl.beats, beat.i, (b) => b.side);
  const X = 16, Y = 16, W = 238;
  if (ep.textStyle === 'big') {
    const [, own] = lastDefined(tl.beats, beat.i, (b) => (b.meter !== undefined || b.hudText !== undefined ? b.hudText ?? '' : undefined));
    const value = own || `${val.toFixed(meta.decimals ?? 0)}${meta.unit ?? ''}`;
    const tag = cfg.tags?.[0];
    return (
      <g>
        <Box x={X} y={Y} w={W} h={tag ? 48 : 29} line={C[tn]} />
        <PixelText text={value} x={X + 6} y={Y + 4} scale={3} color={C[tn]} />
        <PixelText text={s1?.status ?? meta.label} x={X + W - 6} y={Y + 8} scale={2} align="right" color={C[s1?.tone ?? tn]} />
        {tag && <PixelText text={tag} x={X + W / 2} y={Y + 30} scale={2} align="center" color="#aab3d8" />}
      </g>
    );
  }
  const valueText = val.toFixed(meta.decimals ?? 0);
  const ecgY = Y + 40;
  // ECG trace
  const pts: string[] = [];
  const flat = beat.flat;
  const speed = 60 / FPS;
  for (let x = 0; x <= W - 10; x++) {
    const ph = (x + frame * speed) % 46;
    let dy = 0;
    if (!flat) dy = ph < 2 ? -1 : ph < 3 ? -5 : ph < 4 ? 3 : ph < 5 ? -1 : 0;
    pts.push(`${X + 5 + x},${ecgY + dy}`);
  }
  return (
    <g>
      <rect x={X} y={Y} width={W} height={60} fill={C.panel} opacity={0.93} />
      <rect x={X + 0.5} y={Y + 0.5} width={W - 1} height={59} fill="none" stroke={C.panelLine} />
      <PixelText text={meta.label} x={X + 5} y={Y + 4} size="sm" color="#aab3d8" />
      <PixelText text={valueText} x={X + 5} y={Y + 12} scale={2} color={C[tn]} />
      {meta.unit && <PixelText text={meta.unit} x={X + 7 + textWidth(valueText.length, 'lg', 2)} y={Y + 20} size="sm" color={C.c} />}
      {cfg.side && s1 && (() => {
        const bar = lerp(s0?.bar ?? s1.bar ?? 0, s1.bar ?? 0, k);
        const st: Tone = s1.tone ?? 'y';
        const clock = s1.clock ? fmtClock(lerp(s1.clock[0], s1.clock[1], clamp01(ctx.p)), s1.clockFormat) : s1.text ?? '';
        return (
          <>
            <PixelText text={cfg.side!.label} x={X + W - 5} y={Y + 4} size="sm" align="right" color="#aab3d8" />
            {s1.bar !== undefined && (
              <>
                <rect x={X + 146} y={Y + 12} width={87} height={5} fill="#262c55" />
                <rect x={X + 146} y={Y + 12} width={Math.round(87 * clamp01(bar))} height={5} fill={C[st]} />
              </>
            )}
            <PixelText text={clock} x={X + 146} y={Y + 21} />
            {s1.status && <PixelText text={s1.status} x={X + W - 5} y={Y + 21} align="right" color={C[st]} />}
          </>
        );
      })()}
      <polyline points={pts.join(' ')} fill="none" stroke={C[tn]} strokeWidth={1} opacity={0.9} />
      <rect x={X + 5} y={Y + 47} width={W - 10} height={1} fill={C.faint} />
      {(cfg.tags ?? []).map((tag, i, a) => (
        <PixelText key={tag} text={tag} x={a.length === 1 ? X + 5 : X + 5 + ((W - 10) * i) / (a.length - 1)} y={Y + 51} size="sm"
          align={a.length === 1 || i === 0 ? 'left' : i === a.length - 1 ? 'right' : 'center'} color="#aab3d8" />
      ))}
    </g>
  );
};

// ---------------------------------------------------------------- caption, dots, watermark, badge
export const CAPTION_CHARS = 38;

export const Caption: React.FC<{text: string; y: number; t: number; typing?: boolean; line?: string; scale?: number; maxChars?: number}> = ({
  text, y, t, typing = true, line = C.boxLine, scale = 1, maxChars = CAPTION_CHARS,
}) => {
  const m = measure(text, maxChars, 'lg', scale);
  const w = m.w + 10 * scale, h = m.h + 8 * scale;
  const x = Math.round((VW - w) / 2);
  const reveal = typing ? Math.floor(t * TYPE_CPS) : undefined;
  return (
    <g>
      <Box x={x} y={y} w={w} h={h} line={line} />
      <PixelText text={text} x={VW / 2} y={y + 4 * scale} align="center" maxChars={maxChars} reveal={reveal} scale={scale} />
    </g>
  );
};

/** Phone-size caption: letters 56 px high with 8 px strokes in the MP4, black outline, whole from its first frame. */
export const BigCaption: React.FC<{text: string; y: number; line?: string}> = ({text, y, line = C.boxLine}) => {
  const {scale, chars} = BIG_CAPTION;
  const m = measure(text, chars, 'lg', scale);
  const w = m.w + 16, h = m.h + 14, flat = text.replace(/\{[rgypcowd/]\}/g, '');
  const ring = [-2, 0, 2].flatMap((dx) => [-2, 0, 2].map((dy) => [dx, dy])).filter(([dx, dy]) => dx || dy);
  return (
    <g>
      <Box x={Math.round((VW - w) / 2)} y={y} w={w} h={h} line={line} />
      {ring.map(([dx, dy]) => <PixelText key={`${dx},${dy}`} text={flat} x={VW / 2 + dx} y={y + 7 + dy} align="center" maxChars={chars} scale={scale} color="#000000" />)}
      <PixelText text={text} x={VW / 2} y={y + 7} align="center" maxChars={chars} scale={scale} />
    </g>
  );
};

export const captionHeight = (text: string, scale = 1, maxChars = CAPTION_CHARS) => measure(text, maxChars, 'lg', scale).h + 8 * scale;

const firstTone = (text = ''): string | undefined => {
  const g = parseMarkup(text).find((x) => x.color !== C.text && x.ch !== ' ');
  return g?.color;
};

export const StepDots: React.FC<{ctx: BeatCtx; y: number}> = ({ctx, y}) => {
  const steps = ctx.tl.beats.filter((b) => !['hook', 'poll', 'compare', 'rewind'].includes(b.kind ?? 'caption'));
  const n = steps.length;
  const x0 = Math.round(VW / 2 - (n * 4 - 2) / 2);
  return (
    <g>
      {steps.map((b, i) => {
        const past = ctx.frame >= b.from + b.dur;
        const cur = ctx.beat.id === b.id;
        const col = cur ? C.y : past ? firstTone(b.text) ?? C.dim : C.faint;
        return <rect key={b.id} x={x0 + i * 4} y={cur ? y - 1 : y} width={2} height={cur ? 3 : 2} fill={col} />;
      })}
    </g>
  );
};

export const Watermark: React.FC<{handle: string; y: number; big?: boolean}> = ({handle, y, big}) => (
  <PixelText text={handle} x={VW / 2} y={y} size={big ? 'lg' : 'sm'} align="center" color="#8c94b8" />
);

export const Badge: React.FC<{text: string; frame: number; big?: boolean}> = ({text, frame, big}) => (
  <g opacity={Math.floor(frame / 12) % 2 === 0 ? 1 : 0.75}>
    <PixelText text={text} x={6} y={big ? 4 : 6} size="sm" scale={big ? 2 : 1} color={C.text} />
  </g>
);

/** Scene label with a leader line, like "INSIDE HER LEGS" or "BRAIN". */
export const Callout: React.FC<{text: string; x: number; y: number; tx: number; ty: number; color?: string; show?: number; big?: boolean}> = ({
  text, x, y, tx, ty, color = C.text, show = 1, big,
}) => {
  if (show <= 0) return null;
  const s = big ? 2 : 1, w = textWidth(text.length, 'sm', s);
  const left = Math.round(Math.min(Math.max(tx - w / 2, 3), VW - w - 3));
  return (
    <g opacity={show}>
      <line x1={left + w / 2} y1={ty + 6 * s} x2={x} y2={y} stroke={color} strokeWidth={1} strokeDasharray="1 1" />
      <rect x={left - 2} y={ty - 2} width={w + 4} height={5 * s + 4} fill={C.panel} opacity={0.85} />
      <PixelText text={text} x={left} y={ty} size="sm" scale={s} color={color} />
    </g>
  );
};

// ---------------------------------------------------------------- special beats
export const HookCard: React.FC<{text: string; y?: number; t: number}> = ({text, y = 40, t}) => {
  const pop = t < 0.15 ? 0 : 1; // appear on frame ~5 with a hard cut feel
  if (!pop) return null;
  return <Caption text={text} y={y} t={t} typing={false} />;
};

/** Phone-size hook text: glyphs 35 px of 480 (7.3 %), whole from frame 0, outlined so it needs no box. */
export const BIG_HOOK = {sx: 4, sy: 5, chars: 11};
export const BigHook: React.FC<{text: string; y: number}> = ({text, y}) => {
  const {sx, sy, chars} = BIG_HOOK;
  const at = (dx: number, dy: number, t: string, color?: string) => (
    <g key={`${dx},${dy}`} transform={`translate(${VW / 2 + dx} ${y + dy}) scale(${sx} ${sy})`}>
      <PixelText text={t} x={0} y={0} align="center" maxChars={chars} color={color} />
    </g>
  );
  const flat = text.replace(/\{[rgypcowd/]\}/g, '');
  const ring = [-3, 0, 3].flatMap((dx) => [-3, 0, 3].map((dy) => [dx, dy])).filter(([dx, dy]) => dx || dy);
  return <g>{ring.map(([dx, dy]) => at(dx, dy, flat, C.shadow))}{at(0, 0, text)}</g>;
};

export const RewindBanner: React.FC<{y: number; frame: number; big?: boolean}> = ({y, frame, big}) => (
  <g>
    {Array.from({length: 7}).map((_, i) => (
      <rect key={i} x={0} y={(i * 71 + frame * 9) % VH} width={VW} height={2} fill="#ffffff" opacity={0.12} />
    ))}
    {big ? <BigCaption text="{y}◀◀ REWIND{/}" y={y} /> : <Caption text="{y}◀◀ REWIND{/}" y={y} t={9} typing={false} />}
  </g>
);

export const RuleCard: React.FC<{text: string; t: number}> = ({text, t}) => {
  const s = 2;
  const h = captionHeight(text, s, 17);
  return (
    <g>
      <rect width={VW} height={VH} fill="#000" opacity={Math.min(0.6, t * 2)} />
      {t > 0.1 && <Caption text={text} y={Math.round(170 - h / 2)} t={t} typing={false} scale={s} maxChars={17} />}
    </g>
  );
};

export const PollCard: React.FC<{hook: string; text: string; options: [string, string]; pick: 0 | 1; t: number; y: number}> = ({hook, text, options, pick, t, y}) => {
  const h1 = captionHeight(hook);
  const blink = Math.floor(t * 4) % 2 === 0;
  const opt = options.map((o, i) => `${i === pick && blink ? '{y}▶' : '▷'}${o}{/}`).join('  ');
  return (
    <g>
      <Caption text={hook} y={y} t={9} typing={false} />
      <Caption text={`${text}\n${opt}`} y={y + h1 + 3} t={t} typing={false} />
    </g>
  );
};

/** Frame around a frozen copy of the scene, for compare beats. */
export const ComparePanel: React.FC<{x: number; y: number; w: number; h: number; ok: boolean; label: string; children: React.ReactNode}> = ({
  x, y, w, h, ok, label, children,
}) => {
  const col = ok ? C.g : C.r;
  const s = w / VW;
  const id = `cmp-${ok ? 'g' : 'b'}`;
  return (
    <g>
      <clipPath id={id}><rect x={x} y={y} width={w} height={h} /></clipPath>
      <g clipPath={`url(#${id})`}>
        <MiniCtx.Provider value={true}>
          <g transform={`translate(${x} ${y - (VH * s - h) / 2 - 20 * s}) scale(${s})`}>{children}</g>
        </MiniCtx.Provider>
      </g>
      <rect x={x + 0.5} y={y + 0.5} width={w - 1} height={h - 1} fill="none" stroke={col} strokeWidth={1} />
      <rect x={x + w - 11} y={y + 2} width={9} height={9} fill={C.panel} />
      <GlyphLine glyphs={[{ch: ok ? '✓' : '✗', color: col}]} x={x + w - 9} y={y + 3} size="lg" />
      <PixelText text={label} x={x + w / 2} y={y + h + 4} size="sm" align="center" color={col} />
    </g>
  );
};
