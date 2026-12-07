import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {ASPECT_PRESETS, resolveDimensions, resolveProject} from './lib/project.mjs';

const VALID_SCENE_TYPES = new Set(['screen', 'github-readme', 'youtube-clip', 'ken-burns', 'outro']);
const VALID_TEXT_EFFECTS = new Set(['slide-up', 'curtain-reveal', 'scramble-text', 'glitch-text']);
const VALID_TRANSITIONS = new Set(['overlay-wipe', 'portal-zoom', 'flash', 'tile-dissolve', 'elastic-slide']);

const isPositiveInt = (v) => Number.isInteger(v) && v > 0;
const isNonNegInt = (v) => Number.isInteger(v) && v >= 0;

export function validateTimeline(timelinePath, mediaDir) {
  const errors = [];

  if (!fs.existsSync(timelinePath)) {
    return {ok: false, errors: [`Timeline file not found: ${timelinePath}`], summary: null, timeline: null};
  }

  let timeline;
  try {
    timeline = JSON.parse(fs.readFileSync(timelinePath, 'utf8'));
  } catch (err) {
    return {ok: false, errors: [`Failed to parse JSON in ${timelinePath}: ${err.message}`], summary: null, timeline: null};
  }

  if (!timeline || typeof timeline !== 'object' || Array.isArray(timeline)) {
    return {ok: false, errors: ['Timeline root must be a JSON object'], summary: null, timeline: null};
  }

  if (typeof timeline.fps !== 'number' || !Number.isFinite(timeline.fps) || timeline.fps <= 0) {
    errors.push('timeline.fps must be a positive number');
  }

  if (timeline.preset !== undefined && !(timeline.preset in ASPECT_PRESETS)) {
    errors.push(`timeline.preset "${timeline.preset}" must be one of: ${Object.keys(ASPECT_PRESETS).join(', ')}`);
  }

  if (timeline.width !== undefined && !isPositiveInt(timeline.width)) {
    errors.push('timeline.width must be a positive integer');
  }

  if (timeline.height !== undefined && !isPositiveInt(timeline.height)) {
    errors.push('timeline.height must be a positive integer');
  }

  if (timeline.audio !== undefined) {
    if (!timeline.audio || typeof timeline.audio !== 'object') {
      errors.push('timeline.audio must be an object');
    } else if (timeline.audio.src) {
      const audioPath = path.join(mediaDir, timeline.audio.src);
      if (!fs.existsSync(audioPath)) {
        errors.push(`Audio file not found: ${audioPath}`);
      }
    }
  }

  if (!Array.isArray(timeline.scenes) || timeline.scenes.length === 0) {
    errors.push('timeline.scenes must be a non-empty array');
  } else {
    const seenIds = new Set();
    for (let i = 0; i < timeline.scenes.length; i++) {
      const scene = timeline.scenes[i];
      const prefix = `scenes[${i}]`;

      if (!scene || typeof scene !== 'object') {
        errors.push(`${prefix} must be an object`);
        continue;
      }

      if (typeof scene.id !== 'string' || scene.id.trim() === '') {
        errors.push(`${prefix}.id must be a non-empty string`);
      } else if (seenIds.has(scene.id)) {
        errors.push(`${prefix}.id "${scene.id}" is duplicated`);
      } else {
        seenIds.add(scene.id);
      }

      const label = scene.id ? `${prefix} (${scene.id})` : prefix;

      if (!VALID_SCENE_TYPES.has(scene.type)) {
        errors.push(`${label}.type "${scene.type}" is invalid`);
      }

      if (!isPositiveInt(scene.durationFrames)) {
        errors.push(`${label}.durationFrames must be a positive integer`);
      }

      if (scene.textEffect !== undefined && !VALID_TEXT_EFFECTS.has(scene.textEffect)) {
        errors.push(`${label}.textEffect "${scene.textEffect}" is invalid`);
      }

      if (scene.type && scene.type !== 'outro') {
        if (typeof scene.src !== 'string' || scene.src.trim() === '') {
          errors.push(`${label}.src is required for type "${scene.type}"`);
        } else {
          const mediaPath = path.join(mediaDir, scene.src);
          if (!fs.existsSync(mediaPath)) {
            errors.push(`${label}.src not found on disk: ${mediaPath}`);
          }
        }
      }

      if (scene.startFrom !== undefined && !isNonNegInt(scene.startFrom)) {
        errors.push(`${label}.startFrom must be a non-negative integer`);
      }
      if (scene.endAt !== undefined && !isNonNegInt(scene.endAt)) {
        errors.push(`${label}.endAt must be a non-negative integer`);
      }
      if (
        isNonNegInt(scene.startFrom) &&
        isNonNegInt(scene.endAt) &&
        scene.endAt <= scene.startFrom
      ) {
        errors.push(`${label}.endAt (${scene.endAt}) must be greater than startFrom (${scene.startFrom})`);
      }

      if (scene.transitionAfter !== undefined) {
        const isLast = i === timeline.scenes.length - 1;
        if (isLast) {
          errors.push(`${label}.transitionAfter is not allowed on the last scene`);
        } else {
          const t = scene.transitionAfter;
          if (!t || typeof t !== 'object') {
            errors.push(`${label}.transitionAfter must be an object`);
          } else {
            if (!VALID_TRANSITIONS.has(t.type)) {
              errors.push(`${label}.transitionAfter.type "${t.type}" is invalid`);
            }
            if (!isPositiveInt(t.durationFrames)) {
              errors.push(`${label}.transitionAfter.durationFrames must be a positive integer`);
            } else {
              if (isPositiveInt(scene.durationFrames) && t.durationFrames >= scene.durationFrames) {
                errors.push(
                  `${label}.transitionAfter.durationFrames (${t.durationFrames}) must be < scene.durationFrames (${scene.durationFrames})`,
                );
              }
              const nextScene = timeline.scenes[i + 1];
              if (nextScene && isPositiveInt(nextScene.durationFrames) && t.durationFrames >= nextScene.durationFrames) {
                errors.push(
                  `${label}.transitionAfter.durationFrames (${t.durationFrames}) must be < next scene.durationFrames (${nextScene.durationFrames})`,
                );
              }
            }
          }
        }
      }
    }
  }

  let summary = null;
  if (errors.length === 0) {
    const totalSceneFrames = timeline.scenes.reduce((acc, s) => acc + s.durationFrames, 0);
    const totalTransitionFrames = timeline.scenes.reduce(
      (acc, s) => acc + (s.transitionAfter ? s.transitionAfter.durationFrames : 0),
      0,
    );
    const durationInFrames = totalSceneFrames - totalTransitionFrames;
    if (durationInFrames <= 0) {
      errors.push(`Total durationInFrames (${durationInFrames}) must be > 0`);
    } else {
      const {width, height} = resolveDimensions(timeline);
      summary = {
        width,
        height,
        fps: timeline.fps,
        frames: durationInFrames,
        seconds: Number((durationInFrames / timeline.fps).toFixed(2)),
        scenes: timeline.scenes.length,
      };
    }
  }

  return {ok: errors.length === 0, errors, summary, timeline};
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const {values} = parseArgs({
    options: {
      project: {type: 'string'},
    },
  });

  const project = resolveProject(values.project);
  const result = validateTimeline(project.timelinePath, project.mediaDir);

  if (!result.ok) {
    console.error(`Validation failed for ${project.timelinePath}:`);
    for (const err of result.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  const s = result.summary;
  console.log(
    `OK [${project.slug}] ${s.width}x${s.height} @ ${s.fps}fps | ${s.frames} frames (${s.seconds}s) | ${s.scenes} scene(s)`,
  );
}
