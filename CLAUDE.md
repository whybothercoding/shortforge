# ShortForge

Local agent-driven video generation kit (`remotion` + `@remotion/transitions` + `ffmpeg` + `playwright-cli` + `uvx yt-dlp` + `uvx mlx-whisper` + `uvx mlx-audio`).

## Commands

- Type-check: `npm run typecheck`
- Global CLI: `shortforge help [command]` (`init`, `new`, `ingest`, `jumpcut`, `transcribe`, `tts`, `validate`, `studio`, `render`, `master-audio`)
- Render (uses system Chrome via `--browser-executable` because Remotion's bundled `chrome-headless-shell` stalls on `requestAnimationFrame` here): `shortforge render` or `npm run render`
- Interactive preview: `shortforge studio` or `npm run studio`

## Rules

- Check `src/kit/CATALOG.md` before adding new transitions, text effects, or scene rigs.
- Keep all animations deterministic and frame-driven (`useCurrentFrame()`, `interpolate()`, `spring()`, `presentationProgress`). Never use CSS `@keyframes`, `requestAnimationFrame`, `Math.random()`, or wall-clock libraries like `motion` / `framer-motion`.
- Keep per-project editorial state and media isolated in local project folders (`./timeline.json` + `./media/`) or `projects/<slug>/` (`src/timeline.json` + `public/` is the default demo), separate from rendering components in `src/kit/`.
