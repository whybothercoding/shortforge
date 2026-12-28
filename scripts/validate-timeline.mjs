import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {ASPECT_PRESETS, resolveDimensions, resolveProject} from './lib/project.mjs';

const VALID_SCENE_TYPES = new Set([
  'screen',
  'github-readme',
  'youtube-clip',
  'ken-burns',
  'outro',
  'kinetic-type',
  'bullet-panel',
  'split-screen',
  'metric-card',
  'video-bg',
  'hyperframe',
]);
const VALID_TEXT_EFFECTS = new Set([
  'slide-up',
  'curtain-reveal',
  'scramble-text',
  'glitch-text',
  'word-pop',
  'typewriter',
]);
const VALID_TRANSITIONS = new Set([
  'overlay-wipe',
  'portal-zoom',
  'flash',
  'tile-dissolve',
  'elastic-slide',
  'blur-crossfade',
  'flip-card',
]);
const VALID_THEME_MODES = new Set(['dark', 'light']);
const VALID_SCRIMS = new Set(['dark', 'light', 'none']);
const VALID_RADIUS_PRESETS = new Set(['sharp', 'subtle', 'rounded', 'pill']);
const VALID_BORDER_STYLES = new Set(['subtle', 'crisp', 'none']);
const VALID_LOGO_POSITIONS = new Set(['top-left', 'top-right', 'bottom-left', 'bottom-right']);
const VALID_OVERLAY_POSITIONS = new Set(['top', 'center', 'bottom']);
const VALID_FACE_BUBBLE_POSITIONS = new Set(['top-left', 'top-right', 'bottom-left', 'bottom-right', 'hidden']);
const VALID_FACE_BUBBLE_SHAPES = new Set(['circle', 'rounded']);

const isPositiveInt = (v) => Number.isInteger(v) && v > 0;
const isNonNegInt = (v) => Number.isInteger(v) && v >= 0;

export function validateTimeline(timelinePath, mediaDir, projectDir = path.dirname(timelinePath)) {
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

  if (timeline.theme !== undefined) {
    const t = timeline.theme;
    if (!t || typeof t !== 'object' || Array.isArray(t)) {
      errors.push('timeline.theme must be an object');
    } else {
      if (t.mode !== undefined && !VALID_THEME_MODES.has(t.mode)) {
        errors.push(`timeline.theme.mode "${t.mode}" must be "dark" or "light"`);
      }
      if (t.scrim !== undefined && !VALID_SCRIMS.has(t.scrim)) {
        errors.push(`timeline.theme.scrim "${t.scrim}" must be "dark", "light", or "none"`);
      }
      if (t.radius !== undefined) {
        const validPreset = typeof t.radius === 'string' && VALID_RADIUS_PRESETS.has(t.radius);
        const validNumber = typeof t.radius === 'number' && Number.isFinite(t.radius) && t.radius >= 0;
        if (!validPreset && !validNumber) {
          errors.push(
            'timeline.theme.radius must be "sharp", "subtle", "rounded", "pill", or a non-negative number',
          );
        }
      }
      if (t.borderStyle !== undefined && !VALID_BORDER_STYLES.has(t.borderStyle)) {
        errors.push(`timeline.theme.borderStyle "${t.borderStyle}" must be "subtle", "crisp", or "none"`);
      }
    }
  }

  if (timeline.brandLogo !== undefined) {
    const bl = timeline.brandLogo;
    if (!bl || typeof bl !== 'object' || Array.isArray(bl)) {
      errors.push('timeline.brandLogo must be an object');
    } else {
      if (typeof bl.src !== 'string' || bl.src.trim() === '') {
        errors.push('timeline.brandLogo.src must be a non-empty string');
      } else {
        const logoPath = path.join(mediaDir, bl.src);
        if (!fs.existsSync(logoPath)) {
          errors.push(`Brand logo file not found: ${logoPath}`);
        }
      }
      if (bl.position !== undefined && !VALID_LOGO_POSITIONS.has(bl.position)) {
        errors.push(
          `timeline.brandLogo.position "${bl.position}" must be "top-left", "top-right", "bottom-left", or "bottom-right"`,
        );
      }
      if (bl.width !== undefined && (typeof bl.width !== 'number' || !Number.isFinite(bl.width) || bl.width <= 0)) {
        errors.push('timeline.brandLogo.width must be a positive number');
      }
      if (
        bl.opacity !== undefined &&
        (typeof bl.opacity !== 'number' || !Number.isFinite(bl.opacity) || bl.opacity < 0 || bl.opacity > 1)
      ) {
        errors.push('timeline.brandLogo.opacity must be a number between 0 and 1');
      }
    }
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

  if (timeline.voiceover !== undefined) {
    if (!timeline.voiceover || typeof timeline.voiceover !== 'object') {
      errors.push('timeline.voiceover must be an object');
    } else if (typeof timeline.voiceover.src !== 'string' || timeline.voiceover.src.trim() === '') {
      errors.push('timeline.voiceover.src must be a non-empty string');
    } else {
      const voPath = path.join(mediaDir, timeline.voiceover.src);
      if (!fs.existsSync(voPath)) {
        errors.push(`Voiceover file not found: ${voPath}`);
      }
    }
  }

  if (timeline.captions !== undefined) {
    if (!timeline.captions || typeof timeline.captions !== 'object') {
      errors.push('timeline.captions must be an object');
    } else {
      const c = timeline.captions;
      if (c.style !== undefined && !['karaoke', 'pill'].includes(c.style)) {
        errors.push(`timeline.captions.style "${c.style}" must be "karaoke" or "pill"`);
      }
      if (c.position !== undefined && !['bottom', 'center'].includes(c.position)) {
        errors.push(`timeline.captions.position "${c.position}" must be "bottom" or "center"`);
      }

      let wordsToCheck = c.words;
      if (c.src !== undefined) {
        if (typeof c.src !== 'string' || c.src.trim() === '') {
          errors.push('timeline.captions.src must be a non-empty string');
        } else {
          const capPath = path.join(mediaDir, c.src);
          if (!fs.existsSync(capPath)) {
            errors.push(`Captions file not found: ${capPath}`);
          } else {
            try {
              const parsed = JSON.parse(fs.readFileSync(capPath, 'utf8'));
              const extracted = Array.isArray(parsed) ? parsed : parsed?.words;
              if (!Array.isArray(extracted)) {
                errors.push(`Captions file ${capPath} must contain a words array`);
              } else {
                wordsToCheck = extracted;
                timeline.captions = {...c, words: extracted};
              }
            } catch (err) {
              errors.push(`Failed to parse captions JSON ${capPath}: ${err.message}`);
            }
          }
        }
      }

      if (wordsToCheck !== undefined) {
        if (!Array.isArray(wordsToCheck)) {
          errors.push('timeline.captions.words must be an array');
        } else {
          for (let wi = 0; wi < wordsToCheck.length; wi++) {
            const w = wordsToCheck[wi];
            if (
              !w ||
              typeof w.word !== 'string' ||
              typeof w.startSec !== 'number' ||
              typeof w.endSec !== 'number'
            ) {
              errors.push(`timeline.captions.words[${wi}] must have {word, startSec, endSec}`);
              break;
            }
          }
        }
      }
    }
  }

  if (timeline.faceBubble !== undefined) {
    const fb = timeline.faceBubble;
    if (!fb || typeof fb !== 'object' || Array.isArray(fb)) {
      errors.push('timeline.faceBubble must be an object');
    } else {
      if (typeof fb.src !== 'string' || fb.src.trim() === '') {
        errors.push('timeline.faceBubble.src must be a non-empty string');
      } else {
        const fbPath = path.join(mediaDir, fb.src);
        if (!fs.existsSync(fbPath)) {
          errors.push(`Face bubble file not found: ${fbPath}`);
        }
      }
      if (fb.position !== undefined && !VALID_FACE_BUBBLE_POSITIONS.has(fb.position)) {
        errors.push(`timeline.faceBubble.position "${fb.position}" is invalid`);
      }
      if (fb.shape !== undefined && !VALID_FACE_BUBBLE_SHAPES.has(fb.shape)) {
        errors.push(`timeline.faceBubble.shape "${fb.shape}" must be "circle" or "rounded"`);
      }
      if (fb.size !== undefined && (typeof fb.size !== 'number' || !Number.isFinite(fb.size) || fb.size <= 0)) {
        errors.push('timeline.faceBubble.size must be a positive number');
      }
      if (fb.startFrom !== undefined && !isNonNegInt(fb.startFrom)) {
        errors.push('timeline.faceBubble.startFrom must be a non-negative integer');
      }
      if (fb.endAt !== undefined && !isNonNegInt(fb.endAt)) {
        errors.push('timeline.faceBubble.endAt must be a non-negative integer');
      }
      if (isNonNegInt(fb.startFrom) && isNonNegInt(fb.endAt) && fb.endAt <= fb.startFrom) {
        errors.push(`timeline.faceBubble.endAt (${fb.endAt}) must be greater than startFrom (${fb.startFrom})`);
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

      if (scene.type === 'hyperframe') {
        if (typeof scene.html !== 'string' || scene.html.trim() === '') {
          errors.push(`${label}.html is required for type "hyperframe"`);
        } else {
          const resolvedHtml = path.resolve(projectDir, scene.html);
          if (!fs.existsSync(resolvedHtml)) {
            errors.push(`${label}.html not found on disk: ${resolvedHtml}`);
          } else {
            const stat = fs.statSync(resolvedHtml);
            if (stat.isDirectory()) {
              const indexHtml = path.join(resolvedHtml, 'index.html');
              if (!fs.existsSync(indexHtml)) {
                errors.push(`${label}.html directory missing index.html: ${indexHtml}`);
              }
            } else if (!resolvedHtml.toLowerCase().endsWith('.html')) {
              errors.push(`${label}.html must be an .html file or a directory containing index.html: ${resolvedHtml}`);
            }
          }
        }
      } else if (scene.type === 'screen' || scene.type === 'github-readme' || scene.type === 'youtube-clip' || scene.type === 'ken-burns' || scene.type === 'video-bg') {
        if (typeof scene.src !== 'string' || scene.src.trim() === '') {
          errors.push(`${label}.src is required for type "${scene.type}"`);
        } else {
          const mediaPath = path.join(mediaDir, scene.src);
          if (!fs.existsSync(mediaPath)) {
            errors.push(`${label}.src not found on disk: ${mediaPath}`);
          }
        }
      } else if (scene.src !== undefined && typeof scene.src === 'string' && scene.src.trim() !== '') {
        const mediaPath = path.join(mediaDir, scene.src);
        if (!fs.existsSync(mediaPath)) {
          errors.push(`${label}.src not found on disk: ${mediaPath}`);
        }
      }

      if (scene.type === 'kinetic-type') {
        if (!scene.kinetic || !Array.isArray(scene.kinetic.lines) || scene.kinetic.lines.length === 0) {
          errors.push(`${label}.kinetic.lines must be a non-empty array for type "kinetic-type"`);
        }
      }

      if (scene.type === 'bullet-panel') {
        if (!Array.isArray(scene.bullets) || scene.bullets.length === 0) {
          errors.push(`${label}.bullets must be a non-empty array for type "bullet-panel"`);
        }
      }

      if (scene.type === 'split-screen') {
        if (!Array.isArray(scene.panels) || scene.panels.length !== 2) {
          errors.push(`${label}.panels must be a 2-element array for type "split-screen"`);
        } else {
          for (let pi = 0; pi < 2; pi++) {
            const p = scene.panels[pi];
            if (!p || typeof p.src !== 'string' || p.src.trim() === '') {
              errors.push(`${label}.panels[${pi}].src is required`);
            } else {
              const panelPath = path.join(mediaDir, p.src);
              if (!fs.existsSync(panelPath)) {
                errors.push(`${label}.panels[${pi}].src not found on disk: ${panelPath}`);
              }
            }
          }
        }
      }

      if (scene.type === 'metric-card') {
        if (!scene.metric && !scene.quote) {
          errors.push(`${label} requires either "metric" or "quote" for type "metric-card"`);
        }
        if (scene.metric && typeof scene.metric.value !== 'number') {
          errors.push(`${label}.metric.value must be a number`);
        }
        if (scene.quote && (typeof scene.quote.text !== 'string' || typeof scene.quote.author !== 'string')) {
          errors.push(`${label}.quote requires string text and author`);
        }
      }

      if (scene.overlay !== undefined) {
        const ov = scene.overlay;
        if (!ov || typeof ov !== 'object' || Array.isArray(ov)) {
          errors.push(`${label}.overlay must be an object`);
        } else {
          if (ov.position !== undefined && !VALID_OVERLAY_POSITIONS.has(ov.position)) {
            errors.push(`${label}.overlay.position "${ov.position}" must be "top", "center", or "bottom"`);
          }
          if (ov.kind === 'definition-card') {
            if (typeof ov.term !== 'string' || typeof ov.definition !== 'string') {
              errors.push(`${label}.overlay (definition-card) requires string term and definition`);
            }
          } else if (ov.kind === 'chat-card') {
            if (typeof ov.author !== 'string' || typeof ov.message !== 'string') {
              errors.push(`${label}.overlay (chat-card) requires string author and message`);
            }
          } else if (ov.kind === 'notification-stack') {
            if (!Array.isArray(ov.items) || ov.items.length === 0) {
              errors.push(`${label}.overlay (notification-stack) requires non-empty items array`);
            }
          } else {
            errors.push(`${label}.overlay.kind "${ov.kind}" is invalid`);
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

      if (scene.faceBubble !== undefined) {
        const sfb = scene.faceBubble;
        if (!sfb || typeof sfb !== 'object' || Array.isArray(sfb)) {
          errors.push(`${label}.faceBubble must be an object`);
        } else {
          if (sfb.position !== undefined && !VALID_FACE_BUBBLE_POSITIONS.has(sfb.position)) {
            errors.push(`${label}.faceBubble.position "${sfb.position}" is invalid`);
          }
          if (sfb.shape !== undefined && !VALID_FACE_BUBBLE_SHAPES.has(sfb.shape)) {
            errors.push(`${label}.faceBubble.shape "${sfb.shape}" must be "circle" or "rounded"`);
          }
          if (sfb.size !== undefined && (typeof sfb.size !== 'number' || !Number.isFinite(sfb.size) || sfb.size <= 0)) {
            errors.push(`${label}.faceBubble.size must be a positive number`);
          }
        }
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
      help: {type: 'boolean', short: 'h', default: false},
    },
  });

  if (values.help) {
    console.log(`Usage: shortforge validate [options]

Options:
  --project <slug>  Target project in $MEDIA_OUTPUT_DIR/shortforge/<slug>/ (optional)
  -h, --help        Show this help`);
    process.exit(0);
  }

  const project = resolveProject(values.project);
  const result = validateTimeline(project.timelinePath, project.mediaDir, project.dir);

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
