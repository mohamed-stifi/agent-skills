# Effects: fire, water, smoke, weather, impacts

Drawing a splash or a flame from rectangles takes long and looks like a beginner's. [pixelfx](https://github.com/patch-gg/pixelfx) (MIT, by Patch, with work by
Hugo Duprez) has 244 effects in code. We use one reviewed version: no network, no random numbers without a seed.

```bash
cd STUDIO && bash scripts/add_fx.sh && ls src/fx-lib/fx/water      # splash, ripples, rain-splash, wave-crash...
sed -n '/export const meta/,/^};/p' src/fx-lib/fx/water/splash.js  # its size, origin, length, options
```
```tsx
import * as core from '../../fx-lib/core/index.js';
import * as splash from '../../fx-lib/fx/water/splash.js';
<Fx core={core} effect={splash} x={135} y={300} t={ctx.since('drop')} seed={4} options={{stone: false}} />
```
- `x, y` is the effect's origin: water line, feet, mouth of the flame. `t` is seconds since it starts; it draws nothing before 0 and nothing after its end.
- A person stands in it: once with `layer="back"` before the person, once with `layer="front"` after.
- `palette` in `options` fits it to the scene's colours. `scale` only 1, 2 or 3, so pixels stay square; 1 matches the kit.
- Choose by looking: draw a still at 3 moments of the effect in your scene. One strong effect in a shot; the main object stays readable.
- Most categories also show a stand-in fighter. Use the plain ones (water, fire, weather, explosions, nature), or look at the still first.
- A loop is calculated from its first second: keep `t` under about 20.
