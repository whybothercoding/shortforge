import React, {useId} from 'react';
import {AbsoluteFill, Easing, interpolate} from 'remotion';
import type {TransitionPresentation, TransitionPresentationComponentProps} from '@remotion/transitions';
import type {ThemeSpec, TransitionType} from './types';

type EmptyProps = Record<string, unknown>;
type WipeProps = {color?: string; secondaryColor?: string} & Record<string, unknown>;

/**
 * 03-page-transitions/overlay-wipe:
 * Angled gradient panel sweeps left-to-right across the frame covering the cut.
 */
const OverlayWipePresentation: React.FC<TransitionPresentationComponentProps<WipeProps>> = ({
  children,
  presentationDirection,
  presentationProgress,
  passedProps,
}) => {
  const isEntering = presentationDirection === 'entering';
  const color = passedProps.color ?? '#7c3aed';
  const secondaryColor = passedProps.secondaryColor ?? '#06b6d4';
  const show = isEntering ? presentationProgress >= 0.48 : presentationProgress < 0.48;
  const panelX = interpolate(presentationProgress, [0, 0.5, 1], [-120, 0, 120]);

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{opacity: show ? 1 : 0}}>{children}</AbsoluteFill>
      {isEntering && presentationProgress > 0 && presentationProgress < 1 && (
        <AbsoluteFill
          style={{
            background: `linear-gradient(135deg, ${color}, ${secondaryColor})`,
            transform: `translateX(${panelX}%) skewX(-6deg) scaleX(1.12)`,
            boxShadow: '0 0 80px rgba(0, 0, 0, 0.55)',
          }}
        />
      )}
    </AbsoluteFill>
  );
};

export const overlayWipe = (props: WipeProps = {}): TransitionPresentation<WipeProps> => ({
  component: OverlayWipePresentation,
  props,
});

/**
 * 03-page-transitions/portal-zoom:
 * Entering scene expands out of a centered circular portal with a subtle scale punch.
 */
const PortalZoomPresentation: React.FC<TransitionPresentationComponentProps<EmptyProps>> = ({
  children,
  presentationDirection,
  presentationProgress,
}) => {
  const isEntering = presentationDirection === 'entering';

  if (!isEntering) {
    const exitScale = interpolate(presentationProgress, [0, 1], [1, 1.08]);
    return <AbsoluteFill style={{transform: `scale(${exitScale})`}}>{children}</AbsoluteFill>;
  }

  const radius = interpolate(presentationProgress, [0, 1], [0, 130], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const enterScale = interpolate(presentationProgress, [0, 1], [1.14, 1]);

  return (
    <AbsoluteFill
      style={{
        clipPath: `circle(${radius}% at 50% 50%)`,
        transform: `scale(${enterScale})`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

export const portalZoom = (): TransitionPresentation<EmptyProps> => ({
  component: PortalZoomPresentation,
  props: {},
});

/**
 * 03-page-transitions/flash-transition:
 * Warm/white light-leak burst peaking at the cut midpoint.
 */
const FlashTransitionPresentation: React.FC<TransitionPresentationComponentProps<EmptyProps>> = ({
  children,
  presentationDirection,
  presentationProgress,
}) => {
  const isEntering = presentationDirection === 'entering';
  const show = isEntering ? presentationProgress >= 0.45 : presentationProgress < 0.45;
  const flashOpacity = interpolate(
    presentationProgress,
    [0, 0.45, 0.55, 1],
    [0, 0.95, 0.95, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );
  const scale = isEntering
    ? interpolate(presentationProgress, [0.45, 1], [1.06, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})
    : interpolate(presentationProgress, [0, 0.45], [1, 1.04], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{opacity: show ? 1 : 0, transform: `scale(${scale})`}}>
        {children}
      </AbsoluteFill>
      {isEntering && (
        <AbsoluteFill
          style={{
            background: 'radial-gradient(circle at 50% 45%, #ffffff 0%, #fde68a 45%, #f472b6 100%)',
            opacity: flashOpacity,
            pointerEvents: 'none',
          }}
        />
      )}
    </AbsoluteFill>
  );
};

export const flashTransition = (): TransitionPresentation<EmptyProps> => ({
  component: FlashTransitionPresentation,
  props: {},
});

/**
 * 03-page-transitions/dissolve:
 * 4x6 deterministic tile clip-path reveals the entering scene without duplicating video nodes.
 */
const COLS = 4;
const ROWS = 6;
const TOTAL_TILES = COLS * ROWS;

const TileDissolvePresentation: React.FC<TransitionPresentationComponentProps<EmptyProps>> = ({
  children,
  presentationDirection,
  presentationProgress,
}) => {
  const rawId = useId();
  const clipId = `tile-clip-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  if (presentationDirection === 'exiting') {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }

  const tileW = 1 / COLS;
  const tileH = 1 / ROWS;

  return (
    <AbsoluteFill>
      <svg width={0} height={0} style={{position: 'absolute'}}>
        <defs>
          <clipPath id={clipId} clipPathUnits="objectBoundingBox">
            {Array.from({length: TOTAL_TILES}, (_, idx) => {
              const col = idx % COLS;
              const row = Math.floor(idx / COLS);
              // Deterministic pseudo-random stagger order across tiles
              const rank = ((col * 7 + row * 13 + col * row) % TOTAL_TILES) / TOTAL_TILES;
              const start = rank * 0.55;
              const end = start + 0.45;
              const t = interpolate(presentationProgress, [start, end], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
                easing: Easing.out(Easing.cubic),
              });
              const w = tileW * t + 0.002;
              const h = tileH * t + 0.002;
              const x = col * tileW + (tileW - w) / 2;
              const y = row * tileH + (tileH - h) / 2;
              return <rect key={idx} x={x} y={y} width={w} height={h} />;
            })}
          </clipPath>
        </defs>
      </svg>
      <AbsoluteFill style={{clipPath: `url(#${clipId})`}}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};

export const tileDissolve = (): TransitionPresentation<EmptyProps> => ({
  component: TileDissolvePresentation,
  props: {},
});

/**
 * 03-page-transitions/elastic-transition:
 * Entering scene slides in horizontally with an elastic overshoot settle.
 */
const ElasticSlidePresentation: React.FC<TransitionPresentationComponentProps<EmptyProps>> = ({
  children,
  presentationDirection,
  presentationProgress,
}) => {
  const isEntering = presentationDirection === 'entering';
  const eased = Easing.out(Easing.back(1.4))(presentationProgress);

  const translateX = isEntering
    ? interpolate(eased, [0, 1], [100, 0])
    : interpolate(presentationProgress, [0, 1], [0, -35]);
  const opacity = isEntering ? 1 : interpolate(presentationProgress, [0, 1], [1, 0.35]);

  return (
    <AbsoluteFill style={{transform: `translateX(${translateX}%)`, opacity}}>
      {children}
    </AbsoluteFill>
  );
};

export const elasticSlide = (): TransitionPresentation<EmptyProps> => ({
  component: ElasticSlidePresentation,
  props: {},
});

/**
 * Smooth blur + opacity crossfade across the cut.
 */
const BlurCrossfadePresentation: React.FC<TransitionPresentationComponentProps<EmptyProps>> = ({
  children,
  presentationDirection,
  presentationProgress,
}) => {
  const isEntering = presentationDirection === 'entering';
  const opacity = isEntering
    ? interpolate(presentationProgress, [0, 1], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})
    : interpolate(presentationProgress, [0, 1], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const blur = isEntering
    ? interpolate(presentationProgress, [0, 1], [18, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})
    : interpolate(presentationProgress, [0, 1], [0, 18], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  return (
    <AbsoluteFill style={{opacity, filter: blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : undefined}}>
      {children}
    </AbsoluteFill>
  );
};

export const blurCrossfade = (): TransitionPresentation<EmptyProps> => ({
  component: BlurCrossfadePresentation,
  props: {},
});

/**
 * 3D perspective rotateY card flip across the cut.
 */
const FlipCardPresentation: React.FC<TransitionPresentationComponentProps<EmptyProps>> = ({
  children,
  presentationDirection,
  presentationProgress,
}) => {
  const isEntering = presentationDirection === 'entering';
  const rotateY = isEntering
    ? interpolate(presentationProgress, [0, 1], [-180, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})
    : interpolate(presentationProgress, [0, 1], [0, 180], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const visible = isEntering ? presentationProgress >= 0.5 : presentationProgress < 0.5;

  return (
    <AbsoluteFill style={{perspective: 1600}}>
      <AbsoluteFill
        style={{
          backfaceVisibility: 'hidden',
          transform: `rotateY(${rotateY}deg)`,
          opacity: visible ? 1 : 0,
        }}
      >
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const flipCard = (): TransitionPresentation<EmptyProps> => ({
  component: FlipCardPresentation,
  props: {},
});

export const getTransitionPresentation = (
  type: TransitionType,
  theme?: ThemeSpec,
): TransitionPresentation<Record<string, unknown>> => {
  switch (type) {
    case 'overlay-wipe':
      return overlayWipe({color: theme?.accent, secondaryColor: theme?.accentSecondary});
    case 'portal-zoom':
      return portalZoom();
    case 'flash':
      return flashTransition();
    case 'tile-dissolve':
      return tileDissolve();
    case 'elastic-slide':
      return elasticSlide();
    case 'blur-crossfade':
      return blurCrossfade();
    case 'flip-card':
      return flipCard();
  }
};
