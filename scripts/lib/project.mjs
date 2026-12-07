import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const REPO_ROOT = path.resolve(__dirname, '..', '..');
export const REMOTION_BIN = path.join(REPO_ROOT, 'node_modules', '.bin', 'remotion');
export const CHROME_EXECUTABLE = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

export const ASPECT_PRESETS = {
  '9:16': {width: 1080, height: 1920},
  '16:9': {width: 1920, height: 1080},
  '1:1': {width: 1080, height: 1080},
  '4:5': {width: 1080, height: 1350},
};

export function sameDir(a, b) {
  const real = (p) => {
    try {
      return fs.realpathSync(p);
    } catch {
      return path.resolve(p);
    }
  };
  return real(a) === real(b);
}

function sanitizeSlug(name) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'video'
  );
}

export function resolveDimensions(timeline) {
  const presetDims = ASPECT_PRESETS[timeline?.preset ?? '9:16'] ?? ASPECT_PRESETS['9:16'];
  return {
    width: timeline?.width ?? presetDims.width,
    height: timeline?.height ?? presetDims.height,
  };
}

export function resolveProject(slug) {
  if (slug) {
    if (!/^[a-z0-9][a-z0-9-_]*$/.test(slug)) {
      throw new Error(`Invalid project slug "${slug}". Use lowercase alphanumeric, "-", or "_" starting with [a-z0-9].`);
    }

    const dir = path.join(REPO_ROOT, 'projects', slug);
    return {
      slug,
      dir,
      timelinePath: path.join(dir, 'timeline.json'),
      mediaDir: path.join(dir, 'media'),
      outDir: path.join(dir, 'out'),
      defaultOutFile: path.join(dir, 'out', `${slug}.mp4`),
    };
  }

  const cwd = process.cwd();
  if (sameDir(cwd, REPO_ROOT)) {
    return {
      slug: 'test-short',
      dir: REPO_ROOT,
      timelinePath: path.join(REPO_ROOT, 'src', 'timeline.json'),
      mediaDir: path.join(REPO_ROOT, 'public'),
      outDir: path.join(REPO_ROOT, 'out'),
      defaultOutFile: path.join(REPO_ROOT, 'out', 'test-short.mp4'),
    };
  }

  const localSlug = sanitizeSlug(path.basename(cwd));
  return {
    slug: localSlug,
    dir: cwd,
    timelinePath: path.join(cwd, 'timeline.json'),
    mediaDir: path.join(cwd, 'media'),
    outDir: path.join(cwd, 'out'),
    defaultOutFile: path.join(cwd, 'out', `${localSlug}.mp4`),
  };
}
