# ShortForge

Local, agent-driven video production kit built on **Remotion + `ffmpeg` + `playwright-cli` + `yt-dlp`**. Editorial decisions live in `src/timeline.json`; rendering and deterministic motion primitives live in `src/kit/`.

## Workflow

1. **Ingest** media into `public/` (`ffmpeg` for normalization/loudness, `playwright-cli` for web/GitHub captures, `uvx yt-dlp --download-sections` for external B-roll).
2. **Edit plan** in `src/timeline.json` using the typed primitives documented in `src/kit/CATALOG.md`.
3. **Render & self-QA**:
   ```bash
   npm run typecheck
   npm run render        # outputs out/test-short.mp4 via system Chrome
   npx remotion studio   # optional interactive timeline preview
   ```

## Next Steps (Workhorse Roadmap)

1. **Speech & captions pipeline:** Run `mlx-whisper` on voiceover/screen recordings for word-level timestamps -> auto-trim dead air/flubs and drive a synced word-highlight caption component in `src/kit/`.
2. **Audio mastering & ducking:** Standardize an `ffmpeg` audio chain for voiceover cleanup (high-pass + compression), sidechain ducking of background music under speech, and `-14 LUFS` output normalization.
3. **Project isolation (`projects/<slug>/`):** Pass `--props` / project directory to `remotion render` so multiple shorts share one `src/kit/` without overwriting `src/timeline.json` or `public/`.
4. **Ingest CLI (`scripts/ingest.mjs`):** Single command to normalize screen recordings (30fps, H.264), slice YouTube URLs (`uvx yt-dlp --download-sections` with JS challenge solver configured), and capture clean high-DPI web/GitHub screenshots via `playwright-cli`.
5. **Multi-format presets:** Support `9:16` (Shorts/Reels/TikTok) and `16:9` (YouTube) composition presets driven by `timeline.json`.
6. **Expand `src/kit/` selectively:** Port additional high-value effects from `matinmonshizadeh/animation-handbook` (e.g. `outline-to-fill`, `ken-burns`, callout highlight/cursor box for screen recordings). Keep all motion frame-driven (`useCurrentFrame()` / `interpolate()` / `spring()`).
