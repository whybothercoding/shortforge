# ShortForge

Local agent-driven video generation kit (Remotion + ffmpeg).

## Commands

Global CLI (`shortforge`, symlinked into `~/.local/bin`, reads `./timeline.json`, `./media/` in any folder, or `--project <slug>` / default demo inside the repo; **every render lands in `~/Documents/tools/media/output/shortforge/<slug>/out/`** (`$MEDIA_OUTPUT_DIR` overrides the shared root; `--out` overrides one render)):

- Subcommands: `shortforge help`. `tts --provider auto` uses `mlx` with `<project>/voices/default.wav`, `voices/default.wav`, or a local `--voice` file, else `edge`.
- `render` uses system Chrome via `--browser-executable`: Remotion's bundled `chrome-headless-shell` stalls on `requestAnimationFrame` here.
- Verify a change: `make doctor` (toolchain), `npm run typecheck`, `shortforge validate`, then a short `shortforge render`; `npm test` is a stub.

## Rules

- Check `src/kit/CATALOG.md` before adding new transitions, text effects, or scene rigs.
- Keep all animations deterministic and frame-driven (`useCurrentFrame()`, `interpolate()`, `spring()`, `presentationProgress`). Never use CSS `@keyframes`, `requestAnimationFrame`, `Math.random()`, or wall-clock libraries like `motion` / `framer-motion`.
- Keep per-project editorial state and media isolated in local project folders (`./timeline.json` + `./media/`) or `tools/media/output/shortforge/<slug>/` / `…/<brand>/<slug>/` (e.g., `--project arketa/arketa-trailer`; `src/timeline.json` + `public/` is the default demo), separate from rendering components in `src/kit/`.
