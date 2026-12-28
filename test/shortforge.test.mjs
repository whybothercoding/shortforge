import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {after, describe, it} from 'node:test';
import {OUTPUT_ROOT, REPO_ROOT, resolveProject} from '../scripts/lib/project.mjs';
import {computeBeatGroups, computeSceneRanges} from '../scripts/lib/timeline-frames.mjs';
import {validateTimeline} from '../scripts/validate-timeline.mjs';

const tempDirs = [];
function makeTempDir(prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

after(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

describe('timeline-frames', () => {
  const timeline = {
    fps: 30,
    scenes: [
      {id: 'a', type: 'outro', durationFrames: 30, transitionAfter: {type: 'flash', durationFrames: 6}},
      {id: 'b', type: 'outro', durationFrames: 30},
      {id: 'c', type: 'outro', durationFrames: 24},
    ],
  };

  it('computes scene ranges, midpoints, and totalFrames accounting for transitions', () => {
    const result = computeSceneRanges(timeline);
    assert.equal(result.totalFrames, 78);
    assert.equal(result.scenes.length, 3);
    assert.deepEqual(
      result.scenes.map(({id, startFrame, endFrame, midFrame}) => ({id, startFrame, endFrame, midFrame})),
      [
        {id: 'a', startFrame: 0, endFrame: 29, midFrame: 14},
        {id: 'b', startFrame: 24, endFrame: 53, midFrame: 38},
        {id: 'c', startFrame: 54, endFrame: 77, midFrame: 65},
      ],
    );
  });

  it('merges transition-linked scenes into one beat group and splits on hard cuts', () => {
    const groups = computeBeatGroups(timeline);
    assert.equal(groups.length, 2);
    assert.equal(groups[0].id, 'a__b');
    assert.deepEqual(groups[0].sceneIds, ['a', 'b']);
    assert.equal(groups[0].startFrame, 0);
    assert.equal(groups[0].endFrame, 53);
    assert.equal(groups[1].id, 'c');
    assert.deepEqual(groups[1].sceneIds, ['c']);
    assert.equal(groups[1].startFrame, 54);
    assert.equal(groups[1].endFrame, 77);
  });
});

describe('validateTimeline', () => {
  it('validates the built-in self-contained default demo', () => {
    const timelinePath = path.join(REPO_ROOT, 'src', 'timeline.json');
    const mediaDir = path.join(REPO_ROOT, 'public');
    const res = validateTimeline(timelinePath, mediaDir, REPO_ROOT);
    assert.equal(res.ok, true, res.errors.join('; '));
    assert.equal(res.summary.scenes, 4);
    assert.equal(res.summary.frames, 258);
  });

  it('rejects invalid timelines', () => {
    const dir = makeTempDir('sf-val-bad-');
    const timelinePath = path.join(dir, 'timeline.json');
    fs.writeFileSync(timelinePath, JSON.stringify({fps: -1, scenes: []}), 'utf8');
    const res = validateTimeline(timelinePath, path.join(dir, 'media'), dir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.length >= 2);
  });

  it('validates hyperframe scenes for missing html, .html file, and directory with index.html', () => {
    const dir = makeTempDir('sf-val-hf-');
    const mediaDir = path.join(dir, 'media');
    fs.mkdirSync(mediaDir, {recursive: true});
    const timelinePath = path.join(dir, 'timeline.json');

    // Missing html path
    fs.writeFileSync(
      timelinePath,
      JSON.stringify({
        fps: 30,
        scenes: [{id: 'hf', type: 'hyperframe', html: 'beats/hero/index.html', durationFrames: 30}],
      }),
      'utf8',
    );
    let res = validateTimeline(timelinePath, mediaDir, dir);
    assert.equal(res.ok, false);
    assert.match(res.errors[0], /not found/);

    // Directory containing index.html
    const beatDir = path.join(dir, 'beats', 'hero');
    fs.mkdirSync(beatDir, {recursive: true});
    fs.writeFileSync(path.join(beatDir, 'index.html'), '<!doctype html><html></html>', 'utf8');

    res = validateTimeline(timelinePath, mediaDir, dir);
    assert.equal(res.ok, true, res.errors.join('; '));

    fs.writeFileSync(
      timelinePath,
      JSON.stringify({
        fps: 30,
        scenes: [{id: 'hf', type: 'hyperframe', html: 'beats/hero', durationFrames: 30}],
      }),
      'utf8',
    );
    res = validateTimeline(timelinePath, mediaDir, dir);
    assert.equal(res.ok, true, res.errors.join('; '));
  });
});

describe('resolveProject', () => {
  it('resolves valid simple and nested slugs under OUTPUT_ROOT', () => {
    const simple = resolveProject('demo-video');
    assert.equal(simple.slug, 'demo-video');
    assert.equal(simple.dir, path.join(OUTPUT_ROOT, 'demo-video'));
    assert.equal(simple.beatsDir, path.join(OUTPUT_ROOT, 'demo-video', 'beats'));
    assert.equal(simple.cacheDir, path.join(OUTPUT_ROOT, 'demo-video', '.cache'));

    const nested = resolveProject('acme/launch-short');
    assert.equal(nested.slug, 'acme/launch-short');
    assert.equal(nested.dir, path.join(OUTPUT_ROOT, 'acme', 'launch-short'));
    assert.equal(nested.outDir, nested.dir);
    assert.equal(nested.defaultOutFile, path.join(OUTPUT_ROOT, 'acme', 'launch-short', 'launch-short.mp4'));
  });

  it('rejects invalid slugs', () => {
    assert.throws(() => resolveProject('../escape'), /Invalid project slug/);
    assert.throws(() => resolveProject('Bad Slug!'), /Invalid project slug/);
  });
});

describe('cli', () => {
  const cliPath = path.join(REPO_ROOT, 'bin', 'shortforge.mjs');
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));

  function runCli(args) {
    return spawnSync(process.execPath, [cliPath, ...args], {encoding: 'utf8'});
  }

  it('prints updated help output', () => {
    const res = runCli(['--help']);
    assert.equal(res.status, 0, res.stderr);
    for (const token of ['doctor', 'catalog', 'storyboard', 'roughcut', 'render']) {
      assert.match(res.stdout, new RegExp(`\\b${token}\\b`));
    }
  });

  it('prints version for --version and -v', () => {
    for (const flag of ['--version', '-v']) {
      const res = runCli([flag]);
      assert.equal(res.status, 0, res.stderr);
      assert.equal(res.stdout.trim(), `shortforge ${pkg.version}`);
    }
  });

  it('prints the motion kit catalog', () => {
    const res = runCli(['catalog']);
    assert.equal(res.status, 0, res.stderr);
    for (const token of ['hyperframe', 'overlay-wipe', 'definition-card']) {
      assert.ok(res.stdout.includes(token), `expected catalog to include "${token}"`);
    }
  });

  it('supports -h and help <command> for every command without stale usage text', () => {
    const commands = [
      'init',
      'new',
      'ingest',
      'jumpcut',
      'transcribe',
      'tts',
      'validate',
      'storyboard',
      'roughcut',
      'studio',
      'render',
      'master-audio',
      'doctor',
      'catalog',
    ];

    for (const cmd of commands) {
      for (const args of [[cmd, '-h'], ['help', cmd]]) {
        const res = runCli(args);
        assert.equal(res.status, 0, `${args.join(' ')} failed: ${res.stderr}`);
        assert.ok(!res.stdout.includes('node scripts/'), `${args.join(' ')} contains stale "node scripts/"`);
        assert.ok(!res.stdout.includes('out/<slug>.mp4'), `${args.join(' ')} contains stale "out/<slug>.mp4"`);
      }
    }
  });
});
