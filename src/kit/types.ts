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
  | 'outro';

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
  transitionAfter?: {
    type: TransitionType;
    durationFrames: number;
  };
}

export interface TimelineSpec {
  fps: number;
  width: number;
  height: number;
  audio?: {
    src: string;
    volume: number;
  };
  scenes: SceneSpec[];
}
