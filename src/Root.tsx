import React from 'react';
import {Composition, type CalculateMetadataFunction} from 'remotion';
import rawTimeline from './timeline.json';
import type {TimelineSpec} from './kit/types';
import {ShortComposition, type ShortCompositionProps} from './ShortComposition';

const defaultTimeline = rawTimeline as TimelineSpec;

const calculateMetadata: CalculateMetadataFunction<ShortCompositionProps> = ({props}) => {
  const {timeline} = props;
  const totalSceneFrames = timeline.scenes.reduce((acc, s) => acc + s.durationFrames, 0);
  const totalTransitionFrames = timeline.scenes.reduce(
    (acc, s) => acc + (s.transitionAfter ? s.transitionAfter.durationFrames : 0),
    0,
  );

  return {
    durationInFrames: totalSceneFrames - totalTransitionFrames,
    fps: timeline.fps,
    width: timeline.width,
    height: timeline.height,
  };
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="ShortVideo"
      component={ShortComposition}
      defaultProps={{timeline: defaultTimeline}}
      calculateMetadata={calculateMetadata}
    />
  );
};
