import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {getLayoutMetrics} from './presets';
import {AnimatedHeading, resolveTheme} from './text';
import type {CalloutSpec, KenBurnsSpec, TextEffect, ThemeSpec} from './types';

export const ScreenScene: React.FC<{
  src: string;
  badge?: string;
  title?: string;
  subtitle?: string;
  textEffect?: TextEffect;
  durationFrames: number;
  startFrom?: number;
  endAt?: number;
  muted?: boolean;
  volume?: number;
  zoom?: {from: number; to: number; originX: number; originY: number};
  callout?: CalloutSpec;
  theme?: ThemeSpec;
}> = ({
  src,
  badge,
  title,
  subtitle,
  textEffect,
  durationFrames,
  startFrom,
  endAt,
  muted = true,
  volume,
  zoom,
  callout,
  theme,
}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const metrics = getLayoutMetrics(width, height);
  const resolved = resolveTheme(theme);
  const from = zoom?.from ?? (metrics.isLandscape ? 1.0 : 1.6);
  const to = zoom?.to ?? (metrics.isLandscape ? 1.08 : 2.2);
  const originX = zoom?.originX ?? 50;
  const originY = zoom?.originY ?? 45;

  const scale = interpolate(frame, [0, durationFrames], [from, to], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  let calloutNode: React.ReactNode = null;
  if (callout) {
    const start = callout.startFrame ?? 12;
    const end = callout.endFrame ?? durationFrames - 8;
    const color = callout.color ?? '#22d3ee';
    const fadeOutStart = Math.max(start, end - 8);
    const pop = spring({
      frame: Math.max(0, frame - start),
      fps,
      config: {damping: 14, stiffness: 180, mass: 0.7},
    });
    const fadeOut =
      end > fadeOutStart
        ? interpolate(frame, [fadeOutStart, end], [1, 0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          })
        : frame < end
          ? 1
          : 0;
    const activeOpacity = frame >= start ? Math.min(pop, fadeOut) : 0;
    const pulse = 0.5 + 0.5 * Math.sin(((frame - start) / fps) * Math.PI * 2.5);
    const boxScale = interpolate(pop, [0, 1], [0.9, 1]);

    if (activeOpacity > 0) {
      calloutNode = (
        <div
          style={{
            position: 'absolute',
            left: `${callout.x}%`,
            top: `${callout.y}%`,
            width: `${callout.width}%`,
            height: `${callout.height}%`,
            borderRadius: resolved.pillRadius,
            border: `3px solid ${color}`,
            boxShadow: `0 0 ${16 + pulse * 14}px ${color}, inset 0 0 12px rgba(255,255,255,0.14)`,
            opacity: activeOpacity,
            transform: `scale(${boxScale})`,
            pointerEvents: 'none',
          }}
        >
          {callout.label && (
            <div
              style={{
                position: 'absolute',
                left: 0,
                bottom: 'calc(100% + 10px)',
                backgroundColor: color,
                color: '#09090b',
                fontFamily: resolved.fontFamily,
                fontSize: Math.max(14, metrics.badgeFontSize - 2),
                fontWeight: 700,
                padding: '4px 12px',
                borderRadius: resolved.badgeRadius,
                whiteSpace: 'nowrap',
                boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
              }}
            >
              {callout.label}
            </div>
          )}
        </div>
      );
    }
  }

  const scrimGradient =
    resolved.scrim === 'none'
      ? undefined
      : resolved.scrim === 'light'
        ? 'linear-gradient(180deg, rgba(248,250,252,0.78) 0%, rgba(248,250,252,0.08) 28%, rgba(248,250,252,0.12) 68%, rgba(248,250,252,0.88) 100%)'
        : 'linear-gradient(180deg, rgba(9,9,11,0.78) 0%, rgba(9,9,11,0.08) 28%, rgba(9,9,11,0.12) 68%, rgba(9,9,11,0.88) 100%)';

  return (
    <AbsoluteFill style={{backgroundColor: resolved.background, overflow: 'hidden'}}>
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          transform: `scale(${scale})`,
          transformOrigin: `${originX}% ${originY}%`,
        }}
      >
        <OffthreadVideo
          src={staticFile(src)}
          startFrom={startFrom}
          endAt={endAt}
          muted={muted}
          volume={volume}
          style={{width: '100%', height: '100%', objectFit: 'contain'}}
        />
        {calloutNode}
      </AbsoluteFill>

      {scrimGradient && (
        <AbsoluteFill
          style={{
            background: scrimGradient,
            pointerEvents: 'none',
          }}
        />
      )}

      <div style={{position: 'absolute', left: metrics.padX, right: metrics.padX, bottom: metrics.headingBottom}}>
        <AnimatedHeading effect={textEffect} badge={badge} title={title} subtitle={subtitle} theme={theme} />
      </div>
    </AbsoluteFill>
  );
};

export const ReadmeScene: React.FC<{
  src: string;
  url?: string;
  badge?: string;
  title?: string;
  subtitle?: string;
  textEffect?: TextEffect;
  tilt25d?: boolean;
  durationFrames: number;
  scroll?: {fromY: number; toY: number};
  theme?: ThemeSpec;
}> = ({src, url, badge, title, subtitle, textEffect, tilt25d = false, durationFrames, scroll, theme}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const metrics = getLayoutMetrics(width, height);
  const resolved = resolveTheme(theme);
  const fromY = scroll?.fromY ?? -40;
  const toY = scroll?.toY ?? -1300;

  const translateY = interpolate(frame, [10, durationFrames - 8], [fromY, toY], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Subtle 2.5D perspective tilt (06-3d-advanced/parallax-3d-tilt)
  const rotateY = tilt25d ? interpolate(frame, [0, durationFrames], [-4, 4]) : 0;
  const rotateX = tilt25d ? interpolate(frame, [0, durationFrames], [2.5, -1.5]) : 0;

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 20% 15%, ${resolved.surfaceGlow} 0%, ${resolved.background} 65%)`,
        padding: `${metrics.readmePadTop}px ${metrics.isLandscape ? metrics.padX : 44}px ${metrics.readmePadBottom}px`,
        perspective: 1400,
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: resolved.cardRadius,
          overflow: 'hidden',
          border: resolved.cardBorder,
          boxShadow: resolved.cardShadow,
          backgroundColor: '#ffffff',
          display: 'flex',
          flexDirection: 'column',
          transform: tilt25d ? `rotateY(${rotateY}deg) rotateX(${rotateX}deg)` : undefined,
        }}
      >
        <div
          style={{
            height: 54,
            backgroundColor: '#18181b',
            display: 'flex',
            alignItems: 'center',
            padding: '0 20px',
            gap: 10,
            flexShrink: 0,
            borderBottom: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <span style={{width: 12, height: 12, borderRadius: 6, backgroundColor: '#ef4444'}} />
          <span style={{width: 12, height: 12, borderRadius: 6, backgroundColor: '#f59e0b'}} />
          <span style={{width: 12, height: 12, borderRadius: 6, backgroundColor: '#10b981'}} />
          <span style={{marginLeft: 14, fontFamily: resolved.fontFamily, fontSize: 20, color: '#a1a1aa', fontWeight: 500}}>
            {url ?? 'preview'}
          </span>
        </div>

        <div style={{position: 'relative', flex: 1, overflow: 'hidden'}}>
          <Img
            src={staticFile(src)}
            style={{
              width: '100%',
              height: 'auto',
              display: 'block',
              transform: `translateY(${translateY}px)`,
            }}
          />
        </div>
      </div>

      <div style={{position: 'absolute', left: metrics.padX, right: metrics.padX, bottom: Math.max(44, metrics.headingBottom - 40)}}>
        <AnimatedHeading effect={textEffect} badge={badge} title={title} subtitle={subtitle} delayFrames={6} theme={theme} />
      </div>
    </AbsoluteFill>
  );
};

export const YoutubeScene: React.FC<{
  src: string;
  badge?: string;
  title?: string;
  subtitle?: string;
  textEffect?: TextEffect;
  durationFrames: number;
  startFrom?: number;
  endAt?: number;
  muted?: boolean;
  volume?: number;
  theme?: ThemeSpec;
}> = ({src, badge, title, subtitle, textEffect, durationFrames, startFrom, endAt, muted = true, volume, theme}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const metrics = getLayoutMetrics(width, height);
  const resolved = resolveTheme(theme);
  const cardScale = interpolate(frame, [0, durationFrames], [0.98, 1.04], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const scrimGradient =
    resolved.scrim === 'none'
      ? undefined
      : resolved.scrim === 'light'
        ? 'linear-gradient(180deg, rgba(248,250,252,0) 45%, rgba(248,250,252,0.85) 100%)'
        : 'linear-gradient(180deg, rgba(9,9,11,0) 45%, rgba(9,9,11,0.82) 100%)';

  return (
    <AbsoluteFill style={{backgroundColor: resolved.background, overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: 'scale(1.25)', filter: 'blur(34px) brightness(0.38)'}}>
        <OffthreadVideo
          src={staticFile(src)}
          startFrom={startFrom}
          endAt={endAt}
          muted
          style={{width: '100%', height: '100%', objectFit: 'cover'}}
        />
      </AbsoluteFill>

      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          padding: metrics.isLandscape ? `24px ${metrics.padX}px 160px` : '0 36px',
        }}
      >
        <div
          style={{
            width: metrics.youtubeCardWidth,
            aspectRatio: '16 / 9',
            borderRadius: resolved.cardRadius,
            overflow: 'hidden',
            border: resolved.cardBorder,
            boxShadow: resolved.cardShadow,
            transform: `scale(${cardScale})`,
          }}
        >
          <OffthreadVideo
            src={staticFile(src)}
            startFrom={startFrom}
            endAt={endAt}
            muted={muted}
            volume={volume}
            style={{width: '100%', height: '100%', objectFit: 'cover'}}
          />
        </div>
      </AbsoluteFill>

      {scrimGradient && (
        <AbsoluteFill
          style={{
            background: scrimGradient,
            pointerEvents: 'none',
          }}
        />
      )}

      <div style={{position: 'absolute', left: metrics.padX, right: metrics.padX, bottom: metrics.headingBottom}}>
        <AnimatedHeading effect={textEffect} badge={badge} title={title} subtitle={subtitle} delayFrames={4} theme={theme} />
      </div>
    </AbsoluteFill>
  );
};

export const KenBurnsScene: React.FC<{
  src: string;
  badge?: string;
  title?: string;
  subtitle?: string;
  textEffect?: TextEffect;
  durationFrames: number;
  kenBurns?: KenBurnsSpec;
  theme?: ThemeSpec;
}> = ({src, badge, title, subtitle, textEffect, durationFrames, kenBurns, theme}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const metrics = getLayoutMetrics(width, height);
  const resolved = resolveTheme(theme);

  const scale = interpolate(
    frame,
    [0, durationFrames],
    [kenBurns?.fromScale ?? 1.04, kenBurns?.toScale ?? 1.14],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );
  const tx = interpolate(
    frame,
    [0, durationFrames],
    [kenBurns?.fromX ?? 0, kenBurns?.toX ?? -2],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );
  const ty = interpolate(
    frame,
    [0, durationFrames],
    [kenBurns?.fromY ?? 0, kenBurns?.toY ?? -1],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );
  const scrimGradient =
    resolved.scrim === 'none'
      ? undefined
      : resolved.scrim === 'light'
        ? 'linear-gradient(180deg, rgba(248,250,252,0.22) 0%, rgba(248,250,252,0.08) 40%, rgba(248,250,252,0.86) 100%)'
        : 'linear-gradient(180deg, rgba(9,9,11,0.22) 0%, rgba(9,9,11,0.08) 40%, rgba(9,9,11,0.86) 100%)';

  return (
    <AbsoluteFill style={{backgroundColor: resolved.background, overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `translate(${tx}%, ${ty}%) scale(${scale})`}}>
        <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </AbsoluteFill>

      {scrimGradient && (
        <AbsoluteFill
          style={{
            background: scrimGradient,
            pointerEvents: 'none',
          }}
        />
      )}

      <div style={{position: 'absolute', left: metrics.padX, right: metrics.padX, bottom: metrics.headingBottom}}>
        <AnimatedHeading effect={textEffect} badge={badge} title={title} subtitle={subtitle} delayFrames={4} theme={theme} />
      </div>
    </AbsoluteFill>
  );
};

export const OutroScene: React.FC<{
  badge?: string;
  title?: string;
  subtitle?: string;
  textEffect?: TextEffect;
  theme?: ThemeSpec;
}> = ({badge, title, subtitle, textEffect, theme}) => {
  const {width, height} = useVideoConfig();
  const metrics = getLayoutMetrics(width, height);
  const resolved = resolveTheme(theme);
  const glow = theme?.surfaceGlow ?? (resolved.mode === 'light' ? resolved.surfaceGlow : '#312e81');

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 50% 35%, ${glow} 0%, ${resolved.background} 70%)`,
        justifyContent: 'center',
        padding: `0 ${metrics.outroPadX}px`,
      }}
    >
      <AnimatedHeading effect={textEffect} badge={badge} title={title} subtitle={subtitle} delayFrames={2} theme={theme} />
    </AbsoluteFill>
  );
};
