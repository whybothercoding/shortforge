# ShortForge

Local agent-driven video generation kit (`remotion` + `@remotion/transitions` + `ffmpeg` + `playwright-cli` + `uvx yt-dlp` + `uvx mlx-whisper` + `uvx mlx-audio`).

## Commands

Global CLI (`shortforge`, linked via `npm link`, operates on `./timeline.json`, `./media/`, `./out/` in any folder, or `--project <slug>` / default demo inside the repo):

- Help: `shortforge help [command]` (or `shortforge <command> --help`)
- Initialize current folder: `shortforge init [--preset 9:16|16:9|1:1|4:5]`
- New project folder: `shortforge new <slug> [--preset 9:16|16:9|1:1|4:5]`
- Ingest media: `shortforge ingest <screen|youtube|web|audio> [options]`
- Auto-jumpcut silences: `shortforge jumpcut --input <video> [--dry-run]`
- Transcribe VO: `shortforge transcribe --input <file> [--prompt "..." | --script <path>] [--trim-silence]`
- Multi-provider TTS: `shortforge tts --text "..." [--provider auto|edge|mlx|elevenlabs] [--lang en|el] [--voice <val>]` (`auto` uses `mlx` with `<project>/voices/default.wav`, `voices/default.wav`, or local `--voice` file, else `edge`)
- Validate timeline: `shortforge validate`
- Interactive preview: `shortforge studio`
- Render + master + QA: `shortforge render [--out <path>] [--no-master] [--skip-qa]` (uses system Chrome via `--browser-executable` because Remotion's bundled `chrome-headless-shell` stalls on `requestAnimationFrame` here)
- Standalone audio master: `shortforge master-audio --video <in> --out <out> [options]`
- Type-check (in repo): `npm run typecheck`

All pipeline commands are also available inside the repo via `npm run <script> -- ...`.

## Rules

- Check `src/kit/CATALOG.md` before adding new transitions, text effects, or scene rigs.
- Keep all animations deterministic and frame-driven (`useCurrentFrame()`, `interpolate()`, `spring()`, `presentationProgress`). Never use CSS `@keyframes`, `requestAnimationFrame`, `Math.random()`, or wall-clock libraries like `motion` / `framer-motion`.
- Keep per-project editorial state and media isolated in local project folders (`./timeline.json` + `./media/`) or `projects/<slug>/` (`src/timeline.json` + `public/` is the default demo), separate from rendering components in `src/kit/`.
