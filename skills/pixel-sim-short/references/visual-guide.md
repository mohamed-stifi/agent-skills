# Visual guide (Scene.tsx)

The kit draws the HUD, captions, dots, watermark, badges, fail darkening, rewind, compare, rule, poll and all sound.
**Your Scene only draws the world**: backdrop, people, props, lenses, callouts — as a function of the beat.

## Grid and layout (270 × 480 virtual pixels, upscaled ×4)

```
y   0– 14   badge (top-left, only when a beat has "badge")
y  16– 76   HUD (when the episode has hud + a meter value)
y  79       watermark @handle
y  86–112   caption box (+ step dots under it). Without HUD (hook/poll/summary): y 44.
y 130–400   THE SCENE — people, lenses, action. Keep faces/lenses here.
y 400–480   floor only; TikTok's caption/buttons cover it. Right edge x>235 is under the like/share buttons.
```
- Floor at `FLOOR = 400`. People and furniture default to `s = 1.6` → a standing person is ~150 px (⅓ height).
- Place a person by the hip: `y = surfaceY - HIP.<pose> * s`, where surfaceY is the floor, a seat top or a bed top.
  `HIP` (unscaled): stand/worried/point 48 · kneel/lean 24 · sit 24 (feet hang to the floor; seat top = floor − 24·s) ·
  slump 22 · sitFloor/propped 5 (on the ground, legs straight) · lie/fallen/legsUp 9 (`rot={-90}`, head goes left).
  Couch seat top = `FLOOR - 32`; bed top = `FLOOR - 42` (at s 1.6).
- **Big hook text** (`hookStyle: "big"`) ends at about y 218 with 3 lines: heads and action stay below it.
- With big text the HUD shows only the first of `hud.tags`. Set `handle` to the real page.
- **Lens safe zone**: centre y 175–360, radius 40–50, so its top stays below the caption (y ≥ 125). `labelAt` y ≥ 125.
  If the body part is higher, put the lens beside the person and let the callout line point at the part.
- `Park` is a night scene; its grass starts at `floorY`. All backdrops are night except `Hospital`.

## Recipe

```tsx
export const Scene: React.FC = () => {
  const ctx = useBeat();
  const {sec, after, since} = ctx;
  const lensOpen = after('clot') && !after('window') ? ramp(ctx, 'clot', 0.4) : 0;   // open on a beat, close on another
  return (
    <g>
      <Camera zoom={after('clot') ? lerp(1, 1.18, ramp(ctx, 'clot', 1.5)) : 1} cx={120} cy={330}>
        <Room sec={sec} floorY={400} />
        <Couch x={14} y={400} />
        <Person x={80} y={366} pose={mixPose('sit', 'slump', ramp(ctx, 'cup', 0.8))} mouth="droop" {...WOMAN} />
        <Person x={218} y={323} facing={-1} pose={after('note') ? 'point' : 'worried'} {...MAN} />
        <Lens x={84} y={292} r={46} open={lensOpen} label="HER BRAIN" labelAt={[84, 230]} labelColor={C.p}>
          <Brain size={1.8} health={0.8} dead={0.3} />
          <Flow pts={[[-44, 22], [-8, 6], [12, -10], [44, -18]]} sec={sec} blockAt={0.45} />
        </Lens>
      </Camera>
      <Vignette />
    </g>
  );
};
```

## Cross-section shots (8bit style) — see `frostbite-dont-rub/Scene.tsx`
1. A beat that names something inside the body cuts to `<Void/>` + `<CrossSection y={140} layers=…/>` (fills y 140–380).
2. **Dive in**: for the first 0.8 s of that beat keep the outside scene and zoom the `Camera` onto the body part
   (`zoom` 1 → 3.4 around the hand), then cut to the tissue with a 0.15 s `Flash`. Same dive on the way back (fail / recovery).
3. Show the mechanism with particles: blood `rbc` flowing in the vessel band (slow + thin = cold, shock, blood loss),
   `gather` for things that pile up (platelets, ice, white cells), `tint` for the whole tissue changing state.
4. Put the shot's labels in `episode.json` (`labels`), not in the Scene.
5. Parallax: wrap the far backdrop in `<Camera {...cam} depth={0.4}>` and the people in `<Camera {...cam}>`.

## Rules

1. One place per story half (e.g. home → hospital). Switch with `after('<beat>')`, not with cuts mid-beat.
2. Every caption beat changes something you can see: a pose (`mixPose` + `ramp`), a lens, a prop, a callout, an expression.
3. Open a `Lens` on the body part the caption names, centred on it, r 40–50. Close it when the topic changes.
   Inside the lens use organ parts (`Brain`, `Heart`, `Lungs`, `Flow`, `Bone`, `BodyGhost`) in lens space (0,0 = centre).
4. The wrong-way beats and the right-way beats must look different at their key moment — the compare panels freeze the
   scene at 80 % of the `badAt` / `goodAt` beats.
5. Expressions tell the story: `eyes` open/half/closed/wide/x, `mouth` flat/open/smile/frown/droop/o, `brow` worried, `sweat`, `pale` 0..1.
6. Use `Callout` for 1–3-word labels with a leader line ("STARTED 9:40", "INSIDE HER LEGS").
7. Use `Camera` push-ins (≤ 1.25×) on lens beats only. `Camera` zooms around the fixed point (cx, cy) — that point stays
   put on screen; at zoom 1 nothing moves. Put `Callout`s inside the Camera if they point at world things.
8. The poll beat shows the hook moment again (automatic) — make sure the hook moment reads well alone.
9. Darkness/night: draw with `DitherShade` (pixel dither), never smooth opacity gradients over the whole frame.
10. Prefer kit props; for a missing object draw it with `<rect>`/`<path>` + 1 px dark outline (`#0b0d1a`), flat colors, no gradients.
11. No text in the scene except `Callout`, `Clock` and `PhoneCall` labels — captions belong to episode.json.
12. Falls: `const f = fall(ramp(ctx, 'collapse', 0.7), feetX, FLOOR)` then `<Person {...f} ... />`: the feet stay at feetX and the body pivots over them to lying, head left (≈ 77 px left of feetX at s 1.6).
13. Feet must touch the surface: if a pose has the shins hanging (`sit`), only use it on a seat; on the ground use `sitFloor`/`propped`.
