import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {resolveProject} from './lib/project.mjs';

const DEFAULT_MODEL = 'mlx-community/chatterbox-multilingual-v3';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

function printHelp() {
  console.log(`Usage: node scripts/tts.mjs [options]

Options:
  --text <string>      Text to synthesize (mutually exclusive with --file)
  --file <path>        Path to UTF-8 text file to synthesize (mutually exclusive with --text)
  --project <slug>     Target project slug (writes into projects/<slug>/media/; default: public/)
  --name <filename>    Output filename inside mediaDir (default: vo.wav)
  --lang <code>        Language code (default: en; e.g. el for Greek)
  --speed <number>     Speech tempo multiplier 0.5–2.0 via ffmpeg atempo (default: 1.0)
  --voice <path>       Reference WAV/audio for voice cloning (auto-uses voices/default.wav if present)
  --model <repo>       HuggingFace MLX model ID (default: ${DEFAULT_MODEL})
  -h, --help           Show this help message
`);
}

function fail(msg) {
  console.error(`Error: ${msg}`);
  process.exit(1);
}

const {values} = parseArgs({
  options: {
    text: {type: 'string'},
    file: {type: 'string'},
    project: {type: 'string'},
    name: {type: 'string'},
    lang: {type: 'string'},
    speed: {type: 'string'},
    voice: {type: 'string'},
    model: {type: 'string'},
    help: {type: 'boolean', short: 'h'},
  },
  allowPositionals: false,
});

if (values.help) {
  printHelp();
  process.exit(0);
}

const hasText = values.text !== undefined;
const hasFile = values.file !== undefined;

if (hasText && hasFile) {
  fail('Pass either --text or --file, not both.');
}
if (!hasText && !hasFile) {
  fail('Either --text or --file is required. Run with --help for usage.');
}

let rawText = '';
if (hasFile) {
  const absFile = path.resolve(values.file);
  if (!fs.existsSync(absFile)) {
    fail(`Input text file not found: ${absFile}`);
  }
  rawText = fs.readFileSync(absFile, 'utf8');
} else {
  rawText = values.text ?? '';
}

const text = rawText.trim();
if (!text) {
  fail('Input text is empty after trimming.');
}

const lang = (values.lang ?? 'en').trim() || 'en';
const speed = values.speed !== undefined ? Number(values.speed) : 1.0;
if (!Number.isFinite(speed) || speed < 0.5 || speed > 2.0) {
  fail(`Invalid --speed "${values.speed}". Must be a number between 0.5 and 2.0.`);
}
const model = (values.model ?? DEFAULT_MODEL).trim() || DEFAULT_MODEL;
const outName = (values.name ?? 'vo.wav').trim() || 'vo.wav';
const project = resolveProject(values.project);

let voicePath = null;
if (values.voice !== undefined) {
  const resolvedVoice = path.resolve(values.voice);
  if (!fs.existsSync(resolvedVoice)) {
    fail(`Voice reference file not found: ${resolvedVoice}`);
  }
  voicePath = resolvedVoice;
} else {
  const defaultVoice = path.join(REPO_ROOT, 'voices', 'default.wav');
  if (fs.existsSync(defaultVoice)) {
    voicePath = defaultVoice;
  }
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shortforge-tts-'));
try {
  let refAudioPath = voicePath;
  if (!refAudioPath) {
    const fallbackRef = path.join(tmpDir, 'ref-default.wav');
    execFileSync(
      'say',
      [
        '--file-format=WAVE',
        '--data-format=LEI16@24000',
        '-o',
        fallbackRef,
        'Hello, this is a neutral voice sample for speech synthesis.',
      ],
      {stdio: 'inherit'},
    );
    refAudioPath = fallbackRef;
    console.log('Note: no --voice or voices/default.wav found; using temporary macOS say reference clip.');
  }

  const mlxArgs = [
    '--from',
    'mlx-audio',
    'mlx_audio.tts.generate',
    '--model',
    model,
    '--text',
    text,
    '--lang_code',
    lang,
    '--output_path',
    tmpDir,
    '--file_prefix',
    'tts',
    '--audio_format',
    'wav',
    '--join_audio',
    '--ref_audio',
    refAudioPath,
  ];

  execFileSync('uvx', mlxArgs, {stdio: 'inherit'});

  const files = fs.readdirSync(tmpDir).sort();
  const wavFiles = files.filter((f) => f.toLowerCase().endsWith('.wav') && f !== 'ref-default.wav');
  if (wavFiles.length === 0) {
    fail(`mlx-audio did not produce a .wav file in ${tmpDir}`);
  }

  const chosenWav = wavFiles.includes('tts.wav') ? 'tts.wav' : wavFiles[0];
  const genWavPath = path.join(tmpDir, chosenWav);

  fs.mkdirSync(project.mediaDir, {recursive: true});
  const outPath = path.join(project.mediaDir, outName);

  const ffmpegArgs = ['-y', '-i', genWavPath];
  if (speed !== 1) {
    ffmpegArgs.push('-af', `atempo=${speed}`);
  }
  ffmpegArgs.push('-c:a', 'pcm_s16le', '-ar', '48000', '-ac', '1', outPath);

  execFileSync('ffmpeg', ffmpegArgs, {stdio: 'inherit'});

  const durRaw = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', outPath],
    {encoding: 'utf8'},
  ).trim();
  const durSec = Number.parseFloat(durRaw);
  const durLabel = Number.isFinite(durSec) ? durSec.toFixed(2) : durRaw;
  const voiceLabel = voicePath ? path.basename(voicePath) : 'default';
  const speedSuffix = speed !== 1 ? ` | speed=${speed}` : '';

  console.log(`TTS OK: ${outPath} | ${durLabel}s | lang=${lang}${speedSuffix} | voice=${voiceLabel} | model=${model}`);
} finally {
  fs.rmSync(tmpDir, {recursive: true, force: true});
}
