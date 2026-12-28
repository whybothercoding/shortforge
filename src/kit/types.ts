import type {AspectPreset} from './presets';
export type {AspectPreset};

export type TransitionType =
  | 'overlay-wipe'
  | 'portal-zoom'
  | 'flash'
  | 'tile-dissolve'
  | 'elastic-slide'
  | 'blur-crossfade'
  | 'flip-card';

export type TextEffect =
  | 'slide-up'
  | 'curtain-reveal'
  | 'scramble-text'
  | 'glitch-text'
  | 'word-pop'
  | 'typewriter';

export type SceneType =
  | 'screen'
  | 'github-readme'
  | 'youtube-clip'
  | 'ken-burns'
  | 'outro'
  | 'kinetic-type'
  | 'bullet-panel'
  | 'split-screen'
  | 'metric-card'
  | 'video-bg'
  | 'hyperframe';

export interface CalloutSpec {
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
  color?: string;
  startFrame?: number;
  endFrame?: number;
}

export interface KenBurnsSpec {
  fromScale?: number;
  toScale?: number;
  fromX?: number;
  toX?: number;
  fromY?: number;
  toY?: number;
}

export type FaceBubblePosition =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'hidden';

export type FaceBubbleShape = 'circle' | 'rounded';

export interface FaceBubbleOverride {
  position?: FaceBubblePosition;
  size?: number;
  shape?: FaceBubbleShape;
}

export interface FaceBubbleSpec extends FaceBubbleOverride {
  src: string;
  startFrom?: number;
  endAt?: number;
  muted?: boolean;
  volume?: number;
  borderColor?: string;
}

export interface BulletItem {
  icon?: string;
  text: string;
  subtext?: string;
  revealAtFrame?: number;
}

export interface SplitPanel {
  src: string;
  mediaType?: 'image' | 'video';
  label?: string;
  startFrom?: number;
  endAt?: number;
  muted?: boolean;
}

export interface MetricSpec {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  label: string;
  delta?: string;
}

export interface QuoteSpec {
  text: string;
  author: string;
  role?: string;
}

export interface KineticSpec {
  kicker?: string;
  lines: string[];
  highlightWord?: string;
  align?: 'left' | 'center';
}

export interface NotificationItem {
  app: string;
  title: string;
  body?: string;
  time?: string;
  revealAtFrame?: number;
}

interface OverlayBase {
  startFrame?: number;
  endFrame?: number;
  position?: 'top' | 'center' | 'bottom';
}

export type OverlaySpec =
  | (OverlayBase & {
      kind: 'definition-card';
      term: string;
      definition: string;
    })
  | (OverlayBase & {
      kind: 'chat-card';
      author: string;
      handle?: string;
      message: string;
      avatarText?: string;
    })
  | (OverlayBase & {
      kind: 'notification-stack';
      items: NotificationItem[];
    });

export interface SceneSpec {
  id: string;
  type: SceneType;
  src?: string;
  html?: string;
  url?: string;
  startFrom?: number;
  endAt?: number;
  muted?: boolean;
  volume?: number;
  durationFrames: number;
  title?: string;
  subtitle?: string;
  badge?: string;
  textEffect?: TextEffect;
  tilt25d?: boolean;
  zoom?: {
    from: number;
    to: number;
    originX: number;
    originY: number;
  };
  scroll?: {
    fromY: number;
    toY: number;
  };
  callout?: CalloutSpec;
  kenBurns?: KenBurnsSpec;
  kinetic?: KineticSpec;
  bullets?: BulletItem[];
  panels?: [SplitPanel, SplitPanel];
  metric?: MetricSpec;
  quote?: QuoteSpec;
  overlay?: OverlaySpec;
  faceBubble?: FaceBubbleOverride;
  transitionAfter?: {
    type: TransitionType;
    durationFrames: number;
  };
}

export interface CaptionWord {
  word: string;
  startSec: number;
  endSec: number;
}

export interface CaptionsSpec {
  src?: string;
  words?: CaptionWord[];
  style?: 'karaoke' | 'pill';
  position?: 'bottom' | 'center';
  maxWordsPerLine?: number;
  highlightColor?: string;
}

export type RadiusPreset = 'sharp' | 'subtle' | 'rounded' | 'pill';
export type BorderStyle = 'subtle' | 'crisp' | 'none';
export type LogoPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface BrandLogoSpec {
  src: string;
  position?: LogoPosition;
  width?: number;
  opacity?: number;
  hideOnOutro?: boolean;
}

export interface ThemeSpec {
  mode?: 'dark' | 'light';
  accent?: string;
  accentSecondary?: string;
  background?: string;
  surface?: string;
  surfaceGlow?: string;
  ink?: string;
  mutedInk?: string;
  scrim?: 'dark' | 'light' | 'none';
  fontFamily?: string;
  displayFontFamily?: string;
  fontUrl?: string;
  radius?: RadiusPreset | number;
  borderStyle?: BorderStyle;
  borderColor?: string;
}

export interface TimelineSpec {
  fps: number;
  preset?: AspectPreset;
  width?: number;
  height?: number;
  theme?: ThemeSpec;
  brandLogo?: BrandLogoSpec;
  audio?: {
    src: string;
    volume: number;
    fadeOutSec?: number;
  };
  voiceover?: {
    src: string;
    volume?: number;
  };
  captions?: CaptionsSpec;
  faceBubble?: FaceBubbleSpec;
  scenes: SceneSpec[];
}
