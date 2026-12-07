import React from 'react';
import {AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {getLayoutMetrics} from './presets';
import {resolveTheme} from './text';
import type {BrandLogoSpec, OverlaySpec, SceneSpec, ThemeSpec} from './types';

export const SceneOverlay: React.FC<{
  overlay: OverlaySpec;
  durationFrames: number;
  theme?: ThemeSpec;
}> = ({overlay, durationFrames, theme}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const metrics = getLayoutMetrics(width, height);
  const resolved = resolveTheme(theme);

  const start = overlay.startFrame ?? 10;
  const end = overlay.endFrame ?? Math.max(start + 12, durationFrames - 8);
  const fadeOutStart = Math.max(start, end - 8);

  const pop = spring({
    frame: Math.max(0, frame - start),
    fps,
    config: {damping: 15, stiffness: 190, mass: 0.72},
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

  const opacity = frame >= start ? Math.min(Math.max(0, Math.min(1, pop)), fadeOut) : 0;
  if (opacity <= 0) {
    return null;
  }

  const pos = overlay.position ?? 'top';
  const translateY = interpolate(pop, [0, 1], [18, 0]);
  const scale = interpolate(pop, [0, 1], [0.94, 1]);

  const positionStyle: React.CSSProperties =
    pos === 'top'
      ? {top: metrics.isLandscape ? 48 : 88}
      : pos === 'bottom'
        ? {bottom: metrics.headingBottom + 24}
        : {top: '50%', transform: `translateY(calc(-50% + ${translateY}px)) scale(${scale})`};

  const baseTransform =
    pos === 'center' ? undefined : `translateY(${translateY}px) scale(${scale})`;

  let content: React.ReactNode = null;

  if (overlay.kind === 'definition-card') {
    content = (
      <div
        style={{
          backgroundColor: resolved.surface,
          border: resolved.cardBorder,
          borderLeft: `6px solid ${resolved.accent}`,
          borderRadius: resolved.cardRadius,
          padding: '22px 26px',
          boxShadow: resolved.cardShadow,
          maxWidth: metrics.isLandscape ? 580 : '100%',
        }}
      >
        <div
          style={{
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: resolved.accent,
            marginBottom: 6,
          }}
        >
          {overlay.term}
        </div>
        <div
          style={{
            fontSize: metrics.isLandscape ? 23 : 24,
            lineHeight: 1.38,
            fontWeight: 500,
            color: resolved.ink,
          }}
        >
          {overlay.definition}
        </div>
      </div>
    );
  } else if (overlay.kind === 'chat-card') {
    const avatarLabel = overlay.avatarText ?? overlay.author.slice(0, 2).toUpperCase();
    content = (
      <div
        style={{
          backgroundColor: resolved.surface,
          border: resolved.cardBorder,
          borderRadius: resolved.cardRadius,
          padding: '20px 24px',
          boxShadow: resolved.cardShadow,
          maxWidth: metrics.isLandscape ? 580 : '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              backgroundColor: resolved.accent,
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 18,
              fontWeight: 800,
            }}
          >
            {avatarLabel}
          </div>
          <div style={{display: 'flex', flexDirection: 'column'}}>
            <div style={{fontSize: 20, fontWeight: 800, color: resolved.ink}}>{overlay.author}</div>
            {overlay.handle && (
              <div style={{fontSize: 16, color: resolved.mutedInk}}>{overlay.handle}</div>
            )}
          </div>
        </div>
        <div style={{fontSize: 22, lineHeight: 1.4, color: resolved.ink}}>{overlay.message}</div>
      </div>
    );
  } else if (overlay.kind === 'notification-stack') {
    const items = overlay.items.slice(0, 3);
    content = (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          width: metrics.isLandscape ? 520 : '100%',
        }}
      >
        {items.map((item, idx) => {
          const itemStart = item.revealAtFrame ?? start + idx * 8;
          const itemSpring = spring({
            frame: Math.max(0, frame - itemStart),
            fps,
            config: {damping: 13, stiffness: 210, mass: 0.65},
          });
          const itemOp = frame >= itemStart ? Math.max(0, Math.min(1, itemSpring)) : 0;
          const itemY = interpolate(itemSpring, [0, 1], [-14, 0]);
          const itemScale = interpolate(itemSpring, [0, 1], [0.92, 1]);
          return (
            <div
              key={`${item.app}-${item.title}-${idx}`}
              style={{
                backgroundColor: resolved.surface,
                border: resolved.cardBorder,
                borderRadius: resolved.cardRadius,
                padding: '16px 20px',
                boxShadow: resolved.cardShadow,
                opacity: itemOp,
                transform: `translateY(${itemY}px) scale(${itemScale})`,
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                <span
                  style={{
                    fontSize: 14,
                    fontWeight: 800,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: resolved.accent,
                  }}
                >
                  {item.app}
                </span>
                {item.time && (
                  <span style={{fontSize: 14, color: resolved.mutedInk}}>{item.time}</span>
                )}
              </div>
              <div style={{fontSize: 20, fontWeight: 700, color: resolved.ink}}>{item.title}</div>
              {item.body && (
                <div style={{fontSize: 17, color: resolved.mutedInk}}>{item.body}</div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <AbsoluteFill style={{pointerEvents: 'none', fontFamily: resolved.fontFamily}}>
      <div
        style={{
          position: 'absolute',
          left: metrics.padX,
          right: metrics.padX,
          display: 'flex',
          justifyContent: metrics.isLandscape ? 'flex-end' : 'center',
          opacity,
          transform: baseTransform,
          ...positionStyle,
        }}
      >
        {content}
      </div>
    </AbsoluteFill>
  );
};

export const BrandLogoOverlay: React.FC<{
  brandLogo: BrandLogoSpec;
  scenes: SceneSpec[];
}> = ({brandLogo, scenes}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();

  if (scenes.length === 0) {
    return null;
  }

  const metrics = getLayoutMetrics(width, height);
  const position = brandLogo.position ?? 'top-left';
  const logoWidth = brandLogo.width ?? (metrics.isLandscape ? 140 : 120);
  const baseOpacity = brandLogo.opacity ?? 0.9;
  const marginX = metrics.padX;
  const marginTop = metrics.isLandscape ? 48 : 88;
  const marginBottom = metrics.headingBottom;

  let cursor = 0;
  let activeScene = scenes[0];
  let activeStart = 0;
  for (const scene of scenes) {
    if (cursor <= frame) {
      activeScene = scene;
      activeStart = cursor;
    } else {
      break;
    }
    cursor += scene.durationFrames - (scene.transitionAfter?.durationFrames ?? 0);
  }

  let fade = 1;
  if (brandLogo.hideOnOutro && activeScene.type === 'outro') {
    fade = interpolate(frame, [activeStart, activeStart + 10], [1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
  }

  const finalOpacity = baseOpacity * fade;
  if (finalOpacity <= 0) {
    return null;
  }

  const posStyle: React.CSSProperties =
    position === 'top-right'
      ? {top: marginTop, right: marginX}
      : position === 'bottom-left'
        ? {bottom: marginBottom, left: marginX}
        : position === 'bottom-right'
          ? {bottom: marginBottom, right: marginX}
          : {top: marginTop, left: marginX};

  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <Img
        src={staticFile(brandLogo.src)}
        style={{
          position: 'absolute',
          ...posStyle,
          width: logoWidth,
          height: 'auto',
          opacity: finalOpacity,
          pointerEvents: 'none',
        }}
      />
    </AbsoluteFill>
  );
};
