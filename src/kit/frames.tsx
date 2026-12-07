import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {AnimatedHeading, FONT_STACK} from './text';
import type {TextEffect} from './types';

export const ScreenScene: React.FC<{
  src: string;
  badge: string;
  title: string;
  subtitle: string;
  textEffect?: TextEffect;
  durationFrames: number;
  startFrom?: number;
  endAt?: number;
  muted?: boolean;
  volume?: number;
  zoom?: {from: number; to: number; originX: number; originY: number};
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
}) => {
  const frame = useCurrentFrame();
  const from = zoom?.from ?? 1.6;
  const to = zoom?.to ?? 2.2;
  const originX = zoom?.originX ?? 50;
  const originY = zoom?.originY ?? 45;

  const scale = interpolate(frame, [0, durationFrames], [from, to], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{backgroundColor: '#09090b', overflow: 'hidden'}}>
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
      </AbsoluteFill>

      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(9,9,11,0.78) 0%, rgba(9,9,11,0.08) 28%, rgba(9,9,11,0.12) 68%, rgba(9,9,11,0.88) 100%)',
          pointerEvents: 'none',
        }}
      />

      <div style={{position: 'absolute', left: 56, right: 56, bottom: 130}}>
        <AnimatedHeading effect={textEffect} badge={badge} title={title} subtitle={subtitle} />
      </div>
    </AbsoluteFill>
  );
};

export const ReadmeScene: React.FC<{
  src: string;
  url?: string;
  badge: string;
  title: string;
  subtitle: string;
  textEffect?: TextEffect;
  tilt25d?: boolean;
  durationFrames: number;
  scroll?: {fromY: number; toY: number};
}> = ({src, url, badge, title, subtitle, textEffect, tilt25d = false, durationFrames, scroll}) => {
  const frame = useCurrentFrame();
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
        background: 'radial-gradient(circle at 20% 15%, #1e1b4b 0%, #09090b 65%)',
        padding: '110px 44px 290px',
        perspective: 1400,
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: 28,
          overflow: 'hidden',
          border: '2px solid rgba(255,255,255,0.16)',
          boxShadow: '0 28px 70px rgba(0,0,0,0.65)',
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
          <span style={{marginLeft: 14, fontFamily: FONT_STACK, fontSize: 20, color: '#a1a1aa', fontWeight: 500}}>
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

      <div style={{position: 'absolute', left: 56, right: 56, bottom: 90}}>
        <AnimatedHeading effect={textEffect} badge={badge} title={title} subtitle={subtitle} delayFrames={6} />
      </div>
    </AbsoluteFill>
  );
};

export const YoutubeScene: React.FC<{
  src: string;
  badge: string;
  title: string;
  subtitle: string;
  textEffect?: TextEffect;
  durationFrames: number;
  startFrom?: number;
  endAt?: number;
  muted?: boolean;
  volume?: number;
}> = ({src, badge, title, subtitle, textEffect, durationFrames, startFrom, endAt, muted = true, volume}) => {
  const frame = useCurrentFrame();
  const cardScale = interpolate(frame, [0, durationFrames], [0.98, 1.04], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{backgroundColor: '#09090b', overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: 'scale(1.25)', filter: 'blur(34px) brightness(0.38)'}}>
        <OffthreadVideo
          src={staticFile(src)}
          startFrom={startFrom}
          endAt={endAt}
          muted
          style={{width: '100%', height: '100%', objectFit: 'cover'}}
        />
      </AbsoluteFill>

      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', padding: '0 36px'}}>
        <div
          style={{
            width: '100%',
            aspectRatio: '16 / 9',
            borderRadius: 24,
            overflow: 'hidden',
            border: '2px solid rgba(255,255,255,0.22)',
            boxShadow: '0 24px 64px rgba(0,0,0,0.72)',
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

      <div style={{position: 'absolute', left: 56, right: 56, bottom: 130}}>
        <AnimatedHeading effect={textEffect} badge={badge} title={title} subtitle={subtitle} delayFrames={4} />
      </div>
    </AbsoluteFill>
  );
};

export const OutroScene: React.FC<{
  badge: string;
  title: string;
  subtitle: string;
  textEffect?: TextEffect;
}> = ({badge, title, subtitle, textEffect}) => (
  <AbsoluteFill
    style={{
      background: 'radial-gradient(circle at 50% 35%, #312e81 0%, #09090b 70%)',
      justifyContent: 'center',
      padding: '0 64px',
    }}
  >
    <AnimatedHeading effect={textEffect} badge={badge} title={title} subtitle={subtitle} delayFrames={2} />
  </AbsoluteFill>
);
