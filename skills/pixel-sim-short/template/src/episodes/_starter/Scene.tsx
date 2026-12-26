import React from 'react';
import {C, Couch, Lens, Heart, Person, Room, SKIN, HAIR, Vignette, mixPose, ramp, useBeat} from '../../kit';

// Starter scene. Replace with your place, cast and lenses. See references/visual-guide.md.
const FLOOR = 400;
export const Scene: React.FC = () => {
  const ctx = useBeat();
  const {sec, after} = ctx;
  const lens = after('inside') && !after('wrong') ? ramp(ctx, 'inside', 0.4) : 0;
  return (
    <g>
      <Room sec={sec} floorY={FLOOR} />
      <Couch x={14} y={FLOOR} />
      <Person x={80} y={FLOOR - 34} pose={mixPose('sit', 'slump', ramp(ctx, 'wrong', 1))} skin={SKIN[1]} hair={HAIR.brown} hairStyle="long" shirt="#c0505a" />
      <Person x={218} y={FLOOR - 77} facing={-1} pose={after('right1') ? 'kneel' : 'worried'} skin={SKIN[3]} shirt="#3f8f6a" />
      <Lens x={84} y={320} r={44} open={lens} label="HER HEART" labelAt={[84, 262]} labelColor={C.p}>
        <Heart size={2} bpm={after('fail') ? 0 : 80} sec={sec} />
      </Lens>
      <Vignette />
    </g>
  );
};
