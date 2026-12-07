import React from 'react';
import {AbsoluteFill, OffthreadVideo, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {getLayoutMetrics} from './presets';
import type {FaceBubblePosition, FaceBubbleShape, FaceBubbleSpec, SceneSpec} from './types';

interface SceneBubbleState {
  startFrame: number;
  position: FaceBubblePosition;
  size: number;
  shape: FaceBubbleShape;
}

/**
 * Renders a composition-level picture-in-picture face-cam bubble whose corner,
 * size, shape, and visibility smoothly spring-animate across scene changes
 * while keeping `<OffthreadVideo>` mounted for continuous lip-sync.
 */
export const FaceBubbleOverlay: React.FC<{
  faceBubble: FaceBubbleSpec;
  scenes: SceneSpec[];
}> = ({faceBubble, scenes}) => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();

  if (scenes.length === 0) {
    return null;
  }

  const metrics = getLayoutMetrics(width, height);
  const defaultSize = metrics.isLandscape ? 240 : Math.round(width * 0.24);
  const marginX = metrics.padX;
  const marginTop = metrics.isLandscape ? 48 : 88;
  const marginBottom = metrics.headingBottom;

  const getCoords = (pos: Exclude<FaceBubblePosition, 'hidden'>, size: number) => {
    switch (pos) {
      case 'top-left':
        return {x: marginX, y: marginTop};
      case 'top-right':
        return {x: width - marginX - size, y: marginTop};
      case 'bottom-left':
        return {x: marginX, y: height - marginBottom - size};
      case 'bottom-right':
        return {x: width - marginX - size, y: height - marginBottom - size};
    }
  };

  const states: SceneBubbleState[] = [];
  let cursor = 0;
  for (const scene of scenes) {
    states.push({
      startFrame: cursor,
      position: scene.faceBubble?.position ?? faceBubble.position ?? 'top-right',
      size: scene.faceBubble?.size ?? faceBubble.size ?? defaultSize,
      shape: scene.faceBubble?.shape ?? faceBubble.shape ?? 'circle',
    });
    cursor += scene.durationFrames - (scene.transitionAfter?.durationFrames ?? 0);
  }

  let idx = 0;
  for (let i = 0; i < states.length; i++) {
    if (states[i].startFrame <= frame) {
      idx = i;
    } else {
      break;
    }
  }

  const active = states[idx];
  const prev = idx > 0 ? states[idx - 1] : null;
  const progress = spring({
    frame: Math.max(0, frame - active.startFrame),
    fps,
    config: {damping: 16, stiffness: 160, mass: 0.8},
  });

  let x: number;
  let y: number;
  let size: number;
  let opacity: number;
  let scale: number;
  let borderRadius: number | string;

  if (prev && prev.position !== 'hidden' && active.position !== 'hidden') {
    const prevCoords = getCoords(prev.position, prev.size);
    const activeCoords = getCoords(active.position, active.size);
    x = interpolate(progress, [0, 1], [prevCoords.x, activeCoords.x]);
    y = interpolate(progress, [0, 1], [prevCoords.y, activeCoords.y]);
    size = interpolate(progress, [0, 1], [prev.size, active.size]);
    opacity = 1;
    scale = 1;
    if (prev.shape === active.shape) {
      borderRadius = active.shape === 'circle' ? '50%' : 24;
    } else {
      const fromRadius = prev.shape === 'circle' ? prev.size / 2 : 24;
      const toRadius = active.shape === 'circle' ? active.size / 2 : 24;
      borderRadius = interpolate(progress, [0, 1], [fromRadius, toRadius]);
    }
  } else if (active.position !== 'hidden') {
    const activeCoords = getCoords(active.position, active.size);
    x = activeCoords.x;
    y = activeCoords.y;
    size = active.size;
    borderRadius = active.shape === 'circle' ? '50%' : 24;
    opacity = Math.max(0, Math.min(1, interpolate(progress, [0, 1], [0, 1])));
    scale = interpolate(progress, [0, 1], [0.75, 1]);
  } else if (prev && prev.position !== 'hidden') {
    const prevCoords = getCoords(prev.position, prev.size);
    x = prevCoords.x;
    y = prevCoords.y;
    size = prev.size;
    borderRadius = prev.shape === 'circle' ? '50%' : 24;
    opacity = Math.max(0, Math.min(1, interpolate(progress, [0, 1], [1, 0])));
    scale = interpolate(progress, [0, 1], [1, 0.75]);
  } else {
    const fallbackCoords = getCoords('top-right', active.size);
    x = fallbackCoords.x;
    y = fallbackCoords.y;
    size = active.size;
    borderRadius = active.shape === 'circle' ? '50%' : 24;
    opacity = 0;
    scale = 0.75;
  }

  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          width: size,
          height: size,
          opacity,
          transform: `scale(${scale})`,
          borderRadius,
          border: `4px solid ${faceBubble.borderColor ?? 'rgba(255,255,255,0.88)'}`,
          boxShadow: '0 16px 40px rgba(0,0,0,0.55)',
          overflow: 'hidden',
        }}
      >
        <OffthreadVideo
          src={staticFile(faceBubble.src)}
          startFrom={faceBubble.startFrom}
          endAt={faceBubble.endAt}
          muted={faceBubble.muted ?? true}
          volume={faceBubble.volume}
          style={{width: '100%', height: '100%', objectFit: 'cover'}}
        />
      </div>
    </AbsoluteFill>
  );
};
