import React from 'react';
import {Composition} from 'remotion';
import rawTimeline from './timeline.json';
import type {TimelineSpec} from './kit/types';
import {ShortComposition} from './ShortComposition';

const timeline = rawTimeline as TimelineSpec;

const totalSceneFrames = timeline.scenes.reduce((acc, s) => acc + s.durationFrames, 0);
const totalTransitionFrames = timeline.scenes.reduce(
  (acc, s) => acc + (s.transitionAfter ? s.transitionAfter.durationFrames : 0),
  0,
);
const durationInFrames = totalSceneFrames - totalTransitionFrames;

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="ShortVideo"
      component={ShortComposition}
      durationInFrames={durationInFrames}
      fps={timeline.fps}
      width={timeline.width}
      height={timeline.height}
    />
  );
};
