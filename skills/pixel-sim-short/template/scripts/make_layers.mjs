// Generates pixel-art tissue layers as PNG (tile horizontally, 128 px wide) into public/layers/.
// They are ordinary PNGs: open them in Pixelorama (free) to repaint, keep the same size, and the kit uses your version.
// usage: node scripts/make_layers.mjs [--force]
import fs from 'node:fs';
import zlib from 'node:zlib';

const force = process.argv.includes('--force');
const OUT = 'public/layers';
fs.mkdirSync(OUT, {recursive: true});

// ---- tiny PNG encoder (RGBA, no deps)
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
function png(w, h, px) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; px.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// ---- drawing helpers on a w x h canvas that wraps horizontally (seamless tiles)
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function canvas(w, h, bg) {
  const px = Buffer.alloc(w * h * 4);
  const set = (x, y, c) => { if (y < 0 || y >= h) return; const xx = ((Math.round(x) % w) + w) % w; const i = (Math.round(y) * w + xx) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = c[3] ?? 255; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) set(x, y, hex(bg));
  const ell = (cx, cy, rx, ry, c, outline) => {
    for (let y = -ry - 1; y <= ry + 1; y++) for (let x = -rx - 1; x <= rx + 1; x++) {
      const d = (x / rx) ** 2 + (y / ry) ** 2;
      if (d <= 1) set(cx + x, cy + y, c);
      else if (outline && d <= 1 + 2.2 / Math.min(rx, ry)) set(cx + x, cy + y, outline);
    }
  };
  const rect = (x0, y0, w0, h0, c) => { for (let y = y0; y < y0 + h0; y++) for (let x = x0; x < x0 + w0; x++) set(x, y, c); };
  return {px, set, ell, rect, w, h};
}
const save = (name, cv) => {
  const f = `${OUT}/${name}.png`;
  if (fs.existsSync(f) && !force) return;
  fs.writeFileSync(f, png(cv.w, cv.h, cv.px));
};
const W = 128;

// epidermis: rows of cells with nuclei, flaky top layer
{ const c = canvas(W, 22, '#e7a1ad'); seed = 11;
  c.rect(0, 0, W, 3, hex('#f5d6c8')); for (let x = 0; x < W; x += 3) c.set(x + (x % 2), 1, hex('#fff0e6'));
  for (let row = 0; row < 3; row++) { const y0 = 3 + row * 6; const off = row % 2 ? 4 : 0;
    for (let x = off; x < W + 8; x += 8) { c.rect(x, y0, 1, 6, hex('#b85a74')); c.ell(x + 4, y0 + 3, 1, 1, hex(row === 2 ? '#6a2a5a' : '#8a3a6a')); }
    c.rect(0, y0, W, 1, hex('#b85a74')); }
  c.rect(0, 21, W, 1, hex('#f2c4cc')); save('epidermis', c); }

// dermis: wavy collagen fibres, scattered fibroblasts
{ const c = canvas(W, 48, '#b85570'); seed = 21;
  for (let k = 0; k < 9; k++) { const y0 = 3 + k * 5 + rnd() * 2; for (let x = 0; x < W; x++) c.set(x, y0 + Math.round(Math.sin((x / W) * Math.PI * 4 + k) * 1.5), hex(k % 2 ? '#d47a90' : '#cc6f86')); }
  for (let i = 0; i < 14; i++) c.ell(rnd() * W, 4 + rnd() * 40, 2, 1, hex('#7a2f55'));
  save('dermis', c); }

// vessel lumen (cells are drawn by the kit as particles)
{ const c = canvas(W, 16, '#7e1630'); c.rect(0, 0, W, 2, hex('#5a0f22')); c.rect(0, 14, W, 2, hex('#5a0f22')); c.rect(0, 2, W, 1, hex('#c2405a')); save('vessel', c); }

// fat: yellow lobules with outline + highlight
{ const c = canvas(W, 48, '#9a7430'); seed = 31;
  for (let row = 0; row < 4; row++) for (let x = (row % 2) * 8; x < W; x += 16) {
    const cx = x + (rnd() * 3 - 1), cy = 6 + row * 12 + (rnd() * 2 - 1);
    c.ell(cx, cy, 7, 5, hex('#e2be5a'), hex('#6e5020')); c.set(cx - 3, cy - 2, hex('#f8e6a0')); c.set(cx - 2, cy - 3, hex('#f8e6a0')); }
  save('fat', c); }

// muscle: striated red fibres
{ const c = canvas(W, 40, '#a8323e'); seed = 41;
  for (let y = 0; y < 40; y += 5) { c.rect(0, y, W, 1, hex('#6e1a24')); for (let x = 0; x < W; x += 4) c.set(x + (y / 5) % 2 * 2, y + 2, hex('#c8505a')); }
  save('muscle', c); }

// bone: cortical shell + spongy holes
{ const c = canvas(W, 32, '#efe4cc'); seed = 51;
  c.rect(0, 0, W, 4, hex('#fbf4e2')); c.rect(0, 28, W, 4, hex('#fbf4e2'));
  for (let i = 0; i < 26; i++) c.ell(rnd() * W, 8 + rnd() * 16, 1 + Math.round(rnd() * 2), 1 + Math.round(rnd()), hex('#c8a87a'), hex('#a8885a'));
  save('bone', c); }

// nerve: yellow bundle
{ const c = canvas(W, 10, '#b85570'); c.rect(0, 2, W, 6, hex('#f2d36a')); for (let x = 0; x < W; x += 6) c.rect(x, 4, 3, 1, hex('#c9a640')); save('nerve', c); }

// lung alveoli (for breathing / drowning / smoke topics)
{ const c = canvas(W, 48, '#d7788a'); seed = 61;
  for (let row = 0; row < 4; row++) for (let x = (row % 2) * 8; x < W; x += 16) c.ell(x + 8, 6 + row * 12, 6, 5, hex('#2a1830'), hex('#f2a0b0'));
  save('alveoli', c); }

// ---- PNG -> SVG paths (so the kit draws layers synchronously and pixel-exact). Reads every PNG in public/layers,
// including ones you repainted in Pixelorama (8-bit RGB/RGBA, non-interlaced).
function decodePng(buf) {
  let p = 8, w = 0, h = 0, ct = 6; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p); const type = buf.toString('ascii', p + 4, p + 8); const data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); ct = data[9]; if (data[8] !== 8 || data[12] !== 0) throw new Error('need 8-bit, non-interlaced PNG'); }
    if (type === 'IDAT') idat.push(data);
    p += 12 + len;
  }
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : (() => { throw new Error('need RGB or RGBA PNG (export from Pixelorama as PNG)'); })();
  const raw = zlib.inflateSync(Buffer.concat(idat)); const stride = w * bpp; const out = Buffer.alloc(w * h * 4); const prev = Buffer.alloc(stride); const cur = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]; raw.copy(cur, 0, y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      const pr = () => { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; };
      cur[i] = (cur[i] + [0, a, b, (a + b) >> 1, f === 4 ? pr() : 0][f]) & 255;
    }
    for (let x = 0; x < w; x++) { out[(y * w + x) * 4] = cur[x * bpp]; out[(y * w + x) * 4 + 1] = cur[x * bpp + 1]; out[(y * w + x) * 4 + 2] = cur[x * bpp + 2]; out[(y * w + x) * 4 + 3] = bpp === 4 ? cur[x * bpp + 3] : 255; }
    cur.copy(prev);
  }
  return {w, h, px: out};
}
const kit = {};
for (const f of fs.readdirSync(OUT).filter((f) => f.endsWith('.png'))) {
  const {w, h, px} = decodePng(fs.readFileSync(`${OUT}/${f}`));
  const paths = {};
  for (let y = 0; y < h; y++) {
    let x = 0;
    while (x < w) {
      const i = (y * w + x) * 4;
      if (px[i + 3] < 128) { x++; continue; }
      const col = '#' + [px[i], px[i + 1], px[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
      let run = 1;
      while (x + run < w) { const j = (y * w + x + run) * 4; if (px[j + 3] < 128 || px[j] !== px[i] || px[j + 1] !== px[i + 1] || px[j + 2] !== px[i + 2]) break; run++; }
      (paths[col] ??= []).push(`M${x} ${y}h${run}v1h-${run}z`);
      x += run;
    }
  }
  kit[f.replace('.png', '')] = {w, h, paths: Object.fromEntries(Object.entries(paths).map(([k, v]) => [k, v.join('')]))};
}
fs.writeFileSync('src/kit/layers.gen.json', JSON.stringify(kit));
console.log('layers ready:', Object.keys(kit).map((k) => `${k} ${kit[k].w}x${kit[k].h}`).join(', '));
