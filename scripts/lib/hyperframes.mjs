import {spawnSync} from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {resolveDimensions} from './project.mjs';

function collectFiles(dir, baseDir = dir, out = []) {
  const entries = fs.readdirSync(dir, {withFileTypes: true});
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === '.hyperframes' || entry.name === '.cache') {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(fullPath, baseDir, out);
    } else if (entry.isFile()) {
      out.push({
        fullPath,
        relPath: path.relative(baseDir, fullPath).split(path.sep).join('/'),
      });
    }
  }
  return out.sort((a, b) => a.relPath.localeCompare(b.relPath));
}

function resolveHyperframeEntry(projectDir, htmlRef) {
  const resolved = path.resolve(projectDir, htmlRef);
  const stat = fs.statSync(resolved);
  const entryPath = stat.isDirectory() ? path.join(resolved, 'index.html') : resolved;
  const beatDir = path.dirname(entryPath);
  return {entryPath, beatDir};
}

function computeBeatHash(beatDir, meta) {
  const hash = crypto.createHash('sha256');
  hash.update(JSON.stringify(meta));
  const files = collectFiles(beatDir);
  for (const file of files) {
    hash.update('\0' + file.relPath + '\0');
    hash.update(fs.readFileSync(file.fullPath));
  }
  return hash.digest('hex').slice(0, 12);
}

export function prepareHyperframeBeats(timeline, project) {
  const hasHyperframe = timeline.scenes.some((s) => s.type === 'hyperframe');
  if (!hasHyperframe) {
    return timeline;
  }

  const outSubdir = path.join(project.mediaDir, '.hyperframes');
  fs.mkdirSync(outSubdir, {recursive: true});

  const {width, height} = resolveDimensions(timeline);
  const cloned = {
    ...timeline,
    scenes: timeline.scenes.map((scene) => {
      if (scene.type !== 'hyperframe') {
        return scene;
      }

      const {entryPath, beatDir} = resolveHyperframeEntry(project.dir, scene.html);
      const hash = computeBeatHash(beatDir, {
        width,
        height,
        fps: timeline.fps,
        durationFrames: scene.durationFrames,
        entry: path.basename(entryPath),
      });
      const cacheFilename = `${scene.id}-${hash}.mp4`;
      const cachePath = path.join(outSubdir, cacheFilename);
      const relSrc = `.hyperframes/${cacheFilename}`;

      if (fs.existsSync(cachePath) && fs.statSync(cachePath).size > 0) {
        console.log(`[hyperframe] cache hit: ${scene.id} (${relSrc})`);
        return {...scene, src: relSrc};
      }

      console.log(`[hyperframe] rendering beat "${scene.id}" from ${path.relative(project.dir, entryPath)}...`);
      const args = ['--yes', 'hyperframes', 'render', '-o', cachePath, '--fps', String(timeline.fps)];
      if (path.basename(entryPath) !== 'index.html') {
        args.push(path.basename(entryPath));
      }

      const res = spawnSync('npx', args, {cwd: beatDir, stdio: 'inherit'});
      if (res.error) {
        console.error(`[hyperframe] failed to launch npx hyperframes: ${res.error.message}`);
        process.exit(1);
      }
      if (res.status !== 0) {
        console.error(`[hyperframe] render failed for beat "${scene.id}" (exit ${res.status})`);
        process.exit(res.status ?? 1);
      }

      return {...scene, src: relSrc};
    }),
  };

  return cloned;
}
