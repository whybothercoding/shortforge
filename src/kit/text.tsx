import React from 'react';
import {Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {getLayoutMetrics} from './presets';
import type {TextEffect, ThemeSpec} from './types';

export const FONT_STACK =
  '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "Segoe UI", sans-serif';

export interface ResolvedTheme {
  mode: 'dark' | 'light';
  background: string;
  surface: string;
  surfaceGlow: string;
  ink: string;
  mutedInk: string;
  accent: string;
  accentSecondary: string;
  scrim: 'dark' | 'light' | 'none';
  fontFamily: string;
  displayFontFamily: string;
  cardRadius: number;
  badgeRadius: number;
  pillRadius: number;
  cardBorder: string;
  cardShadow: string;
}

const resolveRadii = (
  radius: ThemeSpec['radius'],
): {cardRadius: number; badgeRadius: number; pillRadius: number} => {
  if (typeof radius === 'number') {
    const n = Math.max(0, radius);
    return {
      cardRadius: n,
      badgeRadius: Math.round(n * 0.5),
      pillRadius: Math.round(n * 0.6),
    };
  }
  switch (radius) {
    case 'sharp':
      return {cardRadius: 0, badgeRadius: 2, pillRadius: 4};
    case 'subtle':
      return {cardRadius: 10, badgeRadius: 6, pillRadius: 8};
    case 'pill':
      return {cardRadius: 32, badgeRadius: 999, pillRadius: 999};
    case 'rounded':
    default:
      return {cardRadius: 24, badgeRadius: 999, pillRadius: 14};
  }
};

const resolveBorderAndShadow = (
  borderStyle: ThemeSpec['borderStyle'],
  borderColor: string | undefined,
  isLight: boolean,
): {cardBorder: string; cardShadow: string} => {
  switch (borderStyle) {
    case 'crisp':
      return {
        cardBorder: `2px solid ${borderColor ?? (isLight ? 'rgba(15, 23, 42, 0.85)' : 'rgba(255, 255, 255, 0.85)')}`,
        cardShadow: isLight ? '4px 4px 0 rgba(15, 23, 42, 0.18)' : '4px 4px 0 rgba(0, 0, 0, 0.45)',
      };
    case 'none':
      return {
        cardBorder: 'none',
        cardShadow: 'none',
      };
    case 'subtle':
    default:
      return {
        cardBorder: `1.5px solid ${borderColor ?? (isLight ? 'rgba(15, 23, 42, 0.12)' : 'rgba(255, 255, 255, 0.16)')}`,
        cardShadow: isLight ? '0 24px 60px rgba(15, 23, 42, 0.12)' : '0 24px 60px rgba(0, 0, 0, 0.55)',
      };
  }
};

export const resolveTheme = (theme?: ThemeSpec): ResolvedTheme => {
  const mode = theme?.mode ?? 'dark';
  const isLight = mode === 'light';
  const fontFamily = theme?.fontFamily ?? FONT_STACK;
  const displayFontFamily = theme?.displayFontFamily ?? fontFamily;
  const {cardRadius, badgeRadius, pillRadius} = resolveRadii(theme?.radius);
  const {cardBorder, cardShadow} = resolveBorderAndShadow(theme?.borderStyle, theme?.borderColor, isLight);
  return {
    mode,
    background: theme?.background ?? (isLight ? '#f8fafc' : '#09090b'),
    surface: theme?.surface ?? (isLight ? '#ffffff' : '#18181b'),
    surfaceGlow: theme?.surfaceGlow ?? (isLight ? '#e0e7ff' : '#1e1b4b'),
    ink: theme?.ink ?? (isLight ? '#0f172a' : '#ffffff'),
    mutedInk: theme?.mutedInk ?? (isLight ? '#475569' : '#cbd5e1'),
    accent: theme?.accent ?? (isLight ? '#2563eb' : '#7c3aed'),
    accentSecondary: theme?.accentSecondary ?? (isLight ? '#0ea5e9' : '#06b6d4'),
    scrim: theme?.scrim ?? (isLight ? 'light' : 'dark'),
    fontFamily,
    displayFontFamily,
    cardRadius,
    badgeRadius,
    pillRadius,
    cardBorder,
    cardShadow,
  };
};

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
      boxShadow: '0 8px 24px rgba(0,0,0,0.22)',
      display: 'inline-block',
      ...style,
    }}
  >
    {badge}
  </div>
);

export const AnimatedHeading: React.FC<{
  effect?: TextEffect;
  badge?: string;
  title?: string;
  subtitle?: string;
  delayFrames?: number;
  theme?: ThemeSpec;
}> = ({effect = 'slide-up', badge, title, subtitle, delayFrames = 4, theme}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();

  const hasBadge = Boolean(badge && badge.trim().length > 0);
  const hasTitle = Boolean(title && title.trim().length > 0);
  const hasSubtitle = Boolean(subtitle && subtitle.trim().length > 0);
  if (!hasBadge && !hasTitle && !hasSubtitle) {
    return null;
  }

  const resolved = resolveTheme(theme);
  const metrics = getLayoutMetrics(width, height);
  const shadow = resolved.mode === 'light' ? 'none' : '0 6px 28px rgba(0,0,0,0.65)';
  const subShadow = resolved.mode === 'light' ? 'none' : '0 4px 18px rgba(0,0,0,0.65)';

  const computedTitleStyle: React.CSSProperties = {
    fontFamily: resolved.displayFontFamily,
    color: resolved.ink,
    fontSize: metrics.titleFontSize,
    fontWeight: 800,
    lineHeight: 1.06,
    letterSpacing: '-0.025em',
    textShadow: shadow,
  };
  const computedSubtitleStyle: React.CSSProperties = {
    color: resolved.mutedInk,
    fontSize: metrics.subtitleFontSize,
    fontWeight: 500,
    lineHeight: 1.25,
    textShadow: subShadow,
  };
  const badgeStyle: React.CSSProperties = {
    fontSize: metrics.badgeFontSize,
    padding: `${Math.round(metrics.badgeFontSize * 0.45)}px ${Math.round(metrics.badgeFontSize * 0.82)}px`,
    borderRadius: resolved.badgeRadius,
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
            background: `linear-gradient(90deg, ${resolved.accent}, ${resolved.accentSecondary})`,
            transform: `translateX(${curtainX}%)`,
            borderRadius: Math.min(6, resolved.badgeRadius),
          }}
        />
      </div>
    );

    return (
      <div style={{fontFamily: resolved.fontFamily, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'flex-start'}}>
        {hasBadge && (
          <CurtainBlock>
            <BadgePill badge={badge!} accent={resolved.accent} style={badgeStyle} />
          </CurtainBlock>
        )}
        {hasTitle && (
          <CurtainBlock>
            <div style={computedTitleStyle}>{title}</div>
          </CurtainBlock>
        )}
        {hasSubtitle && (
          <CurtainBlock>
            <div style={computedSubtitleStyle}>{subtitle}</div>
          </CurtainBlock>
        )}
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
      <div style={{fontFamily: resolved.fontFamily, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'flex-start', opacity}}>
        {hasBadge && <BadgePill badge={badge!} accent={resolved.accent} style={badgeStyle} />}
        {hasTitle && (
          <div style={{...computedTitleStyle, fontVariantNumeric: 'tabular-nums'}}>
            {scrambleString(title!, progress, localFrame)}
          </div>
        )}
        {hasSubtitle && <div style={computedSubtitleStyle}>{subtitle}</div>}
      </div>
    );
  }

  if (effect === 'glitch-text') {
    const active = localFrame < 16;
    const intensity = active ? interpolate(localFrame, [0, 16], [1, 0]) : 0;
    const jitterX = active ? ((localFrame % 3) - 1) * 7 * intensity : 0;
    const split = 6 * intensity;
    const opacity = interpolate(localFrame, [0, 4], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

    return (
      <div style={{fontFamily: resolved.fontFamily, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'flex-start', opacity}}>
        {hasBadge && <BadgePill badge={badge!} accent={resolved.accent} style={badgeStyle} />}
        {hasTitle && (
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
        )}
        {hasSubtitle && <div style={computedSubtitleStyle}>{subtitle}</div>}
      </div>
    );
  }

  if (effect === 'word-pop') {
    const badgeReveal = spring({
      frame: localFrame,
      fps,
      config: {damping: 16, stiffness: 180, mass: 0.7},
    });
    const words = (title ?? '').split(/\s+/).filter(Boolean);
    const subStart = Math.max(4, words.length * 4 + 2);
    const subOpacity = interpolate(localFrame, [subStart, subStart + 8], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

    return (
      <div style={{fontFamily: resolved.fontFamily, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'flex-start'}}>
        {hasBadge && (
          <div style={{opacity: badgeReveal, transform: `scale(${interpolate(badgeReveal, [0, 1], [0.85, 1])})`}}>
            <BadgePill badge={badge!} accent={resolved.accent} style={badgeStyle} />
          </div>
        )}
        {hasTitle && (
          <div style={{...computedTitleStyle, display: 'flex', flexWrap: 'wrap', gap: '4px 14px'}}>
            {words.map((word, idx) => {
              const wordSpring = spring({
                frame: Math.max(0, localFrame - idx * 4),
                fps,
                config: {damping: 14, stiffness: 220, mass: 0.65},
              });
              const scale = interpolate(wordSpring, [0, 1], [0.78, 1]);
              const blur = interpolate(wordSpring, [0, 1], [8, 0]);
              const op = Math.max(0, Math.min(1, wordSpring));
              return (
                <span
                  key={`${word}-${idx}`}
                  style={{
                    display: 'inline-block',
                    opacity: op,
                    transform: `scale(${scale})`,
                    filter: `blur(${blur.toFixed(2)}px)`,
                  }}
                >
                  {word}
                </span>
              );
            })}
          </div>
        )}
        {hasSubtitle && <div style={{...computedSubtitleStyle, opacity: subOpacity}}>{subtitle}</div>}
      </div>
    );
  }

  if (effect === 'typewriter') {
    const fullTitle = title ?? '';
    const revealFrames = Math.max(12, Math.min(36, fullTitle.length * 2));
    const charCount = Math.floor(
      interpolate(localFrame, [0, revealFrames], [0, fullTitle.length], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      }),
    );
    const cursorVisible = Math.floor(frame / 10) % 2 === 0;
    const subOpacity = interpolate(localFrame, [revealFrames, revealFrames + 8], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

    return (
      <div style={{fontFamily: resolved.fontFamily, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'flex-start'}}>
        {hasBadge && <BadgePill badge={badge!} accent={resolved.accent} style={badgeStyle} />}
        {hasTitle && (
          <div style={{...computedTitleStyle, display: 'flex', alignItems: 'center'}}>
            <span>{fullTitle.slice(0, charCount)}</span>
            <span
              style={{
                display: 'inline-block',
                width: 4,
                height: Math.round(metrics.titleFontSize * 0.88),
                marginLeft: 6,
                borderRadius: 2,
                backgroundColor: resolved.accent,
                opacity: cursorVisible ? 1 : 0,
              }}
            />
          </div>
        )}
        {hasSubtitle && <div style={{...computedSubtitleStyle, opacity: subOpacity}}>{subtitle}</div>}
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
    <div style={{fontFamily: resolved.fontFamily, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'flex-start'}}>
      {hasBadge && (
        <div style={{overflow: 'hidden'}}>
          <BadgePill badge={badge!} accent={resolved.accent} style={{...badgeStyle, transform: `translateY(${translateY * 0.6}px)`, opacity}} />
        </div>
      )}
      {hasTitle && (
        <div style={{overflow: 'hidden'}}>
          <div style={{...computedTitleStyle, transform: `translateY(${translateY}px)`, opacity}}>{title}</div>
        </div>
      )}
      {hasSubtitle && (
        <div style={{overflow: 'hidden'}}>
          <div style={{...computedSubtitleStyle, transform: `translateY(${translateY * 1.1}px)`, opacity: opacity * 0.92}}>
            {subtitle}
          </div>
        </div>
      )}
    </div>
  );
};
