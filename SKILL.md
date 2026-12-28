---
name: shortforge
description: Produce deterministic local videos using ShortForge (Remotion rigs, optional on-demand HyperFrames HTML/CSS/GSAP beats, ffmpeg mastering, whisper transcription, TTS, storyboard, roughcut player, and beat-cached renders). Use when creating, editing, storyboarding, or rendering a ShortForge video project.
---

# ShortForge Agent Skill

Deterministic, local-first video production workflow combining **Remotion** scene rigs, optional **HyperFrames** HTML/CSS/GSAP beats, **FFmpeg** mastering/concat, **mlx-whisper** transcription, and **mlx-audio / edge-tts** voiceovers.

## Project Folder Layout

Created by `shortforge init` (in the current folder) or `shortforge new <slug>`:

```text
<project>/
├── raw/         # Untouched source recordings & voice memos
├── references/  # Style references, screenshots, inspiration clips
├── b-roll/      # Downloaded or captured B-roll before normalization
├── beats/       # Optional HyperFrames HTML/CSS/GSAP beat folders (e.g. beats/hero/index.html)
├── media/       # Normalized, render-ready assets referenced by timeline.json
├── .cache/      # Cached beat-group MP4 renders (gitignored)
└── timeline.json
```

Renders and storyboards land in `$MEDIA_OUTPUT_DIR/shortforge/<slug>/out/` (default `../output/shortforge/<slug>/out/`).

## Predictable Workflow

1. **Inspect assets**: Check `raw/`, `references/`, `b-roll/`, and `beats/`. Never overwrite files in `raw/`.
2. **Prepare media**:
   - Screen recording: `shortforge ingest screen --input raw/demo.mov --name screen.mp4`
   - YouTube B-roll: `shortforge ingest youtube --url "<url>" --section "*0:10-0:20" --name broll.mp4`
   - Web capture: `shortforge ingest web --url "<url>" --name page.png`
   - Music bed: `shortforge ingest audio --input raw/bed.mp3 --name music.m4a`
   - Talking-head silence removal: `shortforge jumpcut --input raw/talk.mov --name face-cut.mp4`
   - Transcription: `shortforge transcribe --input media/face-cut.mp4` (writes `media/captions.json`)
   - Voiceover (if scripted): `shortforge tts --file script.txt --name vo.wav`
3. **Optional rough cut**:
   - Interactive player: `shortforge roughcut --input raw/talk.mov` (exports `roughcut.json` and splices `media/roughcut.mp4`)
   - Headless splice: `shortforge roughcut --apply roughcut.json --name roughcut.mp4`
4. **Author `timeline.json`**:
   - Use built-in Remotion scene rigs from `src/kit/CATALOG.md` for repeatable beats.
   - Use `type: "hyperframe"` with `html: "beats/<name>/index.html"` for bespoke HTML/CSS/GSAP/Three.js motion beats. `npx --yes hyperframes render` runs on demand (no pre-install required; zero overhead if unused) and caches outputs into `media/.hyperframes/` before `studio`, `storyboard`, and `render`.
5. **Validate**: `shortforge validate` (must pass before rendering).
6. **Pre-render storyboard**: `shortforge storyboard` — generates per-scene midpoint stills, a tiled contact sheet (`<slug>-storyboard.jpg`), and a visual HTML review board (`<slug>-storyboard.html`) before committing to a full MP4 render.
7. **Iterate on single beats**:
   - `shortforge render --scene <id>` (renders only that scene, skips mastering/QA)
   - `shortforge render --frames <start>-<end>`
8. **Final render**:
   - `shortforge render --cached` (caches unchanged beat groups; adjacent scenes linked by `transitionAfter` are grouped together while hard cuts split groups; concats via `ffmpeg`, masters audio to `-14 LUFS`, runs `ffprobe` + 3×2 QA contact sheet)
   - Or `shortforge render` for a clean full render.

## Rules

- Keep Remotion kit animations strictly frame-driven (`useCurrentFrame()`, `interpolate()`, `spring()`, `presentationProgress`).
- Never use CSS `@keyframes`, `requestAnimationFrame`, `Math.random()`, or wall-clock animation libraries inside `src/kit/`.
- Inside `beats/<name>/index.html`, follow HyperFrames' deterministic frame contract so `npx hyperframes render` captures reproducible frames.
