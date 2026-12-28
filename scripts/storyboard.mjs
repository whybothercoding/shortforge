import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {prepareHyperframeBeats} from './lib/hyperframes.mjs';
import {CHROME_EXECUTABLE, REMOTION_BIN, REPO_ROOT, resolveDimensions, resolveProject} from './lib/project.mjs';
import {computeSceneRanges} from './lib/timeline-frames.mjs';
import {validateTimeline} from './validate-timeline.mjs';

const {values} = parseArgs({
  options: {
    project: {type: 'string'},
    out: {type: 'string'},
    help: {type: 'boolean', short: 'h', default: false},
  },
});

if (values.help) {
  console.log(`Usage: shortforge storyboard [options]

Options:
  --project <slug>  Target project in $MEDIA_OUTPUT_DIR/shortforge/<slug>/ (optional)
  --out <dir>       Output directory for per-scene stills (default: <outDir>/storyboard)
  -h, --help        Show this help`);
  process.exit(0);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTimecode(frames, fps) {
  const sec = frames / fps;
  const mins = Math.floor(sec / 60);
  const rem = sec - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(2).padStart(5, '0')}`;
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

const timeline = prepareHyperframeBeats(validation.timeline, project);
const ranges = computeSceneRanges(timeline);
const dims = resolveDimensions(timeline);

const stillsDir = values.out ? path.resolve(values.out) : path.join(project.outDir, 'storyboard');
fs.mkdirSync(project.outDir, {recursive: true});
fs.mkdirSync(stillsDir, {recursive: true});

const tmpPropsPath = path.join(os.tmpdir(), `shortforge-storyboard-${project.slug}-${process.pid}.json`);
fs.writeFileSync(tmpPropsPath, JSON.stringify({timeline}), 'utf8');

const stillPaths = [];
try {
  for (const entry of ranges.scenes) {
    const safeId = entry.id.replace(/[^a-zA-Z0-9-_]/g, '_');
    const frameFile = `${String(entry.index + 1).padStart(2, '0')}-${safeId}.jpg`;
    const frameOutPath = path.join(stillsDir, frameFile);

    console.log(
      `[storyboard] ${entry.index + 1}/${ranges.scenes.length} "${entry.id}" (frame ${entry.midFrame}) -> ${frameFile}`,
    );

    const res = spawnSync(
      REMOTION_BIN,
      [
        'still',
        'src/index.ts',
        'ShortVideo',
        frameOutPath,
        `--frame=${entry.midFrame}`,
        '--image-format=jpeg',
        `--public-dir=${project.mediaDir}`,
        `--props=${tmpPropsPath}`,
        `--browser-executable=${CHROME_EXECUTABLE}`,
      ],
      {cwd: REPO_ROOT, stdio: 'inherit'},
    );
    if (res.status !== 0) {
      process.exit(res.status ?? 1);
    }
    stillPaths.push({entry, frameOutPath, frameFile});
  }
} finally {
  fs.rmSync(tmpPropsPath, {force: true});
}

const slugBase = project.slug.split('/').pop();
const sheetPath = path.join(project.outDir, `${slugBase}-storyboard.jpg`);
const htmlPath = path.join(project.outDir, `${slugBase}-storyboard.html`);

if (stillPaths.length > 0) {
  const cols = Math.min(3, stillPaths.length);
  const rows = Math.ceil(stillPaths.length / cols);
  const inputArgs = [];
  for (const item of stillPaths) {
    inputArgs.push('-i', item.frameOutPath);
  }
  const scaleChains = stillPaths.map((_, i) => `[${i}:v]scale=360:-1[s${i}]`).join(';');
  const concatInputs = stillPaths.map((_, i) => `[s${i}]`).join('');
  const filterComplex =
    stillPaths.length === 1
      ? '[0:v]scale=360:-1[out]'
      : `${scaleChains};${concatInputs}concat=n=${stillPaths.length}:v=1:a=0,tile=${cols}x${rows}[out]`;

  const ffRes = spawnSync(
    'ffmpeg',
    ['-v', 'error', ...inputArgs, '-filter_complex', filterComplex, '-map', '[out]', '-frames:v', '1', '-y', sheetPath],
    {encoding: 'utf8'},
  );
  if (ffRes.status !== 0) {
    console.warn(`Storyboard contact sheet generation failed: ${ffRes.stderr}`);
  }
}

const captionWords = timeline.captions?.words ?? [];
const cardsHtml = stillPaths
  .map(({entry, frameOutPath}) => {
    const relImg = path.relative(path.dirname(htmlPath), frameOutPath).split(path.sep).join('/');
    const startSec = entry.startFrame / timeline.fps;
    const endSec = (entry.endFrame + 1) / timeline.fps;
    const sceneWords = captionWords
      .filter((w) => w.endSec > startSec && w.startSec < endSec)
      .map((w) => w.word)
      .join(' ');
    const transitionText = entry.scene.transitionAfter
      ? `${entry.scene.transitionAfter.type} (${entry.scene.transitionAfter.durationFrames}f)`
      : 'none';

    return `<article class="card">
      <img src="${escapeHtml(relImg)}" alt="${escapeHtml(entry.id)}" />
      <div class="meta">
        <div class="row">
          <span class="id">${entry.index + 1}. ${escapeHtml(entry.id)}</span>
          <span class="badge">${escapeHtml(entry.type)}</span>
        </div>
        <div class="time">${formatTimecode(entry.startFrame, timeline.fps)} – ${formatTimecode(entry.endFrame + 1, timeline.fps)} (${entry.durationFrames}f)</div>
        ${entry.scene.title ? `<div class="title">${escapeHtml(entry.scene.title)}</div>` : ''}
        ${entry.scene.subtitle ? `<div class="sub">${escapeHtml(entry.scene.subtitle)}</div>` : ''}
        ${entry.scene.html ? `<div class="sub">html: ${escapeHtml(entry.scene.html)}</div>` : ''}
        <div class="sub">transitionAfter: ${escapeHtml(transitionText)}</div>
        ${sceneWords ? `<div class="captions">“${escapeHtml(sceneWords)}”</div>` : ''}
      </div>
    </article>`;
  })
  .join('\n');

const htmlDoc = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Storyboard — ${escapeHtml(project.slug)}</title>
  <style>
    :root { color-scheme: dark; }
    body { margin: 0; padding: 24px; background: #0d0f14; color: #f1f5f9; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; }
    header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 20px; border-bottom: 1px solid #1e293b; padding-bottom: 12px; }
    h1 { margin: 0; font-size: 20px; }
    .summary { color: #94a3b8; font-size: 13px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; }
    .card { background: #161a23; border: 1px solid #262c3a; border-radius: 10px; overflow: hidden; display: flex; flex-direction: column; }
    .card img { width: 100%; height: auto; display: block; background: #000; }
    .meta { padding: 12px; display: flex; flex-direction: column; gap: 6px; font-size: 13px; }
    .row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .id { font-weight: 600; }
    .badge { font-size: 11px; padding: 2px 7px; border-radius: 999px; background: #1e293b; color: #38bdf8; }
    .time { color: #94a3b8; font-variant-numeric: tabular-nums; font-size: 12px; }
    .title { font-weight: 500; color: #e2e8f0; }
    .sub { color: #94a3b8; font-size: 12px; }
    .captions { margin-top: 4px; padding: 8px; border-radius: 6px; background: #0f131a; color: #cbd5e1; font-size: 12px; line-height: 1.4; }
  </style>
</head>
<body>
  <header>
    <h1>Storyboard: ${escapeHtml(project.slug)}</h1>
    <div class="summary">${dims.width}×${dims.height} @ ${timeline.fps}fps · ${ranges.totalFrames} frames (${(ranges.totalFrames / timeline.fps).toFixed(2)}s) · ${ranges.scenes.length} scenes</div>
  </header>
  <main class="grid">
    ${cardsHtml}
  </main>
</body>
</html>
`;

fs.writeFileSync(htmlPath, htmlDoc, 'utf8');
console.log(`Storyboard ready:`);
console.log(`  stills: ${stillsDir}`);
if (fs.existsSync(sheetPath)) {
  console.log(`  sheet:  ${sheetPath}`);
}
console.log(`  html:   ${htmlPath}`);
