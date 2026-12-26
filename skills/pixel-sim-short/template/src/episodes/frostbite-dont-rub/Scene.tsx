import React from 'react';
import {
  C, Camera, Cells, Chair, CrossSection, Flash, HAIR, Person, Room, SKIN, Snow, SnowField, Table, Vignette, Void,
  cameraAt, ease, frostColor, layout, lerp, ramp, useBeat, walkPose,
} from '../../kit';

// Survival episode: frostbite. Three places: outside (snow), inside the finger (cross-section), inside the house.
// The "ZOOM: FINGER" beats dive from the hands into the tissue with a camera keyframe, then cut to the cross-section.
const FLOOR = 400;
const VICTIM = {skin: SKIN[1], hair: HAIR.brown, hairStyle: 'cap' as const, shirt: '#c8503a', pants: '#2a3048', shoes: '#3a2a22', sleeves: 'long' as const};
const FRIEND = {skin: SKIN[3], hair: HAIR.black, hairStyle: 'short' as const, shirt: '#3a7bd5', pants: '#2c3350', shoes: '#3a2a22', sleeves: 'long' as const};
const LAYERS = [{t: 'epidermis' as const}, {t: 'dermis' as const}, {t: 'vessel' as const}, {t: 'dermis' as const, h: 30}, {t: 'fat' as const}, {t: 'muscle' as const}, {t: 'bone' as const}];
const L = layout(140, LAYERS);
const VESSEL = L[2], DERMIS = L[1], DERMIS2 = L[3];
const ZOOM_IN = 0.8; // seconds of camera dive before the cut to the tissue

export const Scene: React.FC = () => {
  const ctx = useBeat();
  const {sec, after, since, beat} = ctx;
  const id = beat.id;
  const tissueBeats = ['cold', 'signs', 'ice', 'dry', 'fail', 'melt'];
  const diving = ['cold', 'fail', 'melt'].includes(id) && ctx.t < ZOOM_IN;
  if (tissueBeats.includes(id) && !diving) return tissue();
  if (['inside', 'soak', 'sting', 'summary', 'rule'].includes(id)) return house();
  return outside();

  // ---------------------------------------------------------------- outside in the snow
  function outside() {
    const rubbing = after('wrong') && !after('inside') && id !== 'refreeze';
    const walking = id === 'refreeze';
    const vx = walking ? 150 - since('refreeze') * 14 : 110;
    const cold = after('signs') ? 1 : ramp(ctx, 'hook', 2);
    const hands: [number, number][] = [[vx + 28, 290], [vx + 24, 293]];
    const cam = diving ? {zoom: lerp(1, 3.4, ease(ctx.t / ZOOM_IN)), cx: hands[0][0], cy: hands[0][1]} : {zoom: 1, cx: 135, cy: 240};
    const r = Math.sin(sec * 18) * 3;
    return (
      <g>
        <Camera {...cam} depth={0.4}><SnowField sec={sec} floorY={FLOOR} /></Camera>
        <Camera {...cam}>
          <Person x={vx} y={FLOOR - 77} {...VICTIM} skin={frostColor(VICTIM.skin, cold * 0.25)}
            pose={walking ? walkPose(sec * 1.6) : 'stand'} handF={walking ? undefined : hands[0]} handB={walking ? undefined : hands[1]}
            eyes={rubbing ? 'wide' : 'open'} mouth={rubbing ? 'open' : 'frown'} brow="worried" pale={cold * 0.4} facing={walking ? -1 : 1} />
          {!walking && hands.map(([x, y], i) => <rect key={i} x={x - 3} y={y - 3} width={6} height={6} fill={frostColor('#e0aa80', cold)} stroke="#0b0d1a" strokeWidth={1} />)}
          {(rubbing || walking) && (
            <Person x={walking ? vx + 40 : 178} y={FLOOR - 77} facing={-1} {...FRIEND} pose={walking ? walkPose(sec * 1.6 + 0.5) : 'stand'}
              handF={rubbing ? [hands[0][0] + 4 + r, hands[0][1]] : undefined} handB={rubbing ? [hands[1][0] + 4 - r, hands[1][1] + 2] : undefined}
              eyes="open" mouth="flat" />
          )}
          {rubbing && <rect x={hands[0][0] - 2 + r} y={hands[0][1] - 4} width={4} height={3} fill="#ffffff" />}
        </Camera>
        <Snow sec={sec} />
        <Vignette />
      </g>
    );
  }

  // ---------------------------------------------------------------- inside the finger (8bit-style cross-section)
  function tissue() {
    const coldK = after('melt') ? 1 - ramp(ctx, 'melt', 2, ZOOM_IN) : ramp(ctx, 'cold', 1.5, 0.3);
    const iceK = after('melt') ? 1 - ramp(ctx, 'melt', 1.8, ZOOM_IN) : after('ice') ? ramp(ctx, 'ice', 1.5) : 0;
    const dryK = after('dry') && !after('melt') ? ramp(ctx, 'dry', 1.2) : 0;
    const tearK = id === 'fail' ? ramp(ctx, 'fail', 1.2, ZOOM_IN) : 0;
    const flash = ['cold', 'fail', 'melt'].includes(id) ? Math.max(0, 1 - (ctx.t - ZOOM_IN) / 0.15) : 0;
    const cam = cameraAt(ctx, [{at: 'ice', zoom: 1.15, cx: 120, cy: 190, dur: 1.5}, {at: 'wrong', zoom: 1, cx: 135, cy: 240}]);
    const band = (l: {y0: number; y1: number}): [number, number, number, number] => [0, l.y0 + 3, 270, l.y1 - 3];
    return (
      <g>
        <Void color="#101528" />
        <Camera {...cam}>
          <CrossSection y={140} layers={LAYERS} scroll={sec * 4}
            tint={tearK > 0 ? {color: C.r, amount: 0.3 + tearK * 0.3} : {color: '#dff6ff', amount: Math.max(coldK * 0.25, iceK * 0.7)}} />
          <Cells kind="rbc" n={26} sec={sec} area={[0, VESSEL.y0 + 1, 270, VESSEL.y1 - 1]} speed={lerp(32, 5, coldK)} amount={lerp(1, 0.3, coldK)} />
          <Cells kind="ice" n={34} sec={sec} mode="gather" from={band(DERMIS)} to={band(DERMIS)} amount={iceK} size={0.4 + iceK * (0.9 + dryK * 0.4)} seed={3} />
          <Cells kind="ice" n={20} sec={sec} mode="gather" from={band(DERMIS2)} to={band(DERMIS2)} amount={iceK} size={0.4 + iceK * 0.8} seed={9} />
          <Cells kind="tear" n={40} sec={sec} mode="gather" from={band(DERMIS)} to={band(DERMIS)} amount={tearK} seed={5} />
          {dryK > 0 && <Cells kind="water" n={16} sec={sec} mode="gather" from={band(DERMIS)} to={[0, VESSEL.y0 - 4, 270, VESSEL.y0]} t={dryK} seed={7} />}
        </Camera>
        <Flash amount={flash} />
        <Vignette />
      </g>
    );
  }

  // ---------------------------------------------------------------- inside the house
  function house() {
    const soaking = after('soak');
    const sting = id === 'sting';
    const bowl = {x: 112, y: 336, w: 30, h: 10};
    const hands: [number, number][] = soaking ? [[120, 341], [130, 342]] : [[118, 318], [112, 321]];
    const warm = soaking ? ramp(ctx, 'soak', 2.5) : 0;
    return (
      <g>
        <Room sec={sec} floorY={FLOOR} lamp />
        <Table x={104} y={FLOOR} w={50} h={34} />
        <Chair x={86} y={FLOOR} />
        <Person x={90} y={FLOOR - 40} pose="sit" {...VICTIM} skin={frostColor(VICTIM.skin, (1 - warm) * 0.25)}
          handF={hands[0]} handB={hands[1]} eyes={sting ? 'closed' : 'open'} mouth={sting ? 'frown' : soaking ? 'flat' : 'frown'} brow="worried" />
        {hands.map(([x, y], i) => <rect key={i} x={x - 3} y={y - 3} width={6} height={6} fill={sting ? '#e05a5a' : frostColor('#e0aa80', 1 - warm)} stroke="#0b0d1a" strokeWidth={1} />)}
        {soaking && (
          <g>
            <rect x={bowl.x} y={bowl.y} width={bowl.w} height={bowl.h} fill="#4a8ad0" opacity={0.85} />
            <rect x={bowl.x - 2} y={bowl.y + bowl.h} width={bowl.w + 4} height={3} fill="#d8d8e0" stroke="#0b0d1a" strokeWidth={1} />
            {[0, 1, 2].map((k) => <rect key={k} x={bowl.x + 6 + k * 9} y={Math.round(bowl.y - 6 - ((sec * 12 + k * 5) % 14))} width={1} height={3} fill="#c8d0e0" opacity={0.7} />)}
          </g>
        )}
        <Person x={216} y={FLOOR - 77} facing={-1} {...FRIEND} pose={soaking ? 'stand' : 'point'} eyes="open" mouth={soaking ? 'smile' : 'flat'} />
        <Vignette />
      </g>
    );
  }
};
