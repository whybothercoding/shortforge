#!/usr/bin/env node
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(fs.realpathSync(__dirname), '..');

const COMMANDS = {
  init: {script: 'scripts/new-project.mjs', prependArgs: ['--here']},
  new: {script: 'scripts/new-project.mjs', prependArgs: []},
  'new-project': {script: 'scripts/new-project.mjs', prependArgs: []},
  doctor: {script: 'scripts/doctor.mjs', prependArgs: []},
  ingest: {script: 'scripts/ingest.mjs', prependArgs: []},
  jumpcut: {script: 'scripts/jumpcut.mjs', prependArgs: []},
  transcribe: {script: 'scripts/transcribe.mjs', prependArgs: []},
  tts: {script: 'scripts/tts.mjs', prependArgs: []},
  validate: {script: 'scripts/validate-timeline.mjs', prependArgs: []},
  storyboard: {script: 'scripts/storyboard.mjs', prependArgs: []},
  roughcut: {script: 'scripts/roughcut.mjs', prependArgs: []},
  studio: {script: 'scripts/studio.mjs', prependArgs: []},
  render: {script: 'scripts/render.mjs', prependArgs: []},
  'master-audio': {script: 'scripts/master-audio.mjs', prependArgs: []},
};

const CATALOG_HELP = `Usage: shortforge catalog

Print the ShortForge motion kit catalog (scene rigs, transitions, text effects, overlays, theming, and presets).`;

const USAGE = `Usage: shortforge <command> [options]

Commands:
  init [--preset 9:16|16:9|1:1|4:5]   Initialize a project in the current folder
  new <slug> [--preset ...]          Create a new project folder (or $MEDIA_OUTPUT_DIR/<slug> in repo)
  doctor                             Verify the local toolchain (node, npx, ffmpeg, yt-dlp, uvx, playwright-cli, Chrome)
  catalog                            Print the motion kit catalog (rigs, transitions, effects, overlays, theming)
  ingest <screen|youtube|web|audio>  Normalize or capture media into media/
  jumpcut --input <video>            Auto-splice silences out of talking-head video
  transcribe --input <file>          Generate word-level captions.json via mlx-whisper
  tts --text "..." | --file <path>   Synthesize voiceover audio into media/ (auto/edge/mlx/elevenlabs)
  validate                           Validate timeline.json, media paths, and HyperFrames beats
  storyboard [--out <dir>]           Render per-scene stills, contact sheet, and HTML storyboard
  roughcut --input <video>           Open reusable rough-cut player (or --apply <json> to splice)
  studio                             Launch Remotion Studio preview
  render [--scene|--frames|--cached] Render MP4 (full, partial, or beat-cached), master, and QA
  master-audio --video <in> --out <out>  Standalone audio mastering pass
  help [command]                     Show this help or help for a command

Options:
  -v, --version                      Print the ShortForge version
  -h, --help                         Show this help

Run "shortforge help <command>" or "shortforge <command> --help" for command-specific options.
`;

const [subcommand, ...rest] = process.argv.slice(2);

if (subcommand === '-v' || subcommand === '--version') {
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
  console.log(`shortforge ${pkg.version}`);
  process.exit(0);
}

if (subcommand === 'catalog') {
  if (rest.includes('-h') || rest.includes('--help')) {
    console.log(CATALOG_HELP);
    process.exit(0);
  }
  const catalogPath = path.join(REPO_ROOT, 'src', 'kit', 'CATALOG.md');
  process.stdout.write(fs.readFileSync(catalogPath, 'utf8'));
  process.exit(0);
}

if (subcommand === 'help' && rest[0]) {
  const target = rest[0];
  if (target === 'catalog') {
    console.log(CATALOG_HELP);
    process.exit(0);
  }
  const entry = COMMANDS[target];
  if (!entry) {
    console.error(`Unknown command "${target}".\n`);
    console.error(USAGE);
    process.exit(1);
  }
  const scriptPath = path.join(REPO_ROOT, entry.script);
  const res = spawnSync(process.execPath, [scriptPath, ...entry.prependArgs, '--help'], {
    stdio: 'inherit',
  });
  if (res.error) {
    console.error(`Failed to run help for ${target}: ${res.error.message}`);
    process.exit(1);
  }
  process.exit(res.status ?? 1);
}

if (!subcommand || subcommand === '-h' || subcommand === '--help' || subcommand === 'help') {
  console.log(USAGE);
  process.exit(0);
}

const entry = COMMANDS[subcommand];
if (!entry) {
  console.error(`Unknown command "${subcommand}".\n`);
  console.error(USAGE);
  process.exit(1);
}

const scriptPath = path.join(REPO_ROOT, entry.script);
const res = spawnSync(process.execPath, [scriptPath, ...entry.prependArgs, ...rest], {
  stdio: 'inherit',
});

if (res.error) {
  console.error(`Failed to run ${subcommand}: ${res.error.message}`);
  process.exit(1);
}

process.exit(res.status ?? 1);
