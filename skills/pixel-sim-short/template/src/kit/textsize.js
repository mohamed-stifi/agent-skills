// Text sizes shared by the kit and the Node scripts (check.mjs, qc.mjs). The large font is 5x7 dots; 1 dot = 4 px in the MP4.
export const PX = 4;
/** "textStyle": "big": whole-number scale only, so the pixels stay even. */
export const BIG_CAPTION = {scale: 2, chars: 18, lines: 2};
export const letterPx = (/** @type {number} */ scale) => 7 * scale * PX;
export const strokePx = (/** @type {number} */ scale) => scale * PX;
/** Big HUD: number at scale 3, word at scale 2, in 216 free dots. */
export const HUD_ROOM = 216;
export const hudWidth = (/** @type {string} */ value, /** @type {string} */ word) => value.length * 18 + word.length * 12;
