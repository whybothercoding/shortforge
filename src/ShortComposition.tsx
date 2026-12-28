import React from 'react';
import {Audio, staticFile} from 'remotion';
import {TransitionSeries, linearTiming} from '@remotion/transitions';
import type {TimelineSpec} from './kit/types';
import {CaptionsOverlay} from './kit/captions';
import {FaceBubbleOverlay} from './kit/face-bubble';
import {KenBurnsScene, OutroScene, ReadmeScene, ScreenScene, YoutubeScene} from './kit/frames';
import {BrandLogoOverlay, SceneOverlay} from './kit/overlays';
import {
  BulletPanelScene,
  KineticTypeScene,
  MetricCardScene,
  SplitScreenScene,
  VideoBgScene,
} from './kit/templates';
import {getTransitionPresentation} from './kit/transitions';

export type ShortCompositionProps = {
  timeline: TimelineSpec;
};

export const ShortComposition: React.FC<ShortCompositionProps> = ({timeline}) => {
  return (
    <>
      {timeline.theme?.fontUrl ? (
        <style>{`@import url('${timeline.theme.fontUrl}');`}</style>
      ) : null}
      {timeline.audio?.src && <Audio src={staticFile(timeline.audio.src)} volume={timeline.audio.volume} />}
      {timeline.voiceover?.src && (
        <Audio src={staticFile(timeline.voiceover.src)} volume={timeline.voiceover.volume ?? 1} />
      )}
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
                startFrom={scene.startFrom}
                endAt={scene.endAt}
                muted={scene.muted}
                volume={scene.volume}
                zoom={scene.zoom}
                callout={scene.callout}
                theme={timeline.theme}
              />
            );
          } else if (scene.type === 'github-readme' && scene.src) {
            content = (
              <ReadmeScene
                src={scene.src}
                url={scene.url}
                badge={scene.badge}
                title={scene.title}
                subtitle={scene.subtitle}
                textEffect={scene.textEffect}
                tilt25d={scene.tilt25d}
                durationFrames={scene.durationFrames}
                scroll={scene.scroll}
                theme={timeline.theme}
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
                startFrom={scene.startFrom}
                endAt={scene.endAt}
                muted={scene.muted}
                volume={scene.volume}
                theme={timeline.theme}
              />
            );
          } else if (scene.type === 'ken-burns' && scene.src) {
            content = (
              <KenBurnsScene
                src={scene.src}
                badge={scene.badge}
                title={scene.title}
                subtitle={scene.subtitle}
                textEffect={scene.textEffect}
                durationFrames={scene.durationFrames}
                kenBurns={scene.kenBurns}
                theme={timeline.theme}
              />
            );
          } else if (scene.type === 'kinetic-type' && scene.kinetic) {
            content = (
              <KineticTypeScene
                kinetic={scene.kinetic}
                badge={scene.badge}
                title={scene.title}
                subtitle={scene.subtitle}
                textEffect={scene.textEffect}
                durationFrames={scene.durationFrames}
                theme={timeline.theme}
              />
            );
          } else if (scene.type === 'bullet-panel' && scene.bullets) {
            content = (
              <BulletPanelScene
                bullets={scene.bullets}
                src={scene.src}
                badge={scene.badge}
                title={scene.title}
                subtitle={scene.subtitle}
                textEffect={scene.textEffect}
                durationFrames={scene.durationFrames}
                theme={timeline.theme}
              />
            );
          } else if (scene.type === 'split-screen' && scene.panels) {
            content = (
              <SplitScreenScene
                panels={scene.panels}
                badge={scene.badge}
                title={scene.title}
                subtitle={scene.subtitle}
                textEffect={scene.textEffect}
                durationFrames={scene.durationFrames}
                theme={timeline.theme}
              />
            );
          } else if (scene.type === 'metric-card') {
            content = (
              <MetricCardScene
                metric={scene.metric}
                quote={scene.quote}
                badge={scene.badge}
                title={scene.title}
                subtitle={scene.subtitle}
                textEffect={scene.textEffect}
                durationFrames={scene.durationFrames}
                theme={timeline.theme}
              />
            );
          } else if ((scene.type === 'video-bg' || scene.type === 'hyperframe') && scene.src) {
            content = (
              <VideoBgScene
                src={scene.src}
                badge={scene.badge}
                title={scene.title}
                subtitle={scene.subtitle}
                textEffect={scene.textEffect}
                durationFrames={scene.durationFrames}
                startFrom={scene.startFrom}
                endAt={scene.endAt}
                muted={scene.muted}
                volume={scene.volume}
                zoom={scene.zoom}
                theme={timeline.theme}
              />
            );
          } else {
            content = (
              <OutroScene
                badge={scene.badge}
                title={scene.title}
                subtitle={scene.subtitle}
                textEffect={scene.textEffect}
                theme={timeline.theme}
              />
            );
          }

          return (
            <React.Fragment key={scene.id}>
              <TransitionSeries.Sequence durationInFrames={scene.durationFrames}>
                {content}
                {scene.overlay && (
                  <SceneOverlay
                    overlay={scene.overlay}
                    durationFrames={scene.durationFrames}
                    theme={timeline.theme}
                  />
                )}
              </TransitionSeries.Sequence>
              {scene.transitionAfter && (
                <TransitionSeries.Transition
                  presentation={getTransitionPresentation(scene.transitionAfter.type, timeline.theme)}
                  timing={linearTiming({durationInFrames: scene.transitionAfter.durationFrames})}
                />
              )}
            </React.Fragment>
          );
        })}
      </TransitionSeries>
      {timeline.faceBubble?.src ? (
        <FaceBubbleOverlay faceBubble={timeline.faceBubble} scenes={timeline.scenes} />
      ) : null}
      {timeline.brandLogo?.src ? (
        <BrandLogoOverlay brandLogo={timeline.brandLogo} scenes={timeline.scenes} />
      ) : null}
      {timeline.captions?.words?.length ? (
        <CaptionsOverlay captions={timeline.captions} theme={timeline.theme} />
      ) : null}
    </>
  );
};
