import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {resolveProject} from './lib/project.mjs';
import {validateTimeline} from './validate-timeline.mjs';

const {values} = parseArgs({
  options: {
    project: {type: 'string'},
  },
});

const project = resolveProject(values.project);
const validation = validateTimeline(project.timelinePath, project.mediaDir);

if (!validation.ok) {
  console.error(`Validation failed for ${project.timelinePath}:`);
  for (const err of validation.errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

const tmpPropsPath = path.join(os.tmpdir(), `shortforge-studio-${project.slug}-${process.pid}.json`);
fs.writeFileSync(tmpPropsPath, JSON.stringify({timeline: validation.timeline}), 'utf8');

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
    'npx',
    [
      'remotion',
      'studio',
      'src/index.ts',
      `--public-dir=${project.mediaDir}`,
      `--props=${tmpPropsPath}`,
    ],
    {stdio: 'inherit'},
  );
  process.exit(res.status ?? 0);
} finally {
  cleanup();
}
