import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {prepareHyperframeBeats} from './lib/hyperframes.mjs';
import {REMOTION_BIN, REPO_ROOT, resolveProject} from './lib/project.mjs';
import {validateTimeline} from './validate-timeline.mjs';

const {values} = parseArgs({
  options: {
    project: {type: 'string'},
    help: {type: 'boolean', short: 'h', default: false},
  },
});

if (values.help) {
  console.log(`Usage: shortforge studio [options]

Options:
  --project <slug>  Target project in $MEDIA_OUTPUT_DIR/shortforge/<slug>/ (optional)
  -h, --help        Show this help`);
  process.exit(0);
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

const preparedTimeline = prepareHyperframeBeats(validation.timeline, project);
const tmpPropsPath = path.join(os.tmpdir(), `shortforge-studio-${project.slug}-${process.pid}.json`);
fs.writeFileSync(tmpPropsPath, JSON.stringify({timeline: preparedTimeline}), 'utf8');

const cleanup = () => {
  fs.rmSync(tmpPropsPath, {force: true});
};

process.on('SIGINT', () => {
  cleanup();
  process.exit(130);
});
process.on('SIGTERM', () => {
  cleanup();
  process.exit(143);
});

try {
  const res = spawnSync(
    REMOTION_BIN,
    [
      'studio',
      'src/index.ts',
      `--public-dir=${project.mediaDir}`,
      `--props=${tmpPropsPath}`,
    ],
    {cwd: REPO_ROOT, stdio: 'inherit'},
  );
  process.exit(res.status ?? 0);
} finally {
  cleanup();
}
