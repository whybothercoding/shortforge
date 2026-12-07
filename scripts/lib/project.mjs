import path from 'node:path';

export const CHROME_EXECUTABLE = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

export const ASPECT_PRESETS = {
  '9:16': {width: 1080, height: 1920},
  '16:9': {width: 1920, height: 1080},
  '1:1': {width: 1080, height: 1080},
  '4:5': {width: 1080, height: 1350},
};

export function resolveDimensions(timeline) {
  const presetDims = ASPECT_PRESETS[timeline?.preset ?? '9:16'] ?? ASPECT_PRESETS['9:16'];
  return {
    width: timeline?.width ?? presetDims.width,
    height: timeline?.height ?? presetDims.height,
  };
}

export function resolveProject(slug) {
  if (!slug) {
    return {
      slug: 'test-short',
      dir: '.',
      timelinePath: 'src/timeline.json',
      mediaDir: 'public',
      outDir: 'out',
      defaultOutFile: 'out/test-short.mp4',
    };
  }

  if (!/^[a-z0-9][a-z0-9-_]*$/.test(slug)) {
    throw new Error(`Invalid project slug "${slug}". Use lowercase alphanumeric, "-", or "_" starting with [a-z0-9].`);
  }

  const dir = path.join('projects', slug);
  return {
    slug,
    dir,
    timelinePath: path.join(dir, 'timeline.json'),
    mediaDir: path.join(dir, 'media'),
    outDir: path.join(dir, 'out'),
    defaultOutFile: path.join(dir, 'out', `${slug}.mp4`),
  };
}
