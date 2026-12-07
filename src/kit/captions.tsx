import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {getLayoutMetrics} from './presets';
import {resolveTheme} from './text';
import type {CaptionWord, CaptionsSpec, ThemeSpec} from './types';

const PAUSE_BREAK_SEC = 0.55;
const CHUNK_HOLD_SEC = 0.08;

const defaultMaxWords = (width: number, height: number): number => {
  if (width > height) return 7;
  if (width / height >= 0.7) return 5;
  return 4;
};

const groupWords = (words: CaptionWord[], maxWords: number): CaptionWord[][] => {
  const chunks: CaptionWord[][] = [];
  let current: CaptionWord[] = [];

  for (const w of words) {
    const prev = current[current.length - 1];
    const hasPause = prev ? w.startSec - prev.endSec > PAUSE_BREAK_SEC : false;
    const prevEndedSentence = prev ? /[.!?]["']?$/.test(prev.word) : false;

    if (current.length > 0 && (current.length >= maxWords || hasPause || prevEndedSentence)) {
      chunks.push(current);
      current = [];
    }
    current.push(w);
  }

  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks;
};

export const CaptionsOverlay: React.FC<{captions: CaptionsSpec; theme?: ThemeSpec}> = ({
  captions,
  theme,
}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const words = captions.words ?? [];
  if (words.length === 0) return null;

  const resolved = resolveTheme(theme);
  const metrics = getLayoutMetrics(width, height);
  const maxWords = captions.maxWordsPerLine ?? defaultMaxWords(width, height);
  const chunks = groupWords(words, maxWords);
  const currentSec = frame / fps;

  const activeChunk = chunks.find(
    (chunk) => currentSec >= chunk[0].startSec && currentSec <= chunk[chunk.length - 1].endSec + CHUNK_HOLD_SEC,
  );
  if (!activeChunk) return null;

  const style = captions.style ?? 'karaoke';
  const position = captions.position ?? 'bottom';
  const highlightColor = captions.highlightColor ?? resolved.accent;
  const fontSize = Math.round(metrics.subtitleFontSize * 1.18);

  const chunkStartFrame = Math.floor(activeChunk[0].startSec * fps);
  const chunkEnter = spring({
    frame: Math.max(0, frame - chunkStartFrame),
    fps,
    config: {damping: 16, stiffness: 200, mass: 0.7},
  });
  const chunkTranslateY = interpolate(chunkEnter, [0, 1], [10, 0]);

  const positionStyle: React.CSSProperties =
    position === 'center'
      ? {
          top: '50%',
          left: metrics.padX,
          right: metrics.padX,
          transform: `translateY(calc(-50% + ${chunkTranslateY}px))`,
        }
      : {
          bottom: metrics.isLandscape ? metrics.headingBottom + 170 : metrics.headingBottom + 220,
          left: metrics.padX,
          right: metrics.padX,
          transform: `translateY(${chunkTranslateY}px)`,
        };

  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          display: 'flex',
          justifyContent: 'center',
          opacity: chunkEnter,
          ...positionStyle,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '8px 12px',
            padding: '12px 22px',
            borderRadius: resolved.pillRadius,
            backgroundColor: style === 'karaoke' ? 'rgba(9, 9, 11, 0.78)' : 'rgba(9, 9, 11, 0.62)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
            fontFamily: resolved.fontFamily,
            fontSize,
            fontWeight: 800,
            lineHeight: 1.25,
            textAlign: 'center',
          }}
        >
          {activeChunk.map((w, idx) => {
            const isActive = currentSec >= w.startSec && currentSec <= w.endSec + CHUNK_HOLD_SEC;
            const isPast = currentSec > w.endSec + CHUNK_HOLD_SEC;
            const wordStartFrame = Math.floor(w.startSec * fps);
            const wordPop = isActive
              ? spring({
                  frame: Math.max(0, frame - wordStartFrame),
                  fps,
                  config: {damping: 14, stiffness: 260, mass: 0.55},
                })
              : 0;
            const scale = isActive ? interpolate(wordPop, [0, 1], [1.0, 1.08]) : 1;

            if (style === 'pill') {
              return (
                <span
                  key={`${w.startSec}-${idx}`}
                  style={{
                    display: 'inline-block',
                    padding: '2px 10px',
                    borderRadius: resolved.pillRadius,
                    backgroundColor: isActive ? highlightColor : 'transparent',
                    color: isActive ? '#09090b' : isPast ? '#ffffff' : 'rgba(255, 255, 255, 0.72)',
                    transform: `scale(${scale})`,
                  }}
                >
                  {w.word}
                </span>
              );
            }

            return (
              <span
                key={`${w.startSec}-${idx}`}
                style={{
                  display: 'inline-block',
                  color: isActive ? highlightColor : isPast ? '#ffffff' : 'rgba(255, 255, 255, 0.68)',
                  transform: `scale(${scale})`,
                }}
              >
                {w.word}
              </span>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
