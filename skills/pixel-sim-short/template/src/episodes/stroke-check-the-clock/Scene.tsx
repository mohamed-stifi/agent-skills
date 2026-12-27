import React from 'react';
import {
  Bed, Brain, C, Callout, Camera, Clock, Couch, Cup, DitherShade, Flow, HAIR, Hospital, Lens, Person, PhoneCall, Room, SKIN,
  Vignette, ease, lerp, mixPose, ramp, useBeat,
} from '../../kit';

// Reference scene: a stroke at home, the wrong night (sleep on it) and the right night (note the time, call).
// Pattern: everything is computed from the beat context (after / since / ramp), never from raw frames.
// Scale: people and furniture use s = 1.6 (default), so a standing person is ~1/3 of the screen.
const FLOOR = 400;
const SEAT = FLOOR - 32; // couch seat top (20 * 1.6)
const WOMAN = {skin: SKIN[2], hair: HAIR.gray, hairStyle: 'bun' as const, shirt: '#8a4fa8', pants: '#3a3550', shoes: '#d8c8e8'};
const MAN = {skin: SKIN[3], hair: HAIR.black, hairStyle: 'short' as const, shirt: '#3f8f6a', pants: '#2a3048', shoes: '#e8e8ee', sleeves: 'long' as const};
const DOC = {skin: SKIN[0], hair: HAIR.brown, hairStyle: 'short' as const, shirt: '#e8ecf4', pants: '#4a6a9a', shoes: '#ffffff', sleeves: 'long' as const};
const VESSEL: [number, number][] = [[-44, 22], [-8, 6], [12, -10], [44, -18]];

export const Scene: React.FC = () => {
  const ctx = useBeat();
  const {sec, after, since} = ctx;
  return after('er') && !after('poll') ? hospitalPart() : homePart();

  function homePart() {
    const asleep = after('tired') && since('tired') > 2.2 && !after('rewind');
    const failNight = after('fail') && !after('rewind');
    const rightNight = after('note');
    const minutes = failNight ? 7 * 60 : 21 * 60 + 40 + Math.max(0, since('cup')) * 0.6; // clock runs fast ("time sped up")
    const slump = ramp(ctx, 'cup', 0.8, 0.4) * 0.35;
    const hipX = 80, headY = SEAT - 2 - 72;
    const lensOpen = (after('clot') && !after('window') ? ramp(ctx, 'clot', 0.4) : 0) || (failNight ? ramp(ctx, 'fail', 0.5, 0.8) : 0);
    const dead = failNight ? 1 : Math.min(0.5, Math.max(0, since('clot')) * 0.06);
    const zoom = after('clot') && !after('window') ? lerp(1, 1.18, ramp(ctx, 'clot', 1.5)) : 1;
    const pointing = rightNight && !after('call');
    const calling = after('call');
    const cupT = ramp(ctx, 'cup', 0.3, 0.3);
    return (
      <g>
        <Camera zoom={zoom} cx={hipX + 40} cy={330}>
          <Room sec={sec} floorY={FLOOR} lamp={!asleep} />
          {failNight && <rect x={172} y={154} width={56} height={70} fill="#ff9a5a" opacity={0.35} />}
          <Clock x={140} y={196} r={16} minutes={minutes} />
          <Couch x={14} y={FLOOR} />
          {asleep ? (
            <Person x={112} y={SEAT - 14} rot={-90} pose="lie" {...WOMAN} eyes="closed" mouth="droop" />
          ) : (
            <Person x={hipX} y={SEAT - 2} pose={mixPose('sit', 'slump', slump)} {...WOMAN}
              eyes={after('cup') ? 'half' : 'open'} mouth={after('hook') ? 'droop' : 'flat'} brow="worried" />
          )}
          <Cup x={lerp(118, 132, cupT)} y={after('cup') ? lerp(346, FLOOR - 1, cupT) : 346}
            spilled={after('cup') && since('cup') > 0.6 ? Math.min(1, (since('cup') - 0.6) * 2) : 0} />
          {!asleep && (
            <Person x={218} y={FLOOR - 77} facing={-1} {...MAN}
              pose={pointing ? 'point' : calling ? 'stand' : 'worried'}
              hold={calling ? 'phone' : 'none'} handF={calling ? [207, 254] : undefined}
              eyes={after('cup') ? 'wide' : 'open'} mouth={calling ? 'open' : 'flat'} brow="worried" />
          )}
          <Lens x={hipX + 4} y={headY} r={46} open={lensOpen} label={failNight ? 'DAMAGE SPREAD' : 'HER BRAIN'}
            labelAt={[hipX + 4, headY - 62]} labelColor={failNight ? C.r : C.p}>
            <Brain size={1.8} health={1 - dead * 0.8} dead={dead} />
            <Flow pts={VESSEL} sec={sec} blockAt={0.45} width={3} />
          </Lens>
        </Camera>
        {pointing && <Callout text="STARTED 9:40" x={140} y={216} tx={140} ty={236} color={C.y} />}
        {calling && <PhoneCall x={170} y={250} number="911" sec={sec} status={since('call') > 1.4 ? 'ON CALL' : 'CALLING'} />}
        {asleep && <DitherShade amount={0.3} />}
        <Vignette />
      </g>
    );
  }

  function hospitalPart() {
    const flowOn = after('flow');
    const k = flowOn ? ramp(ctx, 'flow', 1.2, 0.3) : 0;
    const sitting = after('summary');
    const lensOpen = after('flow') && !after('compare') ? ramp(ctx, 'flow', 0.4) : 0;
    const bedTop = FLOOR - 42;
    return (
      <g>
        <Hospital sec={sec} floorY={FLOOR} />
        <Clock x={60} y={170} r={14} minutes={22 * 60 + 20} label={false} />
        <Person x={236} y={FLOOR - 77} facing={-1} {...DOC} pose={flowOn ? 'stand' : 'point'} eyes="open" mouth={flowOn ? 'smile' : 'flat'} />
        {sitting && <Person x={30} y={FLOOR - 77} {...MAN} pose="stand" eyes="open" mouth="smile" />}
        <Bed x={14} y={FLOOR} />
        {sitting ? (
          <Person x={120} y={bedTop - 2} pose="sit" {...WOMAN} eyes="open" mouth="smile" />
        ) : (
          <Person x={140} y={bedTop - 14} rot={-90} pose="lie" {...WOMAN} eyes={flowOn ? 'open' : 'half'} mouth={flowOn ? 'flat' : 'droop'} />
        )}
        <Lens x={86} y={272} r={46} open={lensOpen} label="BLOOD FLOWS AGAIN" labelAt={[96, 212]} labelColor={C.g}>
          <Brain size={1.8} health={lerp(0.55, 0.95, k)} dead={lerp(0.3, 0.2, k)} />
          <Flow pts={VESSEL} sec={sec} blockAt={k > 0.5 ? undefined : 0.45} width={3} amount={lerp(0.6, 1, ease(k))} />
        </Lens>
        <Vignette />
      </g>
    );
  }
};
