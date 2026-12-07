# ShortForge

Local agent-driven video generation kit (`remotion` + `@remotion/transitions` + `ffmpeg` + `playwright-cli` + `uvx yt-dlp`).

## Commands

- Type-check: `npm run typecheck`
- Render: `npm run render` (uses system Chrome via `--browser-executable` because Remotion's bundled `chrome-headless-shell` stalls on `requestAnimationFrame` here)
- Interactive preview: `npx remotion studio`

## Rules

- Check `src/kit/CATALOG.md` before adding new transitions, text effects, or scene rigs.
- Keep all animations deterministic and frame-driven (`useCurrentFrame()`, `interpolate()`, `spring()`, `presentationProgress`). Never use CSS `@keyframes`, `requestAnimationFrame`, `Math.random()`, or wall-clock libraries like `motion` / `framer-motion`.
- Keep editorial state (clips, timing, copy, effect picks) in `src/timeline.json`, separate from rendering components in `src/kit/`.
