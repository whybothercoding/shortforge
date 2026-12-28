import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {parseArgs} from 'node:util';
import {CHROME_EXECUTABLE} from './lib/project.mjs';

const USAGE = `Usage: shortforge doctor [options]

Verify the local ShortForge toolchain (node, npx, ffmpeg, ffprobe, yt-dlp, uvx, playwright-cli, Chrome).

Options:
  -h, --help  Show this help
`;

const {values} = parseArgs({
  options: {
    help: {type: 'boolean', short: 'h', default: false},
  },
});

if (values.help) {
  console.log(USAGE.trimEnd());
  process.exit(0);
}

const CHECKS = [
  {name: 'node', hint: 'install Node 20+'},
  {name: 'npx', hint: 'bundled with Node; used on demand for HyperFrames beats'},
  {name: 'ffmpeg', hint: 'brew install ffmpeg'},
  {name: 'ffprobe', hint: 'brew install ffmpeg'},
  {name: 'yt-dlp', hint: 'brew install yt-dlp'},
  {name: 'uvx', hint: 'brew install uv'},
  {name: 'playwright-cli', hint: 'install playwright-cli globally'},
];

let missing = 0;

for (const {name, hint} of CHECKS) {
  const res = spawnSync('which', [name], {encoding: 'utf8'});
  const binPath = res.status === 0 ? res.stdout.trim() : '';
  if (binPath) {
    console.log(`OK       ${name.padEnd(16)} ${binPath}`);
  } else {
    console.log(`MISSING  ${name.padEnd(16)} (${hint})`);
    missing = 1;
  }
}

try {
  fs.accessSync(CHROME_EXECUTABLE, fs.constants.X_OK);
  console.log(`OK       ${'chrome'.padEnd(16)} ${CHROME_EXECUTABLE}`);
} catch {
  console.log(`MISSING  ${'chrome'.padEnd(16)} (install Google Chrome at ${CHROME_EXECUTABLE})`);
  missing = 1;
}

process.exit(missing);
