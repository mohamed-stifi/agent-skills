// Virtual pixel grid. Everything is drawn at 270x480 and upscaled x4 (nearest) to 1080x1920 by render.sh.
export const VW = 270;
export const VH = 480;
export const FPS = 30;

// Night palette measured from the reference set (dark navy world, bright HUD accents).
export const C = {
  bg: '#1d2236',
  bgDeep: '#12152a',
  panel: '#11152a',
  panelLine: '#2b6f73', // teal HUD border
  boxLine: '#b9c1e3', // caption box border (lavender)
  text: '#eef1f8',
  dim: '#7a83a6',
  faint: '#3a4163',
  r: '#ff5f5a', // danger, wrong, loss
  g: '#8fe36a', // right action, recovery
  y: '#ffe25e', // key fact, numbers
  p: '#ff6fb5', // organs (heart, brain)
  c: '#5fd6e6', // oxygen, water, cold
  o: '#ffa24a', // heat, burn, fire
  w: '#ffffff',
  d: '#7a83a6',
  shadow: '#0a0c18',
};

export type Tone = 'r' | 'g' | 'y' | 'p' | 'c' | 'o' | 'w' | 'd';
export const tone = (t: Tone | undefined, fallback = C.text) => (t ? C[t] : fallback);

// Skin / hair presets for the Person puppet.
export const SKIN = ['#f3cfae', '#e0aa80', '#b97f55', '#8a5a3a', '#5e3b26'];
export const HAIR = {black: '#1e1a22', brown: '#5a3624', blond: '#d9b25a', gray: '#b8b8c4', red: '#a8442a', white: '#e6e6ee'};
