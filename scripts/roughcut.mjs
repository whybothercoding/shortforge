import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {resolveProject} from './lib/project.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLAYER_HTML_PATH = path.join(__dirname, 'lib', 'roughcut-player.html');

const {values} = parseArgs({
  options: {
    input: {type: 'string'},
    captions: {type: 'string'},
    project: {type: 'string'},
    port: {type: 'string', default: '4173'},
    apply: {type: 'string'},
    name: {type: 'string', default: 'roughcut.mp4'},
    help: {type: 'boolean', short: 'h', default: false},
  },
});

if (values.help) {
  console.log(`Usage: shortforge roughcut --input <video> [options]

Options:
  --input <path>     Source video file (required unless --apply contains input)
  --captions <path>  Optional word-level captions.json (defaults to media/captions.json)
  --project <slug>   Target project in $MEDIA_OUTPUT_DIR/shortforge/<slug>/ (optional)
  --port <n>         Local server port (default: 4173)
  --apply <json>     Headless mode: splice segments from an existing roughcut.json
  --name <file>      Output filename in media/ (default: roughcut.mp4)
  -h, --help         Show this help`);
  process.exit(0);
}

function hasAudioStream(filePath) {
  const probe = spawnSync(
    'ffprobe',
    ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', filePath],
    {encoding: 'utf8'},
  );
  return probe.status === 0 && probe.stdout.trim().length > 0;
}

export function spliceSegments(inputPath, segments, outPath) {
  const valid = (segments ?? []).filter(
    (s) => Number.isFinite(Number(s.startSec)) && Number.isFinite(Number(s.endSec)) && Number(s.endSec) > Number(s.startSec),
  );
  if (valid.length === 0) {
    throw new Error('No valid segments to splice.');
  }

  fs.mkdirSync(path.dirname(outPath), {recursive: true});
  const withAudio = hasAudioStream(inputPath);
  const filters = [];
  const concatInputs = [];

  valid.forEach((seg, idx) => {
    const start = Number(seg.startSec).toFixed(3);
    const end = Number(seg.endSec).toFixed(3);
    filters.push(`[0:v]trim=start=${start}:end=${end},setpts=PTS-STARTPTS[v${idx}]`);
    if (withAudio) {
      filters.push(`[0:a]atrim=start=${start}:end=${end},asetpts=PTS-STARTPTS[a${idx}]`);
      concatInputs.push(`[v${idx}][a${idx}]`);
    } else {
      concatInputs.push(`[v${idx}]`);
    }
  });

  if (withAudio) {
    filters.push(`${concatInputs.join('')}concat=n=${valid.length}:v=1:a=1[outv][outa]`);
  } else {
    filters.push(`${concatInputs.join('')}concat=n=${valid.length}:v=1:a=0[outv]`);
  }

  const args = [
    '-v',
    'error',
    '-i',
    inputPath,
    '-filter_complex',
    filters.join(';'),
    '-map',
    '[outv]',
  ];
  if (withAudio) {
    args.push('-map', '[outa]', '-c:a', 'aac', '-b:a', '192k');
  }
  args.push('-c:v', 'libx264', '-r', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-y', outPath);

  const res = spawnSync('ffmpeg', args, {encoding: 'utf8'});
  if (res.status !== 0) {
    throw new Error(`ffmpeg splice failed: ${res.stderr}`);
  }
}

const project = resolveProject(values.project);
const outMp4 = path.join(project.mediaDir, values.name);
const roughcutJsonPath = path.join(project.dir, 'roughcut.json');

if (values.apply) {
  const applyPath = path.resolve(values.apply);
  if (!fs.existsSync(applyPath)) {
    console.error(`roughcut JSON not found: ${applyPath}`);
    process.exit(1);
  }
  const data = JSON.parse(fs.readFileSync(applyPath, 'utf8'));
  const inputPath = values.input ? path.resolve(values.input) : path.resolve(path.dirname(applyPath), data.input ?? '');
  if (!inputPath || !fs.existsSync(inputPath)) {
    console.error(`Input video not found: ${inputPath}`);
    process.exit(1);
  }
  spliceSegments(inputPath, data.segments, outMp4);
  console.log(`Spliced ${data.segments.length} segment(s) -> ${outMp4}`);
  process.exit(0);
}

if (!values.input) {
  console.error('roughcut requires --input <video> (or --apply <roughcut.json>).');
  process.exit(1);
}

const inputPath = path.resolve(values.input);
if (!fs.existsSync(inputPath)) {
  console.error(`Input video not found: ${inputPath}`);
  process.exit(1);
}

const defaultCaptions = path.join(project.mediaDir, 'captions.json');
const captionsPath = values.captions
  ? path.resolve(values.captions)
  : fs.existsSync(defaultCaptions)
    ? defaultCaptions
    : null;

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try { resolve(JSON.parse(body || '{}')); } catch (err) { reject(err); }
    });
    req.on('error', reject);
  });
}

function contentTypeFor(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.webm') return 'video/webm';
  if (ext === '.mov') return 'video/quicktime';
  return 'video/mp4';
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');

  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
    res.end(fs.readFileSync(PLAYER_HTML_PATH, 'utf8'));
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/state') {
    let captions = null;
    if (captionsPath && fs.existsSync(captionsPath)) {
      const parsed = JSON.parse(fs.readFileSync(captionsPath, 'utf8'));
      captions = Array.isArray(parsed) ? {words: parsed} : parsed;
    }
    let segments = [];
    if (fs.existsSync(roughcutJsonPath)) {
      try {
        segments = JSON.parse(fs.readFileSync(roughcutJsonPath, 'utf8')).segments ?? [];
      } catch {
        segments = [];
      }
    }
    res.writeHead(200, {'Content-Type': 'application/json'});
    res.end(JSON.stringify({inputName: path.basename(inputPath), captions, segments}));
    return;
  }

  if (req.method === 'GET' && url.pathname === '/video') {
    const stat = fs.statSync(inputPath);
    const total = stat.size;
    const range = req.headers.range;
    const mime = contentTypeFor(inputPath);

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = Number(parts[0]);
      const end = parts[1] ? Number(parts[1]) : total - 1;
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': mime,
      });
      fs.createReadStream(inputPath, {start, end}).pipe(res);
    } else {
      res.writeHead(200, {'Content-Length': total, 'Accept-Ranges': 'bytes', 'Content-Type': mime});
      fs.createReadStream(inputPath).pipe(res);
    }
    return;
  }

  if (req.method === 'POST' && (url.pathname === '/api/save' || url.pathname === '/api/splice')) {
    try {
      const body = await readJsonBody(req);
      const payload = {
        input: path.relative(project.dir, inputPath),
        segments: body.segments ?? [],
      };
      fs.mkdirSync(project.dir, {recursive: true});
      fs.writeFileSync(roughcutJsonPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');

      if (url.pathname === '/api/splice') {
        spliceSegments(inputPath, payload.segments, outMp4);
        res.writeHead(200, {'Content-Type': 'application/json'});
        res.end(JSON.stringify({ok: true, path: roughcutJsonPath, outPath: outMp4}));
      } else {
        res.writeHead(200, {'Content-Type': 'application/json'});
        res.end(JSON.stringify({ok: true, path: roughcutJsonPath}));
      }
    } catch (err) {
      res.writeHead(500, {'Content-Type': 'application/json'});
      res.end(JSON.stringify({ok: false, error: err.message}));
    }
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

const port = Number(values.port);
server.listen(port, '127.0.0.1', () => {
  console.log(`ShortForge Rough-Cut Player running at http://127.0.0.1:${port}`);
  console.log(`  input:  ${inputPath}`);
  console.log(`  output: ${outMp4}`);
  console.log('Press Ctrl+C to stop.');
});
