import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {ASPECT_PRESETS, REPO_ROOT, resolveProject, sameDir} from './lib/project.mjs';

const {values, positionals} = parseArgs({
  allowPositionals: true,
  options: {
    preset: {type: 'string', default: '9:16'},
    here: {type: 'boolean', default: false},
    help: {type: 'boolean', short: 'h', default: false},
  },
});

if (values.help) {
  if (values.here) {
    console.log(`Usage: shortforge init [options]

Options:
  --preset <ratio>  Aspect ratio preset: 9:16 | 16:9 | 1:1 | 4:5 (default: 9:16)
  -h, --help        Show this help`);
  } else {
    console.log(`Usage: shortforge new <slug> [options]

Options:
  --preset <ratio>  Aspect ratio preset: 9:16 | 16:9 | 1:1 | 4:5 (default: 9:16)
  --here            Initialize in the current folder instead of <slug>
  -h, --help        Show this help`);
  }
  process.exit(0);
}

if (!(values.preset in ASPECT_PRESETS)) {
  console.error(`Invalid preset "${values.preset}". Choose one of: ${Object.keys(ASPECT_PRESETS).join(', ')}`);
  process.exit(1);
}

const inRepoRoot = sameDir(process.cwd(), REPO_ROOT);
let project;
let subtitle;

if (values.here) {
  if (inRepoRoot) {
    console.error('Cannot run "shortforge init" inside the ShortForge repo root. cd into a project folder or run "shortforge new <slug>".');
    process.exit(1);
  }
  project = resolveProject();
  subtitle = 'Ready for media in media/';
} else {
  const slug = positionals[0];
  if (!slug) {
    console.error('Usage: node scripts/new-project.mjs <slug> [--preset 9:16|16:9|1:1|4:5] [--here]');
    process.exit(1);
  }

  if (inRepoRoot) {
    project = resolveProject(slug);
    subtitle = 'Ready for media in projects/' + slug + '/media';
  } else {
    if (!/^[a-z0-9][a-z0-9-_]*$/.test(slug)) {
      console.error(`Invalid project slug "${slug}". Use lowercase alphanumeric, "-", or "_" starting with [a-z0-9].`);
      process.exit(1);
    }
    const dir = path.join(process.cwd(), slug);
    project = {
      slug,
      dir,
      timelinePath: path.join(dir, 'timeline.json'),
      mediaDir: path.join(dir, 'media'),
      outDir: path.join(dir, 'out'),
    };
    subtitle = 'Ready for media in media/';
  }
}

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
      title: project.slug,
      subtitle,
      badge: 'SHORTFORGE PROJECT',
      textEffect: 'slide-up',
    },
  ],
};

fs.writeFileSync(project.timelinePath, JSON.stringify(starterTimeline, null, 2) + '\n', 'utf8');

console.log(`Created project "${project.slug}" (${values.preset}):`);
console.log(`  timeline: ${project.timelinePath}`);
console.log(`  media:    ${project.mediaDir}`);
console.log(`  out:      ${project.outDir}`);
