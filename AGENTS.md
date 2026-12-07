# ShortForge

Local agent-driven video generation kit (`remotion` + `@remotion/transitions` + `ffmpeg` + `playwright-cli` + `uvx yt-dlp` + `uvx mlx-whisper` + `uvx mlx-audio`).

## Commands

- Type-check: `npm run typecheck`
- New project: `npm run new-project -- <slug> [--preset 9:16|16:9|1:1|4:5]`
- Ingest media: `npm run ingest -- <screen|youtube|web|audio> [options]`
- Transcribe VO: `npm run transcribe -- --input <file> [--project <slug>] [--prompt "..." | --script <path>] [--trim-silence]`
- Multi-provider TTS: `npm run tts -- --text "..." [--provider auto|edge|mlx|elevenlabs] [--lang en|el] [--voice <val>] [--project <slug>]` (`auto` uses `mlx` with `voices/default.wav` or local `--voice` file, else `edge`)
- Validate timeline: `npm run validate [-- --project <slug>]`
- Interactive preview: `npm run studio [-- --project <slug>]`
- Render + master + QA: `npm run render [-- --project <slug>] [--no-master] [--skip-qa]` (uses system Chrome via `--browser-executable` because Remotion's bundled `chrome-headless-shell` stalls on `requestAnimationFrame` here)
- Standalone audio master: `npm run master-audio -- --video <in> --out <out> [options]`

## Rules

- Check `src/kit/CATALOG.md` before adding new transitions, text effects, or scene rigs.
- Keep all animations deterministic and frame-driven (`useCurrentFrame()`, `interpolate()`, `spring()`, `presentationProgress`). Never use CSS `@keyframes`, `requestAnimationFrame`, `Math.random()`, or wall-clock libraries like `motion` / `framer-motion`.
- Keep per-project editorial state and media isolated in `projects/<slug>/timeline.json` and `projects/<slug>/media/` (`src/timeline.json` + `public/` is the default demo), separate from rendering components in `src/kit/`.
