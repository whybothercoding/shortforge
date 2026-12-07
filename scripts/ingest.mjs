import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {resolveProject} from './lib/project.mjs';

const USAGE = `Usage: node scripts/ingest.mjs <screen|youtube|web|audio> [options]

Subcommands:
  screen   Normalize screen recording to 30fps H.264/AAC
           --input <path> (required) [--project <slug>] [--name <file>]
           [--fps <n>] [--start <ts>] [--end <ts>] [--no-audio]

  youtube  Download/slice YouTube B-roll and normalize to H.264/AAC
           --url <url> (required) [--section <*start-end>] [--project <slug>]
           [--name <file>] [--fps <n>]

  web      Capture high-DPI web/GitHub screenshot via playwright-cli
           --url <url> (required) [--project <slug>] [--name <file>]
           [--width <px>] [--height <px>] [--viewport-only]

  audio    Prepare voiceover or music (AAC .m4a or 48kHz PCM .wav)
           --input <path> (required) [--project <slug>] [--name <file>]
           [--start <ts>] [--end <ts>]
`;

function runTool(cmd, args) {
  const res = spawnSync(cmd, args, {stdio: 'inherit'});
  if (res.error) {
    console.error(`Failed to run ${cmd}: ${res.error.message}`);
    process.exit(1);
  }
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

function normalizeVideo(inputPath, outPath, {fps = '30', start, end, noAudio = false}) {
  const args = ['-y'];
  if (start !== undefined) args.push('-ss', String(start));
  if (end !== undefined) args.push('-to', String(end));
  args.push(
    '-i',
    inputPath,
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-r',
    String(fps),
    '-crf',
    '18',
    '-movflags',
    '+faststart',
    '-vf',
    'scale=trunc(iw/2)*2:trunc(ih/2)*2',
  );
  if (noAudio) {
    args.push('-an');
  } else {
    args.push('-c:a', 'aac', '-b:a', '192k', '-ar', '48000');
  }
  args.push(outPath);
  runTool('ffmpeg', args);
}

function probeAndReport(outPath) {
  const res = spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', outPath],
    {encoding: 'utf8'},
  );
  if (res.status !== 0) {
    console.error(`ffprobe failed on ${outPath}: ${res.stderr}`);
    process.exit(res.status ?? 1);
  }

  const probe = JSON.parse(res.stdout);
  const video = (probe.streams ?? []).find((s) => s.codec_type === 'video');
  const audio = (probe.streams ?? []).find((s) => s.codec_type === 'audio');
  const sizeBytes = fs.statSync(outPath).size;
  const sizeLabel =
    sizeBytes >= 1024 * 1024
      ? `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB`
      : `${(sizeBytes / 1024).toFixed(1)} KB`;

  const parts = [];
  if (video) parts.push(`${video.codec_name} ${video.width}x${video.height}`);
  if (audio) parts.push(`${audio.codec_name} ${audio.sample_rate}Hz`);
  if (probe.format?.duration && Number(probe.format.duration) > 0) {
    parts.push(`${Number(probe.format.duration).toFixed(2)}s`);
  }

  console.log(`INGEST OK: ${outPath} (${sizeLabel}) | ${parts.join(' | ')}`);
}

const rawArgs = process.argv.slice(2);
if (rawArgs.length === 0 || rawArgs[0] === '--help' || rawArgs[0] === '-h') {
  console.log(USAGE);
  process.exit(0);
}

const subcommand = rawArgs[0];
const subArgs = rawArgs.slice(1);

if (subArgs.includes('--help') || subArgs.includes('-h')) {
  console.log(USAGE);
  process.exit(0);
}

if (subcommand === 'screen') {
  const {values} = parseArgs({
    args: subArgs,
    options: {
      project: {type: 'string'},
      input: {type: 'string'},
      name: {type: 'string'},
      fps: {type: 'string', default: '30'},
      start: {type: 'string'},
      end: {type: 'string'},
      'no-audio': {type: 'boolean', default: false},
    },
  });

  if (!values.input) {
    console.error('screen requires --input <path>');
    process.exit(1);
  }

  const project = resolveProject(values.project);
  fs.mkdirSync(project.mediaDir, {recursive: true});
  const fileName = values.name ?? `${path.basename(values.input, path.extname(values.input))}.mp4`;
  const outPath = path.join(project.mediaDir, fileName);

  normalizeVideo(values.input, outPath, {
    fps: values.fps,
    start: values.start,
    end: values.end,
    noAudio: values['no-audio'],
  });
  probeAndReport(outPath);
} else if (subcommand === 'youtube') {
  const {values} = parseArgs({
    args: subArgs,
    options: {
      project: {type: 'string'},
      url: {type: 'string'},
      section: {type: 'string'},
      name: {type: 'string', default: 'yt-clip.mp4'},
      fps: {type: 'string', default: '30'},
    },
  });

  if (!values.url) {
    console.error('youtube requires --url <url>');
    process.exit(1);
  }

  const project = resolveProject(values.project);
  fs.mkdirSync(project.mediaDir, {recursive: true});
  const outPath = path.join(project.mediaDir, values.name);
  const tmpRaw = path.join(os.tmpdir(), `shortforge-yt-${process.pid}.mp4`);

  try {
    const ytArgs = [
      '-f',
      'bestvideo[ext=mp4][height<=1080]+bestaudio[ext=m4a]/best[ext=mp4]/best',
      '--merge-output-format',
      'mp4',
      '-o',
      tmpRaw,
    ];
    if (values.section) {
      ytArgs.push('--download-sections', values.section, '--force-keyframes-at-cuts');
    }
    ytArgs.push(values.url);
    runTool('yt-dlp', ytArgs);
    normalizeVideo(tmpRaw, outPath, {fps: values.fps});
  } finally {
    fs.rmSync(tmpRaw, {force: true});
  }
  probeAndReport(outPath);
} else if (subcommand === 'web') {
  const {values} = parseArgs({
    args: subArgs,
    options: {
      project: {type: 'string'},
      url: {type: 'string'},
      name: {type: 'string', default: 'web-capture.png'},
      width: {type: 'string', default: '1280'},
      height: {type: 'string', default: '900'},
      'viewport-only': {type: 'boolean', default: false},
    },
  });

  if (!values.url) {
    console.error('web requires --url <url>');
    process.exit(1);
  }

  const project = resolveProject(values.project);
  fs.mkdirSync(project.mediaDir, {recursive: true});
  const outPath = path.join(project.mediaDir, values.name);
  const absOutPath = path.resolve(outPath);
  const session = `shortforge-${process.pid}`;

  try {
    runTool('playwright-cli', [`-s=${session}`, 'open', values.url]);
    runTool('playwright-cli', [`-s=${session}`, 'resize', String(values.width), String(values.height)]);
    const shotArgs = [`-s=${session}`, 'screenshot', '--filename', absOutPath, '--hires'];
    if (!values['viewport-only']) {
      shotArgs.push('--full-page');
    }
    runTool('playwright-cli', shotArgs);
  } finally {
    spawnSync('playwright-cli', [`-s=${session}`, 'close'], {stdio: 'ignore'});
  }
  probeAndReport(outPath);
} else if (subcommand === 'audio') {
  const {values} = parseArgs({
    args: subArgs,
    options: {
      project: {type: 'string'},
      input: {type: 'string'},
      name: {type: 'string'},
      start: {type: 'string'},
      end: {type: 'string'},
    },
  });

  if (!values.input) {
    console.error('audio requires --input <path>');
    process.exit(1);
  }

  const project = resolveProject(values.project);
  fs.mkdirSync(project.mediaDir, {recursive: true});
  const fileName = values.name ?? `${path.basename(values.input, path.extname(values.input))}.m4a`;
  const outPath = path.join(project.mediaDir, fileName);

  const args = ['-y'];
  if (values.start !== undefined) args.push('-ss', String(values.start));
  if (values.end !== undefined) args.push('-to', String(values.end));
  args.push('-i', values.input, '-vn');
  if (fileName.toLowerCase().endsWith('.wav')) {
    args.push('-c:a', 'pcm_s16le', '-ar', '48000');
  } else {
    args.push('-c:a', 'aac', '-b:a', '192k', '-ar', '48000');
  }
  args.push(outPath);

  runTool('ffmpeg', args);
  probeAndReport(outPath);
} else {
  console.error(`Unknown subcommand "${subcommand}".\n`);
  console.error(USAGE);
  process.exit(1);
}
