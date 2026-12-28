import React from 'react';
import {AbsoluteFill, Easing, Img, OffthreadVideo, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {getLayoutMetrics} from './presets';
import {AnimatedHeading, resolveTheme} from './text';
import type {
  BulletItem,
  KineticSpec,
  MetricSpec,
  QuoteSpec,
  SplitPanel,
  TextEffect,
  ThemeSpec,
} from './types';

export const KineticTypeScene: React.FC<{
  kinetic: KineticSpec;
  badge?: string;
  title?: string;
  subtitle?: string;
  textEffect?: TextEffect;
  durationFrames: number;
  theme?: ThemeSpec;
}> = ({kinetic, badge, title, subtitle, textEffect, durationFrames, theme}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const metrics = getLayoutMetrics(width, height);
  const resolved = resolveTheme(theme);
  const isCenter = kinetic.align === 'center';
  const lineFontSize = metrics.isLandscape ? 82 : Math.round(metrics.titleFontSize * 1.28);
  const ruleProgress = interpolate(frame, [4, Math.min(28, durationFrames - 4)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const gridOpacity = resolved.mode === 'light' ? 0.06 : 0.08;
  const gridColor = resolved.ink;

  const renderLine = (line: string) => {
    const hw = kinetic.highlightWord?.trim();
    if (!hw) return line;
    const lowerLine = line.toLowerCase();
    const lowerHw = hw.toLowerCase();
    const matchIdx = lowerLine.indexOf(lowerHw);
    if (matchIdx === -1) return line;
    const before = line.slice(0, matchIdx);
    const match = line.slice(matchIdx, matchIdx + hw.length);
    const after = line.slice(matchIdx + hw.length);
    return (
      <>
        {before}
        <span
          style={{
            display: 'inline-block',
            backgroundColor: resolved.accent,
            color: '#ffffff',
            padding: '4px 18px 10px',
            lineHeight: 1.12,
            borderRadius: resolved.pillRadius,
            margin: '0 4px',
          }}
        >
          {match}
        </span>
        {after}
      </>
    );
  };

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 25% 20%, ${resolved.surfaceGlow} 0%, ${resolved.background} 65%)`,
        overflow: 'hidden',
      }}
    >
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${gridColor} 1px, transparent 1px), linear-gradient(90deg, ${gridColor} 1px, transparent 1px)`,
          backgroundSize: '72px 72px',
          opacity: gridOpacity,
          transform: `translateY(${interpolate(frame, [0, durationFrames], [0, -24])}px)`,
          pointerEvents: 'none',
        }}
      />

      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: isCenter ? 'center' : 'flex-start',
          padding: `0 ${metrics.padX}px`,
          fontFamily: resolved.fontFamily,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: isCenter ? 'center' : 'flex-start',
            textAlign: isCenter ? 'center' : 'left',
            gap: 18,
            maxWidth: metrics.isLandscape ? '82%' : '100%',
          }}
        >
          {kinetic.kicker && (
            <div
              style={{
                fontSize: metrics.badgeFontSize,
                fontWeight: 700,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: resolved.accent,
                opacity: interpolate(frame, [0, 10], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
              }}
            >
              {kinetic.kicker}
            </div>
          )}

          <div
            style={{
              width: `${Math.round(ruleProgress * 120)}px`,
              height: 5,
              borderRadius: Math.min(999, resolved.badgeRadius),
              background: `linear-gradient(90deg, ${resolved.accent}, ${resolved.accentSecondary})`,
            }}
          />

          {kinetic.lines.map((line, idx) => {
            const enter = spring({
              frame: Math.max(0, frame - (4 + idx * 7)),
              fps,
              config: {damping: 16, stiffness: 170, mass: 0.75},
            });
            const y = interpolate(enter, [0, 1], [44, 0]);
            const op = Math.max(0, Math.min(1, enter));
            return (
              <div
                key={`${line}-${idx}`}
                style={{
                  fontFamily: resolved.displayFontFamily,
                  fontSize: lineFontSize,
                  fontWeight: 900,
                  lineHeight: 1.06,
                  letterSpacing: '-0.03em',
                  color: resolved.ink,
                  transform: `translateY(${y}px)`,
                  opacity: op,
                }}
              >
                {renderLine(line)}
              </div>
            );
          })}
        </div>
      </AbsoluteFill>

      <div style={{position: 'absolute', left: metrics.padX, right: metrics.padX, bottom: metrics.headingBottom}}>
        <AnimatedHeading effect={textEffect} badge={badge} title={title} subtitle={subtitle} theme={theme} />
      </div>
    </AbsoluteFill>
  );
};

export const BulletPanelScene: React.FC<{
  bullets: BulletItem[];
  src?: string;
  badge?: string;
  title?: string;
  subtitle?: string;
  textEffect?: TextEffect;
  durationFrames: number;
  theme?: ThemeSpec;
}> = ({bullets, src, badge, title, subtitle, textEffect, theme}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const metrics = getLayoutMetrics(width, height);
  const resolved = resolveTheme(theme);
  const cardEnter = spring({
    frame,
    fps,
    config: {damping: 18, stiffness: 150, mass: 0.8},
  });
  const items = bullets.slice(0, 5);

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 80% 15%, ${resolved.surfaceGlow} 0%, ${resolved.background} 65%)`,
        overflow: 'hidden',
        fontFamily: resolved.fontFamily,
      }}
    >
      {src && (
        <AbsoluteFill style={{opacity: 0.22}}>
          <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
        </AbsoluteFill>
      )}

      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          padding: `${metrics.isLandscape ? 64 : metrics.overlayTop}px ${metrics.padX}px ${metrics.headingBottom + 200}px`,
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: metrics.isLandscape ? 1280 : '100%',
            backgroundColor: resolved.surface,
            borderRadius: resolved.cardRadius,
            border: resolved.cardBorder,
            boxShadow: resolved.cardShadow,
            padding: metrics.isLandscape ? '42px 48px' : '36px 34px',
            display: 'flex',
            flexDirection: 'column',
            gap: 22,
            transform: `translateY(${interpolate(cardEnter, [0, 1], [28, 0])}px)`,
            opacity: Math.max(0, Math.min(1, cardEnter)),
          }}
        >
          {items.map((item, idx) => {
            const revealAt = item.revealAtFrame ?? 8 + idx * 16;
            const itemSpring = spring({
              frame: Math.max(0, frame - revealAt),
              fps,
              config: {damping: 15, stiffness: 180, mass: 0.7},
            });
            const op = frame >= revealAt ? Math.max(0, Math.min(1, itemSpring)) : 0;
            const tx = interpolate(itemSpring, [0, 1], [24, 0]);
            return (
              <div
                key={`${item.text}-${idx}`}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 18,
                  opacity: op,
                  transform: `translateX(${tx}px)`,
                }}
              >
                <div
                  style={{
                    flexShrink: 0,
                    width: 42,
                    height: 42,
                    borderRadius: Math.min(12, Math.round(resolved.cardRadius * 0.5)),
                    backgroundColor: resolved.accent,
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 20,
                    fontWeight: 800,
                    marginTop: 2,
                  }}
                >
                  {item.icon ?? idx + 1}
                </div>
                <div style={{display: 'flex', flexDirection: 'column', gap: 4}}>
                  <div
                    style={{
                      fontSize: metrics.isLandscape ? 32 : 30,
                      fontWeight: 700,
                      lineHeight: 1.2,
                      color: resolved.ink,
                    }}
                  >
                    {item.text}
                  </div>
                  {item.subtext && (
                    <div
                      style={{
                        fontSize: metrics.isLandscape ? 22 : 21,
                        lineHeight: 1.35,
                        color: resolved.mutedInk,
                      }}
                    >
                      {item.subtext}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>

      <div style={{position: 'absolute', left: metrics.padX, right: metrics.padX, bottom: metrics.headingBottom}}>
        <AnimatedHeading effect={textEffect} badge={badge} title={title} subtitle={subtitle} theme={theme} />
      </div>
    </AbsoluteFill>
  );
};

const renderPanelMedia = (panel: SplitPanel) => {
  const isVideo =
    panel.mediaType === 'video' ||
    (!panel.mediaType && /\.(mp4|mov|webm|m4v)$/i.test(panel.src));
  if (isVideo) {
    return (
      <OffthreadVideo
        src={staticFile(panel.src)}
        startFrom={panel.startFrom}
        endAt={panel.endAt}
        muted={panel.muted ?? true}
        style={{width: '100%', height: '100%', objectFit: 'cover'}}
      />
    );
  }
  return <Img src={staticFile(panel.src)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />;
};

export const SplitScreenScene: React.FC<{
  panels: [SplitPanel, SplitPanel];
  badge?: string;
  title?: string;
  subtitle?: string;
  textEffect?: TextEffect;
  durationFrames: number;
  theme?: ThemeSpec;
}> = ({panels, badge, title, subtitle, textEffect, theme}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const metrics = getLayoutMetrics(width, height);
  const resolved = resolveTheme(theme);
  const isVerticalStack = height > width;
  const dividerProgress = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: {damping: 18, stiffness: 160, mass: 0.75},
  });

  const scrimGradient =
    resolved.scrim === 'none'
      ? undefined
      : resolved.scrim === 'light'
        ? 'linear-gradient(180deg, rgba(248,250,252,0) 58%, rgba(248,250,252,0.88) 100%)'
        : 'linear-gradient(180deg, rgba(9,9,11,0) 58%, rgba(9,9,11,0.86) 100%)';

  return (
    <AbsoluteFill style={{backgroundColor: resolved.background, overflow: 'hidden', fontFamily: resolved.fontFamily}}>
      <AbsoluteFill
        style={{
          display: 'flex',
          flexDirection: isVerticalStack ? 'column' : 'row',
        }}
      >
        {panels.map((panel, idx) => (
          <div key={`${panel.src}-${idx}`} style={{position: 'relative', flex: 1, overflow: 'hidden'}}>
            {renderPanelMedia(panel)}
            {panel.label && (
              <div
                style={{
                  position: 'absolute',
                  top: idx === 0 ? 36 : isVerticalStack ? 28 : 36,
                  left: 32,
                  backgroundColor: resolved.surface,
                  color: resolved.ink,
                  border: `1.5px solid ${resolved.accent}`,
                  fontSize: metrics.badgeFontSize,
                  fontWeight: 700,
                  padding: '8px 18px',
                  borderRadius: resolved.badgeRadius,
                  boxShadow: resolved.cardShadow === 'none' ? 'none' : '0 8px 24px rgba(0,0,0,0.22)',
                }}
              >
                {panel.label}
              </div>
            )}
          </div>
        ))}
      </AbsoluteFill>

      <div
        style={
          isVerticalStack
            ? {
                position: 'absolute',
                left: 0,
                right: 0,
                top: '50%',
                height: 5,
                transform: `translateY(-50%) scaleX(${dividerProgress})`,
                background: `linear-gradient(90deg, ${resolved.accent}, ${resolved.accentSecondary})`,
              }
            : {
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: '50%',
                width: 5,
                transform: `translateX(-50%) scaleY(${dividerProgress})`,
                background: `linear-gradient(180deg, ${resolved.accent}, ${resolved.accentSecondary})`,
              }
        }
      />

      {scrimGradient && (
        <AbsoluteFill style={{background: scrimGradient, pointerEvents: 'none'}} />
      )}

      <div style={{position: 'absolute', left: metrics.padX, right: metrics.padX, bottom: metrics.headingBottom}}>
        <AnimatedHeading effect={textEffect} badge={badge} title={title} subtitle={subtitle} theme={theme} />
      </div>
    </AbsoluteFill>
  );
};

export const MetricCardScene: React.FC<{
  metric?: MetricSpec;
  quote?: QuoteSpec;
  badge?: string;
  title?: string;
  subtitle?: string;
  textEffect?: TextEffect;
  durationFrames: number;
  theme?: ThemeSpec;
}> = ({metric, quote, badge, title, subtitle, textEffect, durationFrames, theme}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const metrics = getLayoutMetrics(width, height);
  const resolved = resolveTheme(theme);
  const cardSpring = spring({
    frame,
    fps,
    config: {damping: 16, stiffness: 160, mass: 0.8},
  });

  let cardContent: React.ReactNode = null;
  if (metric) {
    const countFrames = Math.max(18, Math.min(48, Math.round(durationFrames * 0.65)));
    const t = interpolate(frame, [4, countFrames], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.cubic),
    });
    const currentVal = metric.value * t;
    const formatted =
      metric.decimals && metric.decimals > 0
        ? currentVal.toFixed(metric.decimals)
        : Math.round(currentVal).toLocaleString('en-US');

    cardContent = (
      <div style={{display: 'flex', flexDirection: 'column', gap: 18, alignItems: 'flex-start', width: '100%'}}>
        <div
          style={{
            fontFamily: resolved.displayFontFamily,
            fontSize: metrics.isLandscape ? 128 : 112,
            fontWeight: 900,
            lineHeight: 1,
            letterSpacing: '-0.04em',
            color: resolved.ink,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {metric.prefix ?? ''}
          {formatted}
          <span style={{color: resolved.accent}}>{metric.suffix ?? ''}</span>
        </div>

        <div
          style={{
            width: '100%',
            height: 10,
            borderRadius: resolved.pillRadius,
            backgroundColor: resolved.mode === 'light' ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.1)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${Math.round(t * 100)}%`,
              height: '100%',
              borderRadius: resolved.pillRadius,
              background: `linear-gradient(90deg, ${resolved.accent}, ${resolved.accentSecondary})`,
            }}
          />
        </div>

        <div style={{display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16}}>
          <div style={{fontSize: metrics.isLandscape ? 34 : 30, fontWeight: 700, color: resolved.mutedInk}}>
            {metric.label}
          </div>
          {metric.delta && (
            <div
              style={{
                backgroundColor: resolved.accent,
                color: '#ffffff',
                fontSize: metrics.badgeFontSize,
                fontWeight: 700,
                padding: '6px 16px',
                borderRadius: resolved.badgeRadius,
              }}
            >
              {metric.delta}
            </div>
          )}
        </div>
      </div>
    );
  } else if (quote) {
    const quoteSpring = spring({
      frame: Math.max(0, frame - 6),
      fps,
      config: {damping: 18, stiffness: 140, mass: 0.8},
    });
    cardContent = (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 22,
          opacity: Math.max(0, Math.min(1, quoteSpring)),
          transform: `translateY(${interpolate(quoteSpring, [0, 1], [24, 0])}px)`,
        }}
      >
        <div
          style={{
            fontSize: 92,
            lineHeight: 0.7,
            fontWeight: 900,
            color: resolved.accent,
            fontFamily: 'Georgia, serif',
          }}
        >
          “
        </div>
        <div
          style={{
            fontFamily: resolved.displayFontFamily,
            fontSize: metrics.isLandscape ? 42 : 38,
            fontWeight: 700,
            lineHeight: 1.28,
            color: resolved.ink,
          }}
        >
          {quote.text}
        </div>
        <div style={{display: 'flex', flexDirection: 'column', gap: 4}}>
          <div style={{fontSize: 24, fontWeight: 800, color: resolved.ink}}>{quote.author}</div>
          {quote.role && <div style={{fontSize: 20, color: resolved.mutedInk}}>{quote.role}</div>}
        </div>
      </div>
    );
  }

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 30% 25%, ${resolved.surfaceGlow} 0%, ${resolved.background} 68%)`,
        overflow: 'hidden',
        fontFamily: resolved.fontFamily,
      }}
    >
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          padding: `${metrics.isLandscape ? 0 : metrics.overlayTop}px ${metrics.padX}px ${metrics.headingBottom + 200}px`,
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: metrics.isLandscape ? 1240 : '100%',
            backgroundColor: resolved.surface,
            borderRadius: resolved.cardRadius,
            border: resolved.cardBorder,
            boxShadow: resolved.cardShadow,
            padding: metrics.isLandscape ? '54px 60px' : '44px 38px',
            transform: `scale(${interpolate(cardSpring, [0, 1], [0.94, 1])})`,
            opacity: Math.max(0, Math.min(1, cardSpring)),
          }}
        >
          {cardContent}
        </div>
      </AbsoluteFill>

      <div style={{position: 'absolute', left: metrics.padX, right: metrics.padX, bottom: metrics.headingBottom}}>
        <AnimatedHeading effect={textEffect} badge={badge} title={title} subtitle={subtitle} theme={theme} />
      </div>
    </AbsoluteFill>
  );
};

export const VideoBgScene: React.FC<{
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
  theme,
}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const metrics = getLayoutMetrics(width, height);
  const resolved = resolveTheme(theme);
  const scale = zoom
    ? interpolate(frame, [0, durationFrames], [zoom.from, zoom.to], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    : 1;
  const scrimGradient =
    resolved.scrim === 'none'
      ? undefined
      : resolved.scrim === 'light'
        ? 'linear-gradient(180deg, rgba(248,250,252,0.18) 0%, rgba(248,250,252,0.06) 40%, rgba(248,250,252,0.86) 100%)'
        : 'linear-gradient(180deg, rgba(9,9,11,0.22) 0%, rgba(9,9,11,0.08) 40%, rgba(9,9,11,0.86) 100%)';

  return (
    <AbsoluteFill style={{backgroundColor: resolved.background, overflow: 'hidden'}}>
      <AbsoluteFill
        style={{
          transform: `scale(${scale})`,
          transformOrigin: zoom ? `${zoom.originX}% ${zoom.originY}%` : '50% 50%',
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
      </AbsoluteFill>

      {scrimGradient && (
        <AbsoluteFill style={{background: scrimGradient, pointerEvents: 'none'}} />
      )}

      <div style={{position: 'absolute', left: metrics.padX, right: metrics.padX, bottom: metrics.headingBottom}}>
        <AnimatedHeading effect={textEffect} badge={badge} title={title} subtitle={subtitle} theme={theme} />
      </div>
    </AbsoluteFill>
  );
};
