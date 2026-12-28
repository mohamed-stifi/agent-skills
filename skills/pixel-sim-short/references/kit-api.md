# Kit API (`import {...} from '../../kit'`)

All coordinates are virtual pixels (270 × 480). Colors: `C.r C.g C.y C.p C.c C.o C.text C.dim`; skin `SKIN[0..4]`; hair `HAIR.black|brown|blond|gray|red|white`.

## Beat context
- `useBeat()` → `{sec, t, p, beat, since(id), prog(id), after(id)}` — `since` = seconds since beat `id` started (negative before);
  `prog` = 0..1 progress of beat `id`; `after(id)` = current beat is `id` or later.
- `ramp(ctx, id, dur = 0.6, delay = 0)` → eased 0..1 starting `delay` s after beat `id` starts. `ease(x)`, `lerp(a, b, t)`, `clamp01(x)`.

## People
`<Person x y s=1.6 facing={1|-1} rot pose handF handB skin hair hairStyle shirt pants shoes sleeves eyes mouth brow sweat pale hold phoneText opacity />`
- `x, y` = hip position. `pose`: `'stand' 'worried' 'point' 'sit' 'slump' 'kneel' 'lean' 'sitFloor' 'propped' 'lie' 'fallen' 'legsUp'` or a `Pose` object.
- `lie`/`fallen`/`legsUp` need `rot={-90}` (head left, face up; `legsUp` = legs raised ~45°). `facing={-1}` mirrors (faces left).
- `Pose` object: `{torso, tilt, armB: [upper, fore], armF: [upper, fore], legB: [thigh, shin], legF: [thigh, shin]}`, all
  **absolute** angles in degrees in the person's own space (before `rot`): 0 = down, 90 = forward (the way they face),
  180 = up, −90 = backward. `torso` 180 = upright, 150 = leaning forward, 210 = leaning back; `tilt` = head angle vs torso.
  Example straight legs forward: `legF: [90, 90]`; knee bent, shin down: `[90, 0]`; kneeling shin on the floor behind: `[10, -90]`.
- `HIP.<pose>` = unscaled floor-to-hip height (see visual-guide). `fall(t, feetX, floorY, s?, side?)` → `{x, y, rot, pose}` for a collapse pivoting over the feet (side -1 = head ends left).
- `mixPose(a, b, t)` blends two poses; `walkPose(phase)` walking cycle (phase = sec × 1.6, move x yourself).
- `handF` / `handB` = **world** point the front/back hand reaches (2-bone IK) — CPR on a chest, hand on a wound, phone at the ear.
- `hairStyle`: short long bun curly bald cap (`capColor`) · `eyes`: open closed wide x half · `mouth`: flat open smile frown droop o ·
  `brow`: none worried angry · `hold="phone"` draws a phone in the front hand · `pale` 0..1 grays the face.

## Body (inside lenses)
- `<Lens x y r open label labelAt={[x,y]} labelColor>children</Lens>` — children in lens space (0,0 = centre). `open` 0..1 pops it in.
- `<Brain size health dead />` health 0..1 gray→pink; dead 0..1 dark zone.
- `<Heart size bpm sec />` bpm 0 = stopped (gray).
- `<Lungs size o2 sec breathing />` o2 0..1 cyan dots.
- `<Flow pts={[[x,y],...]} sec speed gap width color dot blockAt amount />` moving blood/air dots; `blockAt` 0..1 = clot (dots pile up).
- `<Bone len angle crack />` crack 0..1 · `<BodyGhost size rot />` silhouette for whole-body lenses.
- `<Airway size swell sec />` throat cross-section, swell 0..1 closes it.

## Cross-section shots (8bit style: "inside the skin")
- `<CrossSection y layers={[{t:'epidermis'},{t:'dermis'},{t:'vessel'},{t:'fat'},{t:'muscle'},{t:'bone'}]} x w scroll cut tint />`
  tissues: `epidermis 22 · dermis 48 · vessel 16 · fat 48 · muscle 40 · bone 32 · nerve 10 · alveoli 48` px tall (override with `h`).
  `scroll` slides the tiles (e.g. `sec*4`); `cut={{x, hw, depth, fill, heal}}` V wound with rising blood / closing;
  `tint={{color, amount}}` (frost `#dff6ff`, burn `C.o`, damage `C.r`).
- `layout(y, layers)` → each layer's `{y0, y1}`: put particles in the vessel band, labels on the fat…
- `<Cells kind n sec mode area from to speed t amount size seed />` deterministic particles. kinds: `rbc platelet wbc bacteria
  virus ice uv o2 co smoke water spark tear`. modes: `flow` (stream through `area` at `speed` px/s), `gather` (from `from` to
  `to` as `t` 0→1, then stick — platelets plugging, white cells swarming, crystals packing), `drift` (float in `area`).
  `amount` 0..1 thins the swarm; `size` grows each cell.
- `cameraAt(ctx, [{at:'ice', zoom:1.15, cx:120, cy:190, dur:1.5}, ...])` → `{zoom,cx,cy}` keyframes on beats; spread into `<Camera>`.
- `<Camera ... depth={0.4}>` = the same move at 40 % strength → parallax for far layers (2.5D, replaces Blender/Unreal).
- `frostColor(hex, k)` washes a color toward frozen white (skin, hands).

## World
- Backdrops (full frame, take `sec`, `floorY`): `Room` (window, moon, lamp; `lamp`, `window`), `Street` (`rain`), `Cabin` (plane),
  `Kitchen`, `Park`, `SnowField` (snowy night), `Hospital` (monitor), `Void` (plain, for cross-sections).
- Props (bottom anchor x,y; `s` default 1.6): `Couch w color`, `Chair color facing`, `Bed w`, `Table w h color`, `Cup spilled`, `Door open`.
- More props (s default 1.6): `Ambulance x y sec facing` (blinking lights), `Injector x y rot` (adrenaline pen), `Bee x y sec`.
- Unscaled props: `Clock x y r minutes label` (minutes since midnight), `PhoneCall x y number status sec`, `Moon`, `Stars`, `Rain`.
- FX: `Snow sec n wind`, `Rain sec`, `Camera zoom cx cy` (wrap the world; zooms around the fixed point cx,cy; zoom 1 = no change), `DitherShade amount x y w h`, `Vignette`, `Flash amount color`, `shake(sec, start, dur, amp)` → transform string.
- `DitherGrad x y w h from to bands` pixel gradient, `Floor y color kind=wood|tile|concrete|carpet`.
- `Callout text x y tx ty color show` label at (tx,ty) with a dotted leader to (x,y).

## Text (rarely needed in scenes)
`<PixelText text x y size="lg|sm" scale align maxChars color />` with the same `{r}..{/}` markup.
