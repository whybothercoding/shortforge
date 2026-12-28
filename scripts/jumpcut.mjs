import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {resolveProject} from './lib/project.mjs';

const USAGE = `Usage: node scripts/jumpcut.mjs --input <video> [options]

Options:
  --input <path>        Input talking-head video (required)
  --project <slug>      Target project in $MEDIA_OUTPUT_DIR/shortforge/<slug>/ (optional)
  --name <filename>     Output filename in mediaDir (default: <basename>-cut.mp4)
  --noise <dB>          Silence threshold (default: -35dB)
  --min-silence <sec>   Minimum silence duration in seconds (default: 0.55)
  --pad <sec>           Padding around kept speech segments (default: 0.12)
  --fps <n>             Output frame rate (default: 30)
  --dry-run             Print planned cuts without encoding
  --help                Show this help
`;

const {values} = parseArgs({
  options: {
    input: {type: 'string'},
    project: {type: 'string'},
    name: {type: 'string'},
    noise: {type: 'string', default: '-35dB'},
    'min-silence': {type: 'string', default: '0.55'},
    pad: {type: 'string', default: '0.12'},
    fps: {type: 'string', default: '30'},
    'dry-run': {type: 'boolean', default: false},
    help: {type: 'boolean', default: false},
  },
});

if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

if (!values.input) {
  console.error('jumpcut requires --input <video>\n');
  console.error(USAGE);
  process.exit(1);
}

const absInput = path.resolve(values.input);
if (!fs.existsSync(absInput)) {
  console.error(`Input file not found: ${absInput}`);
  process.exit(1);
}

const minSilence = Number(values['min-silence']);
const pad = Number(values.pad);
const fps = Number(values.fps);

const probeIn = spawnSync(
  'ffprobe',
  ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', absInput],
  {encoding: 'utf8'},
);
if (probeIn.status !== 0) {
  console.error(`ffprobe failed on ${absInput}: ${probeIn.stderr}`);
  process.exit(probeIn.status ?? 1);
}

const inInfo = JSON.parse(probeIn.stdout);
const hasVideo = (inInfo.streams ?? []).some((s) => s.codec_type === 'video');
const hasAudio = (inInfo.streams ?? []).some((s) => s.codec_type === 'audio');
if (!hasVideo || !hasAudio) {
  console.error(`Input must contain both video and audio streams (video=${hasVideo}, audio=${hasAudio})`);
  process.exit(1);
}

const duration = Number(inInfo.format?.duration ?? 0);
if (!Number.isFinite(duration) || duration <= 0) {
  console.error(`Could not determine input duration for ${absInput}`);
  process.exit(1);
}

const silRes = spawnSync(
  'ffmpeg',
  ['-i', absInput, '-af', `silencedetect=noise=${values.noise}:d=${minSilence}`, '-f', 'null', '-'],
  {encoding: 'utf8'},
);

const silences = [];
let pendingStart = null;
for (const line of (silRes.stderr ?? '').split('\n')) {
  const startMatch = line.match(/silence_start:\s*([0-9.]+)/);
  if (startMatch) {
    pendingStart = Number(startMatch[1]);
    continue;
  }
  const endMatch = line.match(/silence_end:\s*([0-9.]+)/);
  if (endMatch) {
    const end = Number(endMatch[1]);
    const start = pendingStart ?? Math.max(0, end - minSilence);
    silences.push({start, end: Math.min(duration, end)});
    pendingStart = null;
  }
}
if (pendingStart !== null && pendingStart < duration) {
  silences.push({start: pendingStart, end: duration});
}

// Invert silences into speech segments
const rawKeep = [];
let cursor = 0;
for (const s of silences) {
  if (s.start > cursor) {
    rawKeep.push({start: cursor, end: s.start});
  }
  cursor = Math.max(cursor, s.end);
}
if (cursor < duration) {
  rawKeep.push({start: cursor, end: duration});
}

// Pad, merge overlaps/near-adjacent (< 0.05s), and drop tiny blips (< 0.08s)
const padded = rawKeep
  .map((seg) => ({
    start: Math.max(0, seg.start - pad),
    end: Math.min(duration, seg.end + pad),
  }))
  .sort((a, b) => a.start - b.start);

const merged = [];
for (const seg of padded) {
  const prev = merged[merged.length - 1];
  if (prev && seg.start - prev.end < 0.05) {
    prev.end = Math.max(prev.end, seg.end);
  } else {
    merged.push({...seg});
  }
}

const keep = merged.filter((seg) => seg.end - seg.start >= 0.08);
const keptDuration = keep.reduce((acc, s) => acc + (s.end - s.start), 0);
const savedSec = Math.max(0, duration - keptDuration);
const pctRemoved = ((savedSec / duration) * 100).toFixed(1);

if (values['dry-run']) {
  console.log(
    `DRY RUN: ${duration.toFixed(2)}s -> ${keptDuration.toFixed(2)}s (-${savedSec.toFixed(2)}s, ${pctRemoved}% removed, ${keep.length} segment(s))`,
  );
  for (let i = 0; i < keep.length; i++) {
    const s = keep[i];
    console.log(`  [${i}] ${s.start.toFixed(3)}s -> ${s.end.toFixed(3)}s (${(s.end - s.start).toFixed(2)}s)`);
  }
  process.exit(0);
}

if (keep.length === 0) {
  console.error('No speech segments remained after silence removal.');
  process.exit(1);
}

const project = resolveProject(values.project);
fs.mkdirSync(project.mediaDir, {recursive: true});
const defaultName = `${path.basename(values.input, path.extname(values.input))}-cut.mp4`;
const outPath = path.join(project.mediaDir, values.name ?? defaultName);

const isFullPassthrough =
  silences.length === 0 || (keep.length === 1 && keep[0].start <= 0.02 && keep[0].end >= duration - 0.02);

if (isFullPassthrough) {
  const normRes = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-i',
      absInput,
      '-vf',
      'scale=trunc(iw/2)*2:trunc(ih/2)*2',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-r',
      String(fps),
      '-crf',
      '18',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-ar',
      '48000',
      '-movflags',
      '+faststart',
      outPath,
    ],
    {encoding: 'utf8'},
  );
  if (normRes.status !== 0) {
    console.error(`ffmpeg normalize failed:\n${normRes.stderr}`);
    process.exit(normRes.status ?? 1);
  }
} else {
  const lines = [];
  const concatInputs = [];
  for (let i = 0; i < keep.length; i++) {
    const {start, end} = keep[i];
    lines.push(`[0:v]trim=start=${start.toFixed(4)}:end=${end.toFixed(4)},setpts=PTS-STARTPTS[v${i}];`);
    lines.push(`[0:a]atrim=start=${start.toFixed(4)}:end=${end.toFixed(4)},asetpts=PTS-STARTPTS[a${i}];`);
    concatInputs.push(`[v${i}][a${i}]`);
  }
  lines.push(
    `${concatInputs.join('')}concat=n=${keep.length}:v=1:a=1[vcat][aout];[vcat]scale=trunc(iw/2)*2:trunc(ih/2)*2[vout]`,
  );

  const tmpScript = path.join(os.tmpdir(), `shortforge-jumpcut-${process.pid}.txt`);
  fs.writeFileSync(tmpScript, lines.join('\n'), 'utf8');

  try {
    const cutRes = spawnSync(
      'ffmpeg',
      [
        '-y',
        '-i',
        absInput,
        '-/filter_complex',
        tmpScript,
        '-map',
        '[vout]',
        '-map',
        '[aout]',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-r',
        String(fps),
        '-crf',
        '18',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-ar',
        '48000',
        '-movflags',
        '+faststart',
        outPath,
      ],
      {encoding: 'utf8'},
    );
    if (cutRes.status !== 0) {
      console.error(`ffmpeg jumpcut failed:\n${cutRes.stderr}`);
      process.exit(cutRes.status ?? 1);
    }
  } finally {
    fs.rmSync(tmpScript, {force: true});
  }
}

const probeOut = spawnSync(
  'ffprobe',
  ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', outPath],
  {encoding: 'utf8'},
);
if (probeOut.status !== 0) {
  console.error(`ffprobe failed on output ${outPath}: ${probeOut.stderr}`);
  process.exit(probeOut.status ?? 1);
}

const outInfo = JSON.parse(probeOut.stdout);
const outVideo = (outInfo.streams ?? []).find((s) => s.codec_type === 'video');
const newSec = Number(outInfo.format?.duration ?? keptDuration);
const actualSaved = Math.max(0, duration - newSec);

if (isFullPassthrough) {
  console.log(
    `JUMPCUT OK: ${outPath} | ${duration.toFixed(2)}s -> ${newSec.toFixed(2)}s (0 silences removed, ${keep.length} segment kept) | ${outVideo?.codec_name ?? 'h264'} ${outVideo?.width}x${outVideo?.height}`,
  );
} else {
  console.log(
    `JUMPCUT OK: ${outPath} | ${duration.toFixed(2)}s -> ${newSec.toFixed(2)}s (-${actualSaved.toFixed(2)}s, ${keep.length} segments kept) | ${outVideo?.codec_name ?? 'h264'} ${outVideo?.width}x${outVideo?.height}`,
  );
}
