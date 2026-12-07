import React from 'react';
import {Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {getLayoutMetrics} from './presets';
import type {TextEffect, ThemeSpec} from './types';

export const FONT_STACK =
  '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "Segoe UI", sans-serif';

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+';

const scrambleString = (text: string, progress: number, frame: number): string => {
  const lockedCount = Math.floor(progress * text.length);
  return text
    .split('')
    .map((ch, idx) => {
      if (ch === ' ') return ' ';
      if (idx < lockedCount) return ch;
      const glyphIdx = (idx * 7 + Math.floor(frame / 2) * 5) % GLYPHS.length;
      return GLYPHS[glyphIdx];
    })
    .join('');
};

const BadgePill: React.FC<{badge: string; accent?: string; style?: React.CSSProperties}> = ({
  badge,
  accent,
  style,
}) => (
  <div
    style={{
      background: accent ?? 'rgba(124, 58, 237, 0.92)',
      color: '#f8fafc',
      fontSize: 22,
      fontWeight: 700,
      letterSpacing: '0.08em',
      padding: '10px 18px',
      borderRadius: 999,
      border: '1px solid rgba(255,255,255,0.22)',
      boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
      display: 'inline-block',
      ...style,
    }}
  >
    {badge}
  </div>
);

const titleStyle: React.CSSProperties = {
  color: '#ffffff',
  fontSize: 64,
  fontWeight: 800,
  lineHeight: 1.06,
  letterSpacing: '-0.025em',
  textShadow: '0 6px 28px rgba(0,0,0,0.65)',
};

const subtitleStyle: React.CSSProperties = {
  color: '#cbd5e1',
  fontSize: 30,
  fontWeight: 500,
  lineHeight: 1.25,
  textShadow: '0 4px 18px rgba(0,0,0,0.65)',
};

export const AnimatedHeading: React.FC<{
  effect?: TextEffect;
  badge: string;
  title: string;
  subtitle: string;
  delayFrames?: number;
  theme?: ThemeSpec;
}> = ({effect = 'slide-up', badge, title, subtitle, delayFrames = 4, theme}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const metrics = getLayoutMetrics(width, height);
  const computedTitleStyle: React.CSSProperties = {
    ...titleStyle,
    fontSize: metrics.titleFontSize,
  };
  const computedSubtitleStyle: React.CSSProperties = {
    ...subtitleStyle,
    fontSize: metrics.subtitleFontSize,
  };
  const badgeStyle: React.CSSProperties = {
    fontSize: metrics.badgeFontSize,
    padding: `${Math.round(metrics.badgeFontSize * 0.45)}px ${Math.round(metrics.badgeFontSize * 0.82)}px`,
  };
  const localFrame = Math.max(0, frame - delayFrames);

  if (effect === 'curtain-reveal') {
    const t = interpolate(localFrame, [0, 22], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.inOut(Easing.cubic),
    });
    const textOpacity = t >= 0.45 ? 1 : 0;
    const curtainX = interpolate(t, [0, 0.45, 1], [-102, 0, 102]);

    const CurtainBlock: React.FC<{children: React.ReactNode}> = ({children}) => (
      <div style={{position: 'relative', overflow: 'hidden', display: 'inline-block'}}>
        <div style={{opacity: textOpacity}}>{children}</div>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `linear-gradient(90deg, ${theme?.accent ?? '#7c3aed'}, ${theme?.accentSecondary ?? '#06b6d4'})`,
            transform: `translateX(${curtainX}%)`,
            borderRadius: 6,
          }}
        />
      </div>
    );

    return (
      <div style={{fontFamily: FONT_STACK, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'flex-start'}}>
        <CurtainBlock>
          <BadgePill badge={badge} accent={theme?.accent} style={badgeStyle} />
        </CurtainBlock>
        <CurtainBlock>
          <div style={computedTitleStyle}>{title}</div>
        </CurtainBlock>
        <CurtainBlock>
          <div style={computedSubtitleStyle}>{subtitle}</div>
        </CurtainBlock>
      </div>
    );
  }

  if (effect === 'scramble-text') {
    const progress = interpolate(localFrame, [0, 24], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const opacity = interpolate(localFrame, [0, 6], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

    return (
      <div style={{fontFamily: FONT_STACK, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'flex-start', opacity}}>
        <BadgePill badge={badge} accent={theme?.accent} style={badgeStyle} />
        <div style={{...computedTitleStyle, fontVariantNumeric: 'tabular-nums'}}>
          {scrambleString(title, progress, localFrame)}
        </div>
        <div style={computedSubtitleStyle}>{subtitle}</div>
      </div>
    );
  }

  if (effect === 'glitch-text') {
    const active = localFrame < 16;
    const intensity = active ? interpolate(localFrame, [0, 16], [1, 0]) : 0;
    // Deterministic slice jitter on early frames
    const jitterX = active ? ((localFrame % 3) - 1) * 7 * intensity : 0;
    const split = 6 * intensity;
    const opacity = interpolate(localFrame, [0, 4], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

    return (
      <div style={{fontFamily: FONT_STACK, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'flex-start', opacity}}>
        <BadgePill badge={badge} accent={theme?.accent} style={badgeStyle} />
        <div style={{position: 'relative', transform: `translateX(${jitterX}px)`}}>
          {active && (
            <>
              <div style={{...computedTitleStyle, position: 'absolute', left: -split, top: 0, color: '#22d3ee', opacity: 0.8 * intensity}}>
                {title}
              </div>
              <div style={{...computedTitleStyle, position: 'absolute', left: split, top: 0, color: '#f43f5e', opacity: 0.8 * intensity}}>
                {title}
              </div>
            </>
          )}
          <div style={{...computedTitleStyle, position: 'relative'}}>{title}</div>
        </div>
        <div style={computedSubtitleStyle}>{subtitle}</div>
      </div>
    );
  }

  // Default: `slide-up` (02-entrance-and-exit/slide-up-reveal)
  const reveal = spring({
    frame: localFrame,
    fps,
    config: {damping: 18, stiffness: 140, mass: 0.8},
  });
  const translateY = interpolate(reveal, [0, 1], [56, 0]);
  const opacity = interpolate(reveal, [0, 0.35, 1], [0, 1, 1]);

  return (
    <div style={{fontFamily: FONT_STACK, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'flex-start'}}>
      <div style={{overflow: 'hidden'}}>
        <BadgePill badge={badge} accent={theme?.accent} style={{...badgeStyle, transform: `translateY(${translateY * 0.6}px)`, opacity}} />
      </div>
      <div style={{overflow: 'hidden'}}>
        <div style={{...computedTitleStyle, transform: `translateY(${translateY}px)`, opacity}}>{title}</div>
      </div>
      <div style={{overflow: 'hidden'}}>
        <div style={{...computedSubtitleStyle, transform: `translateY(${translateY * 1.1}px)`, opacity: opacity * 0.92}}>
          {subtitle}
        </div>
      </div>
    </div>
  );
};
