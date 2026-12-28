import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const REPO_ROOT = path.resolve(__dirname, '..', '..');
// Every render lands in the shared media output folder ($MEDIA_OUTPUT_DIR, default ../output next to this repo).
export const MEDIA_OUTPUT = path.resolve(process.env.MEDIA_OUTPUT_DIR || path.join(REPO_ROOT, '..', 'output'));
export const OUTPUT_ROOT = path.join(MEDIA_OUTPUT, 'shortforge');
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
    if (!/^[a-z0-9][a-z0-9-_]*(?:\/[a-z0-9][a-z0-9-_]*)*$/.test(slug)) {
      throw new Error(`Invalid project slug "${slug}". Use lowercase alphanumeric, "-", or "_" (optionally "<brand>/<slug>").`);
    }

    const parts = slug.split('/');
    const dir = path.join(OUTPUT_ROOT, ...parts);
    return {
      slug,
      dir,
      timelinePath: path.join(dir, 'timeline.json'),
      mediaDir: path.join(dir, 'media'),
      beatsDir: path.join(dir, 'beats'),
      cacheDir: path.join(dir, '.cache'),
      outDir: path.join(dir, 'out'),
      defaultOutFile: path.join(dir, 'out', `${parts[parts.length - 1]}.mp4`),
    };
  }

  const cwd = process.cwd();
  if (sameDir(cwd, REPO_ROOT)) {
    return {
      slug: 'test-short',
      dir: REPO_ROOT,
      timelinePath: path.join(REPO_ROOT, 'src', 'timeline.json'),
      mediaDir: path.join(REPO_ROOT, 'public'),
      beatsDir: path.join(REPO_ROOT, 'src', 'beats'),
      cacheDir: path.join(REPO_ROOT, '.cache'),
      outDir: path.join(OUTPUT_ROOT, 'test-short', 'out'),
      defaultOutFile: path.join(OUTPUT_ROOT, 'test-short', 'out', 'test-short.mp4'),
    };
  }

  const localSlug = sanitizeSlug(path.basename(cwd));
  return {
    slug: localSlug,
    dir: cwd,
    timelinePath: path.join(cwd, 'timeline.json'),
    mediaDir: path.join(cwd, 'media'),
    beatsDir: path.join(cwd, 'beats'),
    cacheDir: path.join(cwd, '.cache'),
    outDir: path.join(OUTPUT_ROOT, localSlug, 'out'),
    defaultOutFile: path.join(OUTPUT_ROOT, localSlug, 'out', `${localSlug}.mp4`),
  };
}
