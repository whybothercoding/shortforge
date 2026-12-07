import React from 'react';
import {Audio, staticFile} from 'remotion';
import {TransitionSeries, linearTiming} from '@remotion/transitions';
import rawTimeline from './timeline.json';
import type {TimelineSpec} from './kit/types';
import {OutroScene, ReadmeScene, ScreenScene, YoutubeScene} from './kit/frames';
import {getTransitionPresentation} from './kit/transitions';

const timeline = rawTimeline as TimelineSpec;

export const ShortComposition: React.FC = () => {
  return (
    <>
      <Audio src={staticFile(timeline.audio.src)} volume={timeline.audio.volume} />
      <TransitionSeries>
        {timeline.scenes.map((scene) => {
          let content: React.ReactNode = null;
          if (scene.type === 'screen' && scene.src) {
            content = (
              <ScreenScene
                src={scene.src}
                badge={scene.badge}
                title={scene.title}
                subtitle={scene.subtitle}
                textEffect={scene.textEffect}
                durationFrames={scene.durationFrames}
                zoom={scene.zoom}
              />
            );
          } else if (scene.type === 'github-readme' && scene.src) {
            content = (
              <ReadmeScene
                src={scene.src}
                badge={scene.badge}
                title={scene.title}
                subtitle={scene.subtitle}
                textEffect={scene.textEffect}
                tilt25d={scene.tilt25d}
                durationFrames={scene.durationFrames}
                scroll={scene.scroll}
              />
            );
          } else if (scene.type === 'youtube-clip' && scene.src) {
            content = (
              <YoutubeScene
                src={scene.src}
                badge={scene.badge}
                title={scene.title}
                subtitle={scene.subtitle}
                textEffect={scene.textEffect}
                durationFrames={scene.durationFrames}
              />
            );
          } else {
            content = (
              <OutroScene
                badge={scene.badge}
                title={scene.title}
                subtitle={scene.subtitle}
                textEffect={scene.textEffect}
              />
            );
          }

          return (
            <React.Fragment key={scene.id}>
              <TransitionSeries.Sequence durationInFrames={scene.durationFrames}>
                {content}
              </TransitionSeries.Sequence>
              {scene.transitionAfter && (
                <TransitionSeries.Transition
                  presentation={getTransitionPresentation(scene.transitionAfter.type)}
                  timing={linearTiming({durationInFrames: scene.transitionAfter.durationFrames})}
                />
              )}
            </React.Fragment>
          );
        })}
      </TransitionSeries>
    </>
  );
};
