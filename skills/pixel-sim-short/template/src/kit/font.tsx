import React from 'react';
import {C, Tone} from './theme';

// Two bitmap fonts drawn as SVG paths, so text stays pixel-exact after the x4 upscale.
// lg = 5x7 (captions, HUD values), sm = 3x5 (labels, tags). Text is upper-cased.
const LG: Record<string, string> = {
  A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01110100011000010000100001000101110',
  D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000',
  G: '01110100011000010111100011000101111', H: '10001100011000111111100011000110001', I: '01110001000010000100001000010001110',
  J: '00111000100001000010000101001001100', K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110',
  P: '11110100011000111110100001000010000', Q: '01110100011000110001101011001001101', R: '11110100011000111110101001001010001',
  S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110',
  V: '10001100011000110001100010101000100', W: '10001100011000110101101011010101010', X: '10001100010101000100010101000110001',
  Y: '10001100010101000100001000010000100', Z: '11111000010001000100010001000011111',
  '0': '01110100011001110101110011000101110', '1': '00100011000010000100001000010001110', '2': '01110100010000100010001000100011111',
  '3': '11111000100010000010000011000101110', '4': '00010001100101010010111110001000010', '5': '11111100001111000001000011000101110',
  '6': '00110010001000011110100011000101110', '7': '11111000010001000100010000100001000', '8': '01110100011000101110100011000101110',
  '9': '01110100011000101111000010001001100',
  '.': '00000000000000000000000000110001100', ',': '00000000000000000000011000010001000', '!': '00100001000010000100001000000000100',
  '?': '01110100010000100010001000000000100', "'": '00100001000100000000000000000000000', '"': '01010010101010000000000000000000000',
  ':': '00000011000110000000011000110000000', ';': '00000011000110000000011000010001000', '%': '11000110010001000100010001001100011',
  '-': '00000000000000011111000000000000000', '+': '00000001000010011111001000010000000', '=': '00000000001111100000111110000000000',
  '/': '00001000010001000100010001000010000', '(': '00010001000100001000010000010000010', ')': '01000001000001000010000100010001000',
  '@': '01110100011011110101101111000001111', '#': '01010010101111101010111110101001010', '&': '01100100101010001000101011001001101',
  '<': '00010001000100010000010000010000010', '>': '01000001000001000001000100010001000', '*': '00000101010111011111011101010100000',
  '$': '00100011111010001110001011111000100', '_': '00000000000000000000000000000011111',
  '▶': '10000110001110011110111001100010000', '▷': '10000110001010010010101001100010000', '◀': '00001000110011101111001110001100001',
  '✓': '00000000010000100010101000100000000', '✗': '00000100010101000100010101000100000', '█': '11111111111111111111111111111111111',
  '♥': '00000010101111111111011100010000000', ' ': '00000000000000000000000000000000000',
};
const SM: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100',
  G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101110011', R: '110101110101101',
  S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111', '0': '111101101101111', '1': '010110010010111', '2': '110001010100111',
  '3': '110001010001110', '4': '101101111001001', '5': '111100110001110', '6': '011100111101111', '7': '111001010010010',
  '8': '111101111101111', '9': '111101111001110', '-': '000000111000000', '+': '000010111010000', '=': '000111000111000',
  '.': '000000000000010', ':': '000010000010000', '%': '101001010100101', '/': '001001010100100', '@': '111101111100011',
  '!': '010010010000010', '?': '110001010000010', ',': '000000000010100', "'": '010010000000000', '(': '010100100100010',
  ')': '010001001001010', '#': '101111101111101', '▶': '100110111110100', '▷': '100110101110100', '◀': '001011111011001',
  '✓': '000001101010000', '✗': '000101010101000', '█': '111111111111111', '&': '010101010101011', '"': '101101000000000',
  ' ': '000000000000000',
};

export type FontSize = 'lg' | 'sm';
const FONTS = {lg: {g: LG, w: 5, h: 7}, sm: {g: SM, w: 3, h: 5}};

export type Glyph = {ch: string; color: string};

/** Parse `{r}red words{/} plain` markup into colored glyphs. Tones: r g y p c o w d. */
export function parseMarkup(text: string, base = C.text): Glyph[] {
  const out: Glyph[] = [];
  let color = base;
  const re = /\{([rgypcowd/])\}/g;
  let last = 0;
  let m: RegExpExecArray | null;
  const push = (s: string) => {
    for (const ch of s.toUpperCase()) out.push({ch, color});
  };
  while ((m = re.exec(text))) {
    push(text.slice(last, m.index));
    color = m[1] === '/' ? base : C[m[1] as Tone];
    last = re.lastIndex;
  }
  push(text.slice(last));
  return out;
}

export const plain = (text: string) => text.replace(/\{[rgypcowd/]\}/g, '');

/** Greedy word wrap on glyphs; `\n` forces a break. */
export function wrap(glyphs: Glyph[], maxChars: number): Glyph[][] {
  const lines: Glyph[][] = [];
  let line: Glyph[] = [];
  let word: Glyph[] = [];
  const flushWord = () => {
    if (!word.length) return;
    const need = line.length ? line.length + 1 + word.length : word.length;
    if (need > maxChars && line.length) {
      lines.push(line);
      line = [];
    }
    if (line.length) line.push({ch: ' ', color: word[0].color});
    line.push(...word);
    word = [];
  };
  for (const g of glyphs) {
    if (g.ch === '\n') {
      flushWord();
      lines.push(line);
      line = [];
    } else if (g.ch === ' ') flushWord();
    else word.push(g);
  }
  flushWord();
  if (line.length) lines.push(line);
  return lines;
}

export const textWidth = (chars: number, size: FontSize = 'lg', scale = 1) => (chars * (FONTS[size].w + 1) - 1) * scale;
export const lineHeight = (size: FontSize = 'lg', scale = 1) => (FONTS[size].h + 3) * scale;

/** Draw one line of glyphs at (x, y) (top-left). Groups pixels by color into one path each. */
export const GlyphLine: React.FC<{glyphs: Glyph[]; x: number; y: number; size?: FontSize; scale?: number}> = ({
  glyphs, x, y, size = 'lg', scale = 1,
}) => {
  const f = FONTS[size];
  const byColor = new Map<string, string[]>();
  glyphs.forEach((g, i) => {
    const bits = f.g[g.ch] ?? f.g['?'] ?? '';
    const ox = x + i * (f.w + 1) * scale;
    for (let k = 0; k < bits.length; k++) {
      if (bits[k] !== '1') continue;
      const px = ox + (k % f.w) * scale;
      const py = y + Math.floor(k / f.w) * scale;
      const arr = byColor.get(g.color) ?? [];
      arr.push(`M${px} ${py}h${scale}v${scale}h-${scale}z`);
      byColor.set(g.color, arr);
    }
  });
  return (
    <>
      {[...byColor.entries()].map(([col, d]) => (
        <path key={col} d={d.join('')} fill={col} />
      ))}
    </>
  );
};

/**
 * Pixel text with markup, wrapping and typewriter.
 * `reveal` = number of visible characters (undefined = all); a block cursor follows while typing.
 */
export const PixelText: React.FC<{
  text: string; x: number; y: number; size?: FontSize; scale?: number; align?: 'left' | 'center' | 'right';
  maxChars?: number; reveal?: number; color?: string; cursor?: boolean;
}> = ({text, x, y, size = 'lg', scale = 1, align = 'left', maxChars = 999, reveal, color = C.text, cursor = true}) => {
  const lines = wrap(parseMarkup(text, color), maxChars);
  let left = reveal ?? Infinity;
  const lh = lineHeight(size, scale);
  return (
    <>
      {lines.map((ln, i) => {
        const full = ln;
        const shown = full.slice(0, Math.max(0, Math.min(full.length, left)));
        const typing = left >= 0 && left < full.length;
        left -= full.length;
        const w = textWidth(full.length, size, scale);
        const lx = align === 'center' ? Math.round(x - w / 2) : align === 'right' ? x - w : x;
        const glyphs = typing && cursor ? [...shown, {ch: '█', color: C.text}] : shown;
        return <GlyphLine key={i} glyphs={glyphs} x={lx} y={y + i * lh} size={size} scale={scale} />;
      })}
    </>
  );
};

export const measure = (text: string, maxChars: number, size: FontSize = 'lg', scale = 1) => {
  const lines = wrap(parseMarkup(text), maxChars);
  const w = Math.max(0, ...lines.map((l) => textWidth(l.length, size, scale)));
  return {w, h: lines.length * lineHeight(size, scale) - 3 * scale, lines: lines.length};
};
