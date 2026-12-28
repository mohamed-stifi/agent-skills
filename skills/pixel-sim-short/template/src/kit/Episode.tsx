import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {SoundTrack} from './audio';
import {BeatProvider, Episode, VoiceTimes, buildTimeline, ease, lerp, makeCtx} from './timeline';
import {Badge, BigCaption, BigHook, Callout, Caption, ComparePanel, Defs, DitherShade, HookCard, Hud, PollCard, RewindBanner, RuleCard, StepDots, Watermark, captionHeight} from './ui';
import {C, VH, VW} from './theme';

export type SceneComponent = React.FC;

/**
 * Turns episode.json + a Scene component into a Remotion composition.
 * The Scene draws the world (backdrop, people, lenses) using useBeat(); this file adds HUD, captions,
 * special beats (hook, fail, rewind, compare, rule, summary, poll) and the sound track.
 */
export function makeEpisode(ep: Episode, Scene: SceneComponent, voice: VoiceTimes = {}) {
  const tl = buildTimeline(ep, voice);
  const Comp: React.FC = () => {
    const frame = useCurrentFrame();
    const real = makeCtx(ep, tl, frame);
    const b = real.beat;
    const kind = b.kind ?? 'caption';
    const hook = tl.beats.find((x) => (x.kind ?? 'caption') === 'hook');

    // Which moment of the story the world shows.
    let sceneFrame = frame;
    if (kind === 'rewind') {
      const to = b.to ? tl.byId[b.to]?.from ?? 0 : hook ? hook.from + hook.dur : 0;
      sceneFrame = Math.round(lerp(b.from - 1, to, ease(real.p)));
    } else if (kind === 'poll' && hook) sceneFrame = hook.from + Math.min(hook.dur - 1, 20);
    else if (kind === 'compare') sceneFrame = b.from - 1;
    const sceneCtx = sceneFrame === frame ? real : makeCtx(ep, tl, sceneFrame);

    const world = (ctxFrame: number) => (
      <BeatProvider value={ctxFrame === sceneCtx.frame ? sceneCtx : makeCtx(ep, tl, ctxFrame)}>
        <Scene />
      </BeatProvider>
    );

    const big = ep.hookStyle === 'big';
    const bigText = ep.textStyle === 'big';
    const hudOn = !!ep.hud && ['caption', 'fail', 'rewind', ...(bigText ? ['rule', 'summary'] : []), ...(big ? ['hook'] : [])].includes(kind) && tl.beats.slice(0, b.i + 1).some((x) => x.meter !== undefined);
    const capY = hudOn ? (bigText ? 77 : 86) : 44;
    const t = real.t;
    const mid = (id?: string) => {
      const x = id ? tl.byId[id] : undefined;
      return x ? x.from + Math.round(x.dur * 0.8) : b.from - 1;
    };

    return (
      <AbsoluteFill style={{backgroundColor: C.bgDeep}}>
        <svg width={VW} height={VH} viewBox={`0 0 ${VW} ${VH}`} shapeRendering="crispEdges" style={{display: 'block'}}>
          <Defs />
          {world(sceneCtx.frame)}
          {kind === 'fail' && <DitherShade amount={ease(real.p * 1.3) * 0.24 * (b.shade ?? 1)} y={capY + 30} h={VH - capY - 30} />}
          {hudOn && <Hud ctx={real} frame={frame} />}
          {ep.handle && <Watermark handle={ep.handle} y={hudOn ? (bigText ? 67 : 79) : 30} big={bigText} />}
          {b.badge && <Badge text={b.badge} frame={frame} big={bigText} />}
          {(b.labels ?? []).map((l, i) => {
            const show = Math.min(1, Math.max(0, (t - (l.at ?? 0.4 + i * 0.5)) / 0.25));
            return <Callout key={i} text={l.text} x={l.x} y={l.y} tx={l.tx} ty={l.ty} color={l.tone ? C[l.tone] : C.text} show={show} big={bigText} />;
          })}

          {kind === 'hook' && b.text && (big ? <BigHook text={b.text} y={capY + 4} /> : <HookCard text={b.text} t={t} y={capY} />)}
          {bigText && ['caption', 'fail', 'summary', 'rule'].includes(kind) && b.text && <BigCaption text={b.text} y={capY} line={kind === 'fail' ? C.r : C.boxLine} />}
          {!bigText && (kind === 'caption' || kind === 'fail' || kind === 'summary') && b.text && (
            <>
              <Caption text={b.text} y={capY} t={t} line={kind === 'fail' ? C.r : C.boxLine} />
              {kind !== 'summary' && <StepDots ctx={real} y={capY + captionHeight(b.text) + 5} />}
            </>
          )}
          {kind === 'rewind' && <RewindBanner y={capY} frame={frame} big={bigText} />}
          {!bigText && kind === 'rule' && b.text && <RuleCard text={b.text} t={t} />}
          {kind === 'compare' && (
            <g>
              <rect width={VW} height={VH} fill="#000" opacity={Math.min(0.75, t * 3)} />
              {b.text && <Caption text={b.text} y={capY} t={9} typing={false} />}
              {t > 0.15 && (
                <>
                  <ComparePanel x={16} y={150} w={113} h={170} ok={false} label={b.bad ?? 'WRONG'}>{world(mid(b.badAt))}</ComparePanel>
                  <ComparePanel x={141} y={150} w={113} h={170} ok label={b.good ?? 'RIGHT'}>{world(mid(b.goodAt))}</ComparePanel>
                </>
              )}
            </g>
          )}
          {kind === 'poll' && hook?.text && <PollCard hook={hook.text} text={b.text ?? "BE HONEST. YOU'D..."} options={b.options ?? ['WAIT', 'ACT']} pick={b.pick ?? 1} t={t} y={capY} />}
        </svg>
        <SoundTrack ep={ep} tl={tl} voice={voice} />
      </AbsoluteFill>
    );
  };
  return {Comp, total: tl.total, tl};
}
