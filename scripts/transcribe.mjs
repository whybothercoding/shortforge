import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {resolveProject} from './lib/project.mjs';

const USAGE = `Usage: node scripts/transcribe.mjs --input <file> [options]

Options:
  --input <path>        Audio/video file to transcribe (required)
  --project <slug>      Target project in $MEDIA_OUTPUT_DIR/shortforge/<slug>/ (optional)
  --out <filename>      Output JSON filename in mediaDir (default: captions.json)
  --model <hf-repo>     Whisper model (default: mlx-community/whisper-large-v3-turbo)
  --language <lang>     Language code (optional, e.g. en, el)
  --prompt <text>       Optional initial prompt / script text (mutually exclusive with --script)
  --script <path>       Path to UTF-8 script file for initial prompt (mutually exclusive with --prompt)
  --trim-silence        Detect silences via ffmpeg silencedetect
  --help                Show this help
`;

const {values} = parseArgs({
  options: {
    input: {type: 'string'},
    project: {type: 'string'},
    out: {type: 'string', default: 'captions.json'},
    model: {type: 'string', default: 'mlx-community/whisper-large-v3-turbo'},
    language: {type: 'string'},
    prompt: {type: 'string'},
    script: {type: 'string'},
    'trim-silence': {type: 'boolean', default: false},
    help: {type: 'boolean', default: false},
  },
});

if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

if (!values.input) {
  console.error('transcribe requires --input <file>\n');
  console.error(USAGE);
  process.exit(1);
}

if (values.prompt !== undefined && values.script !== undefined) {
  console.error('Pass either --prompt or --script, not both.');
  process.exit(1);
}

let promptText = '';
if (values.script !== undefined) {
  const absScript = path.resolve(values.script);
  if (!fs.existsSync(absScript)) {
    console.error(`Script file not found: ${absScript}`);
    process.exit(1);
  }
  promptText = fs.readFileSync(absScript, 'utf8').trim();
} else if (values.prompt !== undefined) {
  promptText = values.prompt.trim();
}

const absInput = path.resolve(values.input);
if (!fs.existsSync(absInput)) {
  console.error(`Input file not found: ${absInput}`);
  process.exit(1);
}

const project = resolveProject(values.project);
fs.mkdirSync(project.mediaDir, {recursive: true});
const outPath = path.join(project.mediaDir, values.out);

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shortforge-whisper-'));

let words = [];
let detectedLanguage = values.language ?? null;
let durationSec = 0;

try {
  const whisperArgs = [
    '--from',
    'mlx-whisper',
    'mlx_whisper',
    absInput,
    '--model',
    values.model,
    '--word-timestamps',
    'True',
    '--output-format',
    'json',
    '--output-dir',
    tmpDir,
  ];
  if (values.language) {
    whisperArgs.push('--language', values.language);
  }
  if (promptText) {
    whisperArgs.push('--initial-prompt', promptText);
  }

  const res = spawnSync('uvx', whisperArgs, {stdio: 'inherit'});
  if (res.error) {
    console.error(`Failed to run uvx: ${res.error.message}`);
    process.exit(1);
  }
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }

  const jsonFiles = fs.readdirSync(tmpDir).filter((f) => f.endsWith('.json'));
  if (jsonFiles.length === 0) {
    console.error('mlx_whisper did not produce a JSON output file.');
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(path.join(tmpDir, jsonFiles[0]), 'utf8'));
  detectedLanguage = raw.language ?? detectedLanguage;

  for (const seg of raw.segments ?? []) {
    if (typeof seg.end === 'number' && seg.end > durationSec) {
      durationSec = seg.end;
    }
    for (const w of seg.words ?? []) {
      const token = String(w.word ?? '').trim();
      if (!token) continue;
      const startSec = Number(w.start ?? 0);
      const endSec = Number(w.end ?? startSec);
      words.push({
        word: token,
        startSec: Number(startSec.toFixed(3)),
        endSec: Number(endSec.toFixed(3)),
      });
      if (endSec > durationSec) durationSec = endSec;
    }
  }
} finally {
  fs.rmSync(tmpDir, {recursive: true, force: true});
}

if (durationSec === 0) {
  const probeRes = spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', absInput],
    {encoding: 'utf8'},
  );
  if (probeRes.status === 0) {
    durationSec = Number(probeRes.stdout.trim()) || 0;
  }
}

let silences;
if (values['trim-silence']) {
  const silRes = spawnSync(
    'ffmpeg',
    ['-i', absInput, '-af', 'silencedetect=noise=-35dB:d=0.6', '-f', 'null', '-'],
    {encoding: 'utf8'},
  );
  const stderr = silRes.stderr ?? '';
  silences = [];
  let pendingStart = null;
  for (const line of stderr.split('\n')) {
    const startMatch = line.match(/silence_start:\s*([0-9.]+)/);
    if (startMatch) {
      pendingStart = Number(startMatch[1]);
      continue;
    }
    const endMatch = line.match(/silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)/);
    if (endMatch) {
      silences.push({
        startSec: pendingStart ?? Number((Number(endMatch[1]) - Number(endMatch[2])).toFixed(3)),
        endSec: Number(endMatch[1]),
        durationSec: Number(endMatch[2]),
      });
      pendingStart = null;
    }
  }
}

const payload = {
  model: values.model,
  language: detectedLanguage,
  durationSec: Number(durationSec.toFixed(3)),
  words,
  ...(silences ? {silences} : {}),
};

fs.writeFileSync(outPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');

const silenceInfo = silences ? ` | ${silences.length} silence(s)` : '';
console.log(
  `TRANSCRIBE OK: ${outPath} | ${words.length} word(s) | ${payload.durationSec.toFixed(2)}s | lang=${detectedLanguage ?? 'unknown'}${silenceInfo}`,
);
