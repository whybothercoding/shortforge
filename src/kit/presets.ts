import type {TimelineSpec} from './types';

export type AspectPreset = '9:16' | '16:9' | '1:1' | '4:5';

export const ASPECT_PRESETS: Record<AspectPreset, {width: number; height: number}> = {
  '9:16': {width: 1080, height: 1920},
  '16:9': {width: 1920, height: 1080},
  '1:1': {width: 1080, height: 1080},
  '4:5': {width: 1080, height: 1350},
};

export const resolveDimensions = (
  timeline: Pick<TimelineSpec, 'preset' | 'width' | 'height'>,
): {width: number; height: number} => {
  const presetDims = ASPECT_PRESETS[timeline.preset ?? '9:16'];
  return {
    width: timeline.width ?? presetDims.width,
    height: timeline.height ?? presetDims.height,
  };
};

export interface LayoutMetrics {
  isLandscape: boolean;
  padX: number;
  overlayTop: number;
  headingBottom: number;
  titleFontSize: number;
  subtitleFontSize: number;
  badgeFontSize: number;
  readmePadTop: number;
  readmePadBottom: number;
  youtubeCardWidth: string;
  outroPadX: number;
}

export const getLayoutMetrics = (width: number, height: number): LayoutMetrics => {
  if (width > height) {
    return {
      isLandscape: true,
      padX: 88,
      overlayTop: 48,
      headingBottom: 64,
      titleFontSize: 58,
      subtitleFontSize: 26,
      badgeFontSize: 19,
      readmePadTop: 48,
      readmePadBottom: 210,
      youtubeCardWidth: '74%',
      outroPadX: 120,
    };
  }

  const ratio = width / height;
  if (ratio >= 0.9) {
    return {
      isLandscape: false,
      padX: 48,
      overlayTop: 64,
      headingBottom: 68,
      titleFontSize: 50,
      subtitleFontSize: 24,
      badgeFontSize: 18,
      readmePadTop: 48,
      readmePadBottom: 210,
      youtubeCardWidth: '88%',
      outroPadX: 64,
    };
  }

  if (ratio >= 0.7) {
    return {
      isLandscape: false,
      padX: 52,
      overlayTop: 72,
      headingBottom: 96,
      titleFontSize: 56,
      subtitleFontSize: 27,
      badgeFontSize: 20,
      readmePadTop: 64,
      readmePadBottom: 240,
      youtubeCardWidth: '94%',
      outroPadX: 64,
    };
  }

  return {
    isLandscape: false,
    padX: 72,
    overlayTop: 260,
    headingBottom: 420,
    titleFontSize: 56,
    subtitleFontSize: 26,
    badgeFontSize: 20,
    readmePadTop: 260,
    readmePadBottom: 600,
    youtubeCardWidth: '100%',
    outroPadX: 72,
  };
};
