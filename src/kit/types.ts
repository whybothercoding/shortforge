import type {AspectPreset} from './presets';
export type {AspectPreset};

export type TransitionType =
  | 'overlay-wipe'
  | 'portal-zoom'
  | 'flash'
  | 'tile-dissolve'
  | 'elastic-slide';

export type TextEffect =
  | 'slide-up'
  | 'curtain-reveal'
  | 'scramble-text'
  | 'glitch-text';

export type SceneType =
  | 'screen'
  | 'github-readme'
  | 'youtube-clip'
  | 'ken-burns'
  | 'outro';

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

export interface SceneSpec {
  id: string;
  type: SceneType;
  src?: string;
  url?: string;
  startFrom?: number;
  endAt?: number;
  muted?: boolean;
  volume?: number;
  durationFrames: number;
  title: string;
  subtitle: string;
  badge: string;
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

export interface ThemeSpec {
  accent?: string;
  accentSecondary?: string;
  background?: string;
  surfaceGlow?: string;
}

export interface TimelineSpec {
  fps: number;
  preset?: AspectPreset;
  width?: number;
  height?: number;
  theme?: ThemeSpec;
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
