import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {CHROME_EXECUTABLE, REMOTION_BIN, REPO_ROOT, resolveDimensions, resolveProject} from './lib/project.mjs';
import {masterAudio, measureLoudness} from './master-audio.mjs';
import {validateTimeline} from './validate-timeline.mjs';

const {values} = parseArgs({
  options: {
    project: {type: 'string'},
    out: {type: 'string'},
    crf: {type: 'string', default: '18'},
    'skip-qa': {type: 'boolean', default: false},
    'no-master': {type: 'boolean', default: false},
    help: {type: 'boolean', short: 'h', default: false},
  },
});

if (values.help) {
  console.log(`Usage: shortforge render [options]

Options:
  --project <slug>  Target project in projects/<slug>/ (optional)
  --out <path>      Output MP4 path (default: out/<slug>.mp4)
  --crf <n>         H.264 CRF quality (default: 18)
  --no-master       Skip ffmpeg audio mastering pass
  --skip-qa         Skip ffprobe and contact-sheet QA checks
  -h, --help        Show this help`);
  process.exit(0);
}

const project = resolveProject(values.project);
const outFile = values.out ? path.resolve(values.out) : project.defaultOutFile;

const validation = validateTimeline(project.timelinePath, project.mediaDir);
if (!validation.ok) {
  console.error(`Validation failed for ${project.timelinePath}:`);
  for (const err of validation.errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

const {timeline, summary} = validation;
fs.mkdirSync(path.dirname(outFile), {recursive: true});
fs.mkdirSync(project.outDir, {recursive: true});

const tmpPropsPath = path.join(os.tmpdir(), `shortforge-props-${project.slug}-${process.pid}.json`);
fs.writeFileSync(tmpPropsPath, JSON.stringify({timeline}), 'utf8');

const shouldMaster = !values['no-master'] && Boolean(timeline.audio?.src || timeline.voiceover?.src);
const rawRenderOut = shouldMaster
  ? path.join(project.outDir, `.${project.slug}-raw-${process.pid}.mp4`)
  : outFile;

try {
  const renderArgs = [
    'render',
    'src/index.ts',
    'ShortVideo',
    rawRenderOut,
    '--codec=h264',
    `--crf=${values.crf}`,
    `--public-dir=${project.mediaDir}`,
    `--props=${tmpPropsPath}`,
    `--browser-executable=${CHROME_EXECUTABLE}`,
  ];

  const renderRes = spawnSync(REMOTION_BIN, renderArgs, {cwd: REPO_ROOT, stdio: 'inherit'});
  if (renderRes.status !== 0) {
    process.exit(renderRes.status ?? 1);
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
  if (shouldMaster) {
    fs.rmSync(rawRenderOut, {force: true});
  }
}

if (values['skip-qa']) {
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
const qaSheetPath = path.join(project.outDir, `${project.slug}-qa-sheet.jpg`);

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

const hasAudio = (probe.streams ?? []).some((s) => s.codec_type === 'audio');
const lufs = hasAudio ? measureLoudness(outFile) : null;
const lufsLabel = lufs !== null ? ` | ${lufs.toFixed(1)} LUFS` : '';

const sizeMb = (fs.statSync(outFile).size / (1024 * 1024)).toFixed(2);
console.log(
  `QA PASS: ${outFile} (${sizeMb} MB) | ${videoStream.codec_name} ${videoStream.width}x${videoStream.height} | ${actualDuration.toFixed(2)}s (expected ${expectedDuration.toFixed(2)}s)${lufsLabel} | sheet: ${qaSheetPath}`,
);
