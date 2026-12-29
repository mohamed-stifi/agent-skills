import React from 'react';
import {Audio, Sequence, interpolate, staticFile} from 'remotion';
import {Episode, Timeline, VoiceTimes, typeSec} from './timeline';
import {FPS} from './theme';

// Sound files live in public/sfx/*.wav and public/music/*.wav (made by scripts/make_audio.mjs).
export const SFX = ['blip', 'type', 'sting', 'thud', 'crack', 'heart', 'heartfast', 'beep', 'flatline', 'whoosh', 'rewind', 'fail', 'success', 'impact', 'pop', 'click', 'ring', 'siren', 'tick', 'splash', 'gasp', 'fire', 'zap'] as const;

const AUTO: Record<string, {id: string; vol: number}[]> = {
  hook: [{id: 'sting', vol: 0.8}],
  fail: [{id: 'fail', vol: 0.7}],
  rewind: [{id: 'rewind', vol: 0.8}],
  compare: [{id: 'whoosh', vol: 0.6}],
  rule: [{id: 'impact', vol: 0.8}],
  poll: [{id: 'click', vol: 0.6}],
  summary: [{id: 'success', vol: 0.5}],
  caption: [{id: 'blip', vol: 0.35}],
};

export const SoundTrack: React.FC<{ep: Episode; tl: Timeline; voice?: VoiceTimes}> = ({ep, tl, voice = {}}) => {
  const voiced = !!ep.voice?.enabled && Object.keys(voice).length > 0;
  const music = ep.music ?? 'tense';
  const mv = (ep.musicVol ?? 0.32) * (voiced ? 0.45 : 1); // duck the music under a voice
  const items: React.ReactNode[] = [];
  tl.beats.forEach((b) => {
    const kind = b.kind ?? 'caption';
    (ep.autoSfx === false ? [] : AUTO[kind] ?? []).forEach((a, k) => items.push(
      <Sequence key={`${b.id}-auto${k}`} from={b.from} durationInFrames={FPS * 3} layout="none">
        <Audio src={staticFile(`sfx/${a.id}.wav`)} volume={a.vol} />
      </Sequence>,
    ));
    if (voiced && voice[b.id]) items.push(
      <Sequence key={`${b.id}-voice`} from={b.from + 3} durationInFrames={Math.round((voice[b.id] + 0.3) * FPS)} layout="none">
        <Audio src={staticFile(`voice/${ep.id}/${b.id}.wav`)} volume={1} />
      </Sequence>,
    );
    if (b.text && (kind === 'caption' || kind === 'fail') && !voiced && ep.textStyle !== 'big') {
      const len = Math.max(1, Math.round(typeSec(b.text) * FPS));
      items.push(
        <Sequence key={`${b.id}-type`} from={b.from} durationInFrames={len} layout="none">
          <Audio src={staticFile('sfx/type.wav')} volume={0.22} />
        </Sequence>,
      );
    }
    (b.sfx ?? []).forEach((s, k) => {
      const r = typeof s === 'string' ? {id: s} : s;
      const from = b.from + Math.round((r.at ?? 0) * FPS);
      const dur = r.loop ? Math.round((r.len ?? b.dur / FPS) * FPS) : FPS * 4;
      items.push(
        <Sequence key={`${b.id}-sfx${k}`} from={from} durationInFrames={dur} layout="none">
          <Audio src={staticFile(`sfx/${r.id}.wav`)} volume={r.vol ?? 0.8} loop={r.loop} />
        </Sequence>,
      );
    });
  });
  return (
    <>
      {music !== 'none' && (
        <Audio src={staticFile(`music/${music}.wav`)} loop
          volume={(f) => mv * interpolate(f, [0, 15, tl.total - 30, tl.total], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})} />
      )}
      {items}
    </>
  );
};
