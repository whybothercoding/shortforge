import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {ASPECT_PRESETS, resolveProject} from './lib/project.mjs';

const {values, positionals} = parseArgs({
  allowPositionals: true,
  options: {
    preset: {type: 'string', default: '9:16'},
  },
});

const slug = positionals[0];
if (!slug) {
  console.error('Usage: node scripts/new-project.mjs <slug> [--preset 9:16|16:9|1:1|4:5]');
  process.exit(1);
}

if (!(values.preset in ASPECT_PRESETS)) {
  console.error(`Invalid preset "${values.preset}". Choose one of: ${Object.keys(ASPECT_PRESETS).join(', ')}`);
  process.exit(1);
}

const project = resolveProject(slug);

if (fs.existsSync(project.timelinePath)) {
  console.error(`Project already exists: ${project.timelinePath}`);
  process.exit(1);
}

fs.mkdirSync(project.mediaDir, {recursive: true});
fs.mkdirSync(project.outDir, {recursive: true});

const starterTimeline = {
  fps: 30,
  preset: values.preset,
  scenes: [
    {
      id: 'intro-outro',
      type: 'outro',
      durationFrames: 90,
      title: slug,
      subtitle: 'Ready for media in projects/' + slug + '/media',
      badge: 'SHORTFORGE PROJECT',
      textEffect: 'slide-up',
    },
  ],
};

fs.writeFileSync(project.timelinePath, JSON.stringify(starterTimeline, null, 2) + '\n', 'utf8');

console.log(`Created project "${slug}" (${values.preset}):`);
console.log(`  timeline: ${project.timelinePath}`);
console.log(`  media:    ${project.mediaDir}`);
console.log(`  out:      ${project.outDir}`);
