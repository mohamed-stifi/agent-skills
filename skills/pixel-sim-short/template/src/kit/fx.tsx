import React, {useLayoutEffect, useRef} from 'react';

// A pixelfx effect (scripts/add_fx.sh) inside the pixel world. Same time = same picture, so parts can be drawn alone.
type Frame = {w: number; h: number; ox: number; oy: number; color: Uint32Array; light: Uint32Array};
type Live = {update: (dt: number) => void; draw: (f: Frame, layer?: 'back' | 'front') => void; done: () => boolean};
type Core = {createFrame: (w: number, h: number, ox?: number, oy?: number) => Frame; clearFrame: (f: Frame) => Frame; createFx: (mod: unknown, o: object) => Live; composite: (f: Frame, out: Uint8ClampedArray, bg?: null) => void};
type Effect = {meta?: {size?: number[]; origin?: number[]; loop?: boolean; duration?: number}};
const STEP = 1 / 60;

/** x, y = the origin of the effect (feet, water line...). t = seconds since it starts; before 0 nothing is drawn. */
export const Fx: React.FC<{core: Core; effect: Effect; x: number; y: number; t: number; layer?: 'back' | 'front'; scale?: 1 | 2 | 3; seed?: number; flip?: boolean; options?: object}> = ({core, effect, x, y, t, layer, scale = 1, seed, flip, options}) => {
  const canvas = useRef<HTMLCanvasElement>(null), live = useRef<{fx: Live; steps: number; key: string} | null>(null);
  const [w, h] = effect.meta?.size ?? [160, 120], [ox, oy] = effect.meta?.origin ?? [w / 2, h / 2], steps = Math.floor(t / STEP + 1e-6);
  const key = JSON.stringify([seed, flip, options]);
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    if (steps < 0) return;
    let s = live.current;   // go on from the frame before; anything else starts again, with the same steps
    if (!s || s.steps > steps || s.key !== key) s = live.current = {fx: core.createFx(effect, {...options, ...(seed === undefined ? {} : {seed}), flip, x: ox, y: oy}), steps: 0, key};
    for (; s.steps < steps; s.steps++) s.fx.update(STEP);
    if (s.fx.done()) return;
    const frame = core.clearFrame(core.createFrame(w, h)), img = ctx.createImageData(w, h);
    s.fx.draw(frame, layer); core.composite(frame, img.data, null); ctx.putImageData(img, 0, 0);
  });
  return <foreignObject x={Math.round(x - ox * scale)} y={Math.round(y - oy * scale)} width={w * scale} height={h * scale} style={{overflow: 'visible', pointerEvents: 'none'}}>
    <canvas ref={canvas} width={w} height={h} style={{display: 'block', width: w * scale, height: h * scale, imageRendering: 'pixelated'}} />
  </foreignObject>;
};
