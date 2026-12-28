import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';

const USAGE = `Usage: shortforge master-audio --video <in> --out <out> [options]

Options:
  --video <path>         Input rendered MP4 (required)
  --out <path>           Output mastered MP4 (required)
  --music <path>         Background music file (optional)
  --voiceover <path>     Voiceover file (optional)
  --duration <sec>       Target duration in seconds (defaults to video duration)
  --music-volume <n>     Music volume multiplier (default: 0.85)
  --vo-volume <n>        Voiceover volume multiplier (default: 1)
  --fade-out <sec>       Music fade-out duration in seconds (default: 1.2)
  --lufs <n>             Target integrated loudness in LUFS (default: -14)
  -h, --help             Show this help
`;

function probeDurationSec(filePath) {
  const res = spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', filePath],
    {encoding: 'utf8'},
  );
  if (res.status !== 0) {
    throw new Error(`ffprobe failed on ${filePath}: ${res.stderr}`);
  }
  const dur = Number(res.stdout.trim());
  if (!Number.isFinite(dur) || dur <= 0) {
    throw new Error(`Invalid duration probed from ${filePath}: ${res.stdout}`);
  }
  return dur;
}

export function measureLoudness(filePath) {
  const res = spawnSync(
    'ffmpeg',
    ['-i', filePath, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'],
    {encoding: 'utf8'},
  );
  const stderr = res.stderr ?? '';
  const match = stderr.match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]);
    const val = Number(parsed.input_i);
    return Number.isFinite(val) ? val : null;
  } catch {
    return null;
  }
}

export function masterAudio({
  videoPath,
  outPath,
  musicPath,
  musicVolume = 0.85,
  voiceoverPath,
  voiceoverVolume = 1,
  durationSec,
  fadeOutSec = 1.2,
  targetLufs = -14,
}) {
  if (!musicPath && !voiceoverPath) {
    throw new Error('masterAudio requires at least one of musicPath or voiceoverPath');
  }

  const dur = durationSec ?? probeDurationSec(videoPath);
  const fadeDur = Math.min(fadeOutSec, dur * 0.4);
  const fadeStart = Math.max(0, dur - fadeDur);

  const args = ['-y', '-i', videoPath];
  let filterComplex;

  if (voiceoverPath && musicPath) {
    args.push('-i', voiceoverPath, '-stream_loop', '-1', '-i', musicPath);
    filterComplex = [
      `[1:a]aformat=sample_rates=48000:channel_layouts=stereo,highpass=f=80,acompressor=threshold=-20dB:ratio=3:attack=10:release=120,volume=${voiceoverVolume},apad=whole_dur=${dur},atrim=0:${dur},asetpts=PTS-STARTPTS,asplit=2[vo_mix][vo_sc]`,
      `[2:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:${dur},asetpts=PTS-STARTPTS,volume=${musicVolume},afade=t=out:st=${fadeStart}:d=${fadeDur}[bg]`,
      `[bg][vo_sc]sidechaincompress=threshold=0.03:ratio=8:attack=25:release=300:makeup=1[bg_ducked]`,
      `[vo_mix][bg_ducked]amix=inputs=2:duration=first:dropout_transition=2:normalize=0,loudnorm=I=${targetLufs}:TP=-1.5:LRA=11[outa]`,
    ].join(';');
  } else if (voiceoverPath) {
    args.push('-i', voiceoverPath);
    filterComplex = `[1:a]aformat=sample_rates=48000:channel_layouts=stereo,highpass=f=80,acompressor=threshold=-20dB:ratio=3:attack=10:release=120,volume=${voiceoverVolume},apad=whole_dur=${dur},atrim=0:${dur},asetpts=PTS-STARTPTS,loudnorm=I=${targetLufs}:TP=-1.5:LRA=11[outa]`;
  } else {
    args.push('-stream_loop', '-1', '-i', musicPath);
    filterComplex = `[1:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:${dur},asetpts=PTS-STARTPTS,volume=${musicVolume},afade=t=out:st=${fadeStart}:d=${fadeDur},loudnorm=I=${targetLufs}:TP=-1.5:LRA=11[outa]`;
  }

  args.push(
    '-filter_complex',
    filterComplex,
    '-map',
    '0:v:0',
    '-map',
    '[outa]',
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-ar',
    '48000',
    '-shortest',
    '-movflags',
    '+faststart',
    outPath,
  );

  const res = spawnSync('ffmpeg', args, {encoding: 'utf8'});
  if (res.status !== 0) {
    throw new Error(`ffmpeg audio mastering failed:\n${res.stderr}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const {values} = parseArgs({
    options: {
      video: {type: 'string'},
      out: {type: 'string'},
      music: {type: 'string'},
      voiceover: {type: 'string'},
      duration: {type: 'string'},
      'music-volume': {type: 'string', default: '0.85'},
      'vo-volume': {type: 'string', default: '1'},
      'fade-out': {type: 'string', default: '1.2'},
      lufs: {type: 'string', default: '-14'},
      help: {type: 'boolean', short: 'h', default: false},
    },
  });

  if (values.help) {
    console.log(USAGE);
    process.exit(0);
  }

  if (!values.video || !values.out) {
    console.error('master-audio requires --video <in> and --out <out>\n');
    console.error(USAGE);
    process.exit(1);
  }

  masterAudio({
    videoPath: values.video,
    outPath: values.out,
    musicPath: values.music,
    musicVolume: Number(values['music-volume']),
    voiceoverPath: values.voiceover,
    voiceoverVolume: Number(values['vo-volume']),
    durationSec: values.duration !== undefined ? Number(values.duration) : undefined,
    fadeOutSec: Number(values['fade-out']),
    targetLufs: Number(values.lufs),
  });

  const measured = measureLoudness(values.out);
  const lufsLabel = measured !== null ? ` | ${measured.toFixed(1)} LUFS` : '';
  console.log(`MASTER OK: ${values.out}${lufsLabel}`);
}
