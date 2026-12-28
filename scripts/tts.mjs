import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {REPO_ROOT, resolveProject} from './lib/project.mjs';

const DEFAULT_MODEL = 'mlx-community/chatterbox-multilingual-v3';
const DEFAULT_ELEVENLABS_VOICE = 'JBFqnCBsd6RMkjVDRZzb';
const VALID_PROVIDERS = new Set(['auto', 'edge', 'mlx', 'elevenlabs']);

function printHelp() {
  console.log(`Usage: shortforge tts [options]

Options:
  --text <string>      Text to synthesize (mutually exclusive with --file)
  --file <path>        Path to UTF-8 text file to synthesize (mutually exclusive with --text)
  --provider <name>    TTS backend: auto | edge | mlx | elevenlabs (default: auto)
                       auto uses mlx when --voice is a local file or voices/default.wav exists, else edge
  --project <slug>     Target project in $MEDIA_OUTPUT_DIR/<slug>/ (optional; defaults to ./media/ or repo public/)
  --name <filename>    Output filename inside mediaDir (default: vo.wav)
  --lang <code>        Language code (default: en; e.g. el for Greek)
  --speed <number>     Speech tempo multiplier 0.5–2.0 (default: 1.0)
  --voice <val>        mlx: local WAV path (auto-uses voices/default.wav if present)
                       edge: male | female | full Edge voice name (e.g. el-GR-AthinaNeural)
                       elevenlabs: voice ID (default: ELEVENLABS_VOICE_ID or ${DEFAULT_ELEVENLABS_VOICE})
  --model <repo>       mlx HuggingFace model ID (default: ${DEFAULT_MODEL})
  -h, --help           Show this help message
`);
}

function fail(msg) {
  console.error(`Error: ${msg}`);
  process.exit(1);
}

function resolveEdgeVoice(lang, voiceArg) {
  const isGreek = lang.toLowerCase().startsWith('el');
  if (!voiceArg || voiceArg === 'male') {
    return isGreek ? 'el-GR-NestorasNeural' : 'en-US-AndrewMultilingualNeural';
  }
  if (voiceArg === 'female') {
    return isGreek ? 'el-GR-AthinaNeural' : 'en-US-AvaMultilingualNeural';
  }
  return voiceArg;
}

async function main() {
  const {values} = parseArgs({
    options: {
      text: {type: 'string'},
      file: {type: 'string'},
      provider: {type: 'string'},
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

  const requestedProvider = (values.provider ?? 'auto').trim().toLowerCase() || 'auto';
  if (!VALID_PROVIDERS.has(requestedProvider)) {
    fail(`Invalid --provider "${values.provider}". Must be one of: auto, edge, mlx, elevenlabs.`);
  }

  const lang = (values.lang ?? 'en').trim() || 'en';
  const speed = values.speed !== undefined ? Number(values.speed) : 1.0;
  if (!Number.isFinite(speed) || speed < 0.5 || speed > 2.0) {
    fail(`Invalid --speed "${values.speed}". Must be a number between 0.5 and 2.0.`);
  }
  const model = (values.model ?? DEFAULT_MODEL).trim() || DEFAULT_MODEL;
  const outName = (values.name ?? 'vo.wav').trim() || 'vo.wav';
  const project = resolveProject(values.project);

  const projectVoiceFile = path.join(project.dir, 'voices', 'default.wav');
  const repoVoiceFile = path.join(REPO_ROOT, 'voices', 'default.wav');
  const defaultVoiceFile = fs.existsSync(projectVoiceFile) ? projectVoiceFile : repoVoiceFile;
  const voiceAsLocalFile =
    values.voice !== undefined && fs.existsSync(path.resolve(values.voice))
      ? path.resolve(values.voice)
      : null;

  let provider = requestedProvider;
  if (provider === 'auto') {
    if (voiceAsLocalFile || (values.voice === undefined && fs.existsSync(defaultVoiceFile))) {
      provider = 'mlx';
    } else {
      provider = 'edge';
    }
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shortforge-tts-'));
  try {
    fs.mkdirSync(project.mediaDir, {recursive: true});
    const outPath = path.join(project.mediaDir, outName);

    let sourceAudioPath = '';
    let voiceLabel = '';
    let applyAtempo = false;

    if (provider === 'edge') {
      const edgeVoice = resolveEdgeVoice(lang, values.voice);
      const mp3Path = path.join(tmpDir, 'edge.mp3');
      const edgeArgs = ['edge-tts', '--voice', edgeVoice, '--text', text, '--write-media', mp3Path];
      if (speed !== 1) {
        const pct = Math.round((speed - 1) * 100);
        edgeArgs.push(`--rate=${pct >= 0 ? '+' : ''}${pct}%`);
      }
      execFileSync('uvx', edgeArgs, {stdio: 'inherit'});
      sourceAudioPath = mp3Path;
      voiceLabel = edgeVoice;
    } else if (provider === 'elevenlabs') {
      const apiKey = process.env.ELEVENLABS_API_KEY;
      if (!apiKey) {
        fail('ELEVENLABS_API_KEY environment variable is required for --provider elevenlabs.');
      }
      const voiceId = values.voice ?? process.env.ELEVENLABS_VOICE_ID ?? DEFAULT_ELEVENLABS_VOICE;
      const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        body: JSON.stringify({
          text,
          model_id: 'eleven_multilingual_v2',
        }),
      });
      if (!res.ok) {
        const errBody = await res.text();
        fail(`ElevenLabs API error (${res.status}): ${errBody}`);
      }
      const mp3Path = path.join(tmpDir, 'elevenlabs.mp3');
      fs.writeFileSync(mp3Path, Buffer.from(await res.arrayBuffer()));
      sourceAudioPath = mp3Path;
      voiceLabel = voiceId;
      applyAtempo = speed !== 1;
    } else {
      let voicePath = null;
      if (values.voice !== undefined) {
        const resolvedVoice = path.resolve(values.voice);
        if (!fs.existsSync(resolvedVoice)) {
          fail(`Voice reference file not found: ${resolvedVoice}`);
        }
        voicePath = resolvedVoice;
      } else if (fs.existsSync(defaultVoiceFile)) {
        voicePath = defaultVoiceFile;
      }

      let refAudioPath = voicePath;
      if (!refAudioPath) {
        console.warn(
          'Warning: no --voice <wav> or voices/default.wav provided; using temporary macOS say fallback. For best mlx cloning quality, pass a same-language --voice <wav>.',
        );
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
      }

      execFileSync(
        'uvx',
        [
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
        ],
        {stdio: 'inherit'},
      );

      const files = fs.readdirSync(tmpDir).sort();
      const wavFiles = files.filter((f) => f.toLowerCase().endsWith('.wav') && f !== 'ref-default.wav');
      if (wavFiles.length === 0) {
        fail(`mlx-audio did not produce a .wav file in ${tmpDir}`);
      }
      const chosenWav = wavFiles.includes('tts.wav') ? 'tts.wav' : wavFiles[0];
      sourceAudioPath = path.join(tmpDir, chosenWav);
      voiceLabel = voicePath ? path.basename(voicePath) : 'default';
      applyAtempo = speed !== 1;
    }

    const ffmpegArgs = ['-y', '-i', sourceAudioPath];
    if (applyAtempo) {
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
    const speedSuffix = speed !== 1 ? ` | speed=${speed}` : '';

    console.log(
      `TTS OK: ${outPath} | ${durLabel}s | provider=${provider} | lang=${lang} | voice=${voiceLabel}${speedSuffix}`,
    );
  } finally {
    fs.rmSync(tmpDir, {recursive: true, force: true});
  }
}

await main();
