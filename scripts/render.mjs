import {spawnSync} from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {prepareHyperframeBeats} from './lib/hyperframes.mjs';
import {CHROME_EXECUTABLE, REMOTION_BIN, REPO_ROOT, resolveDimensions, resolveProject} from './lib/project.mjs';
import {computeBeatGroups, computeSceneRanges} from './lib/timeline-frames.mjs';
import {masterAudio, measureLoudness} from './master-audio.mjs';
import {validateTimeline} from './validate-timeline.mjs';

const {values} = parseArgs({
  options: {
    project: {type: 'string'},
    out: {type: 'string'},
    crf: {type: 'string', default: '18'},
    scene: {type: 'string'},
    frames: {type: 'string'},
    cached: {type: 'boolean', default: false},
    'skip-qa': {type: 'boolean', default: false},
    'no-master': {type: 'boolean', default: false},
    help: {type: 'boolean', short: 'h', default: false},
  },
});

if (values.help) {
  console.log(`Usage: shortforge render [options]

Options:
  --project <slug>      Target project in $MEDIA_OUTPUT_DIR/<slug>/ (optional)
  --out <path>          Output MP4 path (default: $MEDIA_OUTPUT_DIR/<slug>/<name>.mp4)
  --crf <n>             H.264 CRF quality (default: 18)
  --scene <id>          Render only a single scene by ID (skips mastering & full QA)
  --frames <start-end>  Render only a frame range (skips mastering & full QA)
  --cached              Cache and reuse unchanged beat groups via ffmpeg concat
  --no-master           Skip ffmpeg audio mastering pass
  --skip-qa             Skip ffprobe and contact-sheet QA checks
  -h, --help            Show this help`);
  process.exit(0);
}

if (values.scene && values.frames) {
  console.error('Pass either --scene or --frames, not both.');
  process.exit(1);
}

if (values.cached && (values.scene || values.frames)) {
  console.error('--cached cannot be combined with --scene or --frames.');
  process.exit(1);
}

function fileStatKey(mediaDir, relPath) {
  if (!relPath) return null;
  const full = path.join(mediaDir, relPath);
  if (!fs.existsSync(full)) return {relPath, missing: true};
  const st = fs.statSync(full);
  return {relPath, size: st.size, mtimeMs: st.mtimeMs};
}

function computeGroupHash(timeline, group, mediaDir) {
  const hash = crypto.createHash('sha256');
  const dims = resolveDimensions(timeline);
  const mediaKeys = [];

  if (timeline.brandLogo?.src) mediaKeys.push(fileStatKey(mediaDir, timeline.brandLogo.src));
  if (timeline.faceBubble?.src) mediaKeys.push(fileStatKey(mediaDir, timeline.faceBubble.src));
  if (timeline.captions?.src) mediaKeys.push(fileStatKey(mediaDir, timeline.captions.src));

  for (const scene of group.scenes) {
    if (scene.src) mediaKeys.push(fileStatKey(mediaDir, scene.src));
    if (Array.isArray(scene.panels)) {
      for (const p of scene.panels) {
        if (p?.src) mediaKeys.push(fileStatKey(mediaDir, p.src));
      }
    }
  }

  hash.update(
    JSON.stringify({
      crf: values.crf,
      fps: timeline.fps,
      width: dims.width,
      height: dims.height,
      theme: timeline.theme ?? null,
      brandLogo: timeline.brandLogo ?? null,
      faceBubble: timeline.faceBubble ?? null,
      captions: timeline.captions
        ? {...timeline.captions, words: timeline.captions.words?.length ?? 0}
        : null,
      scenes: group.scenes,
      media: mediaKeys,
    }),
  );
  return hash.digest('hex').slice(0, 12);
}

const project = resolveProject(values.project);
const validation = validateTimeline(project.timelinePath, project.mediaDir, project.dir);
if (!validation.ok) {
  console.error(`Validation failed for ${project.timelinePath}:`);
  for (const err of validation.errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

const {summary} = validation;
const timeline = prepareHyperframeBeats(validation.timeline, project);
const isPartial = Boolean(values.scene || values.frames);

let frameRangeArg = null;
let outFile = values.out ? path.resolve(values.out) : project.defaultOutFile;
const slugBase = project.slug.split('/').pop();

if (values.scene) {
  const ranges = computeSceneRanges(timeline);
  const match = ranges.scenes.find((s) => s.id === values.scene);
  if (!match) {
    const validIds = ranges.scenes.map((s) => s.id).join(', ');
    console.error(`Scene "${values.scene}" not found. Available scenes: ${validIds}`);
    process.exit(1);
  }
  frameRangeArg = `${match.startFrame}-${match.endFrame}`;
  if (!values.out) {
    outFile = path.join(project.outDir, `${slugBase}-scene-${match.id}.mp4`);
  }
  console.log(`[render] scene "${match.id}" frames ${frameRangeArg} -> ${outFile}`);
} else if (values.frames) {
  const m = /^(\d+)-(\d+)$/.exec(values.frames.trim());
  if (!m) {
    console.error(`Invalid --frames value "${values.frames}". Expected "<start>-<end>" (e.g. 0-89).`);
    process.exit(1);
  }
  const start = Number(m[1]);
  const end = Number(m[2]);
  if (start > end) {
    console.error(`Invalid --frames range: start (${start}) must be <= end (${end}).`);
    process.exit(1);
  }
  frameRangeArg = `${start}-${end}`;
  if (!values.out) {
    outFile = path.join(project.outDir, `${slugBase}-frames-${frameRangeArg}.mp4`);
  }
  console.log(`[render] frames ${frameRangeArg} -> ${outFile}`);
}

fs.mkdirSync(path.dirname(outFile), {recursive: true});
fs.mkdirSync(project.outDir, {recursive: true});

const tmpPropsPath = path.join(os.tmpdir(), `shortforge-props-${slugBase}-${process.pid}.json`);
fs.writeFileSync(tmpPropsPath, JSON.stringify({timeline}), 'utf8');

const shouldMaster =
  !isPartial && !values['no-master'] && Boolean(timeline.audio?.src || timeline.voiceover?.src);
const rawRenderOut = shouldMaster
  ? path.join(project.outDir, `.${slugBase}-raw-${process.pid}.mp4`)
  : outFile;

function renderRangeTo(destPath, range) {
  const renderArgs = [
    'render',
    'src/index.ts',
    'ShortVideo',
    destPath,
    '--codec=h264',
    `--crf=${values.crf}`,
    `--public-dir=${project.mediaDir}`,
    `--props=${tmpPropsPath}`,
    `--browser-executable=${CHROME_EXECUTABLE}`,
  ];
  if (range) {
    renderArgs.push(`--frames=${range}`);
  }
  const renderRes = spawnSync(REMOTION_BIN, renderArgs, {cwd: REPO_ROOT, stdio: 'inherit'});
  if (renderRes.status !== 0) {
    process.exit(renderRes.status ?? 1);
  }
}

const concatListPath = path.join(os.tmpdir(), `shortforge-concat-${slugBase}-${process.pid}.txt`);

try {
  if (values.cached) {
    const groups = computeBeatGroups(timeline);
    const beatCacheDir = path.join(project.cacheDir, 'beats');
    fs.mkdirSync(beatCacheDir, {recursive: true});

    const cachedFiles = [];
    for (const group of groups) {
      const hash = computeGroupHash(timeline, group, project.mediaDir);
      const safeId = group.id.replace(/[^a-zA-Z0-9-_]/g, '_');
      const cacheFile = path.join(beatCacheDir, `${safeId}-${hash}.mp4`);
      if (fs.existsSync(cacheFile) && fs.statSync(cacheFile).size > 0) {
        console.log(`[beat-cache] hit: ${group.id} (frames ${group.startFrame}-${group.endFrame})`);
      } else {
        console.log(`[beat-cache] render: ${group.id} (frames ${group.startFrame}-${group.endFrame})`);
        renderRangeTo(cacheFile, `${group.startFrame}-${group.endFrame}`);
      }
      cachedFiles.push(cacheFile);
    }

    const listBody = cachedFiles
      .map((f) => `file '${f.replace(/'/g, `'\\''`)}'`)
      .join('\n') + '\n';
    fs.writeFileSync(concatListPath, listBody, 'utf8');

    const concatRes = spawnSync(
      'ffmpeg',
      ['-v', 'error', '-f', 'concat', '-safe', '0', '-i', concatListPath, '-c', 'copy', '-y', rawRenderOut],
      {encoding: 'utf8'},
    );
    if (concatRes.status !== 0) {
      console.error('ffmpeg concat failed:', concatRes.stderr);
      process.exit(concatRes.status ?? 1);
    }
  } else {
    renderRangeTo(rawRenderOut, frameRangeArg);
  }

  if (shouldMaster) {
    masterAudio({
      videoPath: rawRenderOut,
      outPath: outFile,
      musicPath: timeline.audio?.src ? path.join(project.mediaDir, timeline.audio.src) : undefined,
      musicVolume: timeline.audio?.volume ?? 0.85,
      voiceoverPath: timeline.voiceover?.src ? path.join(project.mediaDir, timeline.voiceover.src) : undefined,
      voiceoverVolume: timeline.voiceover?.volume ?? 1,
      durationSec: summary.frames / timeline.fps,
      fadeOutSec: timeline.audio?.fadeOutSec ?? 1.2,
      targetLufs: -14,
    });
  }
} finally {
  fs.rmSync(tmpPropsPath, {force: true});
  fs.rmSync(concatListPath, {force: true});
  if (shouldMaster) {
    fs.rmSync(rawRenderOut, {force: true});
  }
}

if (isPartial || values['skip-qa']) {
  process.exit(0);
}

const probeRes = spawnSync(
  'ffprobe',
  ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', outFile],
  {encoding: 'utf8'},
);
if (probeRes.status !== 0) {
  console.error('ffprobe QA failed:', probeRes.stderr);
  process.exit(probeRes.status ?? 1);
}

const probe = JSON.parse(probeRes.stdout);
const videoStream = (probe.streams ?? []).find((s) => s.codec_type === 'video');
if (!videoStream || videoStream.codec_name !== 'h264') {
  console.error(`QA failed: expected h264 video stream, got ${videoStream?.codec_name ?? 'none'}`);
  process.exit(1);
}

const expected = resolveDimensions(timeline);
if (videoStream.width !== expected.width || videoStream.height !== expected.height) {
  console.error(
    `QA failed: expected ${expected.width}x${expected.height}, got ${videoStream.width}x${videoStream.height}`,
  );
  process.exit(1);
}

const expectedDuration = summary.frames / timeline.fps;
const actualDuration = Number(probe.format?.duration ?? 0);
if (Math.abs(actualDuration - expectedDuration) > 0.5) {
  console.error(
    `QA failed: expected duration ~${expectedDuration.toFixed(2)}s, got ${actualDuration.toFixed(2)}s`,
  );
  process.exit(1);
}

const nbFrames = Number(videoStream.nb_frames || summary.frames);
const indices = Array.from({length: 6}, (_, idx) =>
  Math.min(nbFrames - 1, Math.floor(((idx + 0.5) * nbFrames) / 6)),
);
const uniqueIndices = [...new Set(indices)];
const selectExpr = uniqueIndices.map((n) => `eq(n,${n})`).join('+');
const qaSheetPath = path.join(project.outDir, `${slugBase}-qa-sheet.jpg`);

const ffmpegRes = spawnSync(
  'ffmpeg',
  [
    '-v',
    'error',
    '-i',
    outFile,
    '-vf',
    `select='${selectExpr}',scale=360:-1,tile=3x2`,
    '-frames:v',
    '1',
    '-fps_mode',
    'vfr',
    '-update',
    '1',
    '-y',
    qaSheetPath,
  ],
  {encoding: 'utf8'},
);
if (ffmpegRes.status !== 0) {
  console.error('ffmpeg QA contact sheet failed:', ffmpegRes.stderr);
  process.exit(ffmpegRes.status ?? 1);
}

const loudness = shouldMaster ? measureLoudness(outFile) : null;
const loudnessNote = loudness ? ` | loudness=${loudness.input_i} LUFS` : '';
console.log(
  `QA OK: ${outFile} (${videoStream.width}x${videoStream.height}, ${actualDuration.toFixed(2)}s${loudnessNote})`,
);
console.log(`QA sheet: ${qaSheetPath}`);
