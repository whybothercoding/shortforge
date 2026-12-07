# ShortForge

Local, agent-driven video production kit built on **Remotion + `ffmpeg` + `playwright-cli` + `yt-dlp` + `mlx-whisper`**. Editorial state lives per project in `projects/<slug>/timeline.json` (or `src/timeline.json` for the default demo); deterministic frame-driven motion primitives live in `src/kit/`.

## Aspect Ratio Presets

Set `"preset"` on `timeline.json` (or override with explicit `width` / `height`):
- `9:16` — `1080×1920` vertical short (default)
- `16:9` — `1920×1080` landscape widescreen
- `1:1` — `1080×1080` square feed
- `4:5` — `1080×1350` portrait feed

## Production Workflow

1. **Create a project:**
   ```bash
   npm run new-project -- my-video --preset 9:16
   ```
2. **Ingest media** into `projects/<slug>/media/`:
   ```bash
   npm run ingest -- screen --project my-video --input ~/Movies/recording.mov --name screen.mp4
   npm run ingest -- youtube --project my-video --url "https://youtu.be/..." --section "*0:15-0:25" --name broll.mp4
   npm run ingest -- web --project my-video --url "https://github.com/owner/repo" --name repo.png
   npm run ingest -- audio --project my-video --input ~/Audio/vo.wav --name vo.wav
   ```
3. **Transcribe voiceover (optional):**
   ```bash
   npm run transcribe -- --project my-video --input projects/my-video/media/vo.wav --trim-silence
   ```
4. **Author `projects/<slug>/timeline.json`** using primitives from `src/kit/CATALOG.md`, then validate:
   ```bash
   npm run validate -- --project my-video
   ```
5. **Preview or render + QA:**
   ```bash
   npm run studio -- --project my-video
   npm run render -- --project my-video
   ```
   `render` validates the timeline, renders via system Chrome, runs `ffmpeg` audio mastering (VO high-pass + compression, sidechain music ducking, fade-out, and `-14 LUFS` normalization), verifies codec/resolution/duration/loudness with `ffprobe`, and outputs a 3×2 contact sheet (`<slug>-qa-sheet.jpg`).

## CLI Reference

| Command | Purpose |
| --- | --- |
| `npm run new-project -- <slug> [--preset 9:16\|16:9\|1:1\|4:5]` | Scaffold `projects/<slug>/` with `media/`, `out/`, and starter `timeline.json` |
| `npm run ingest -- <screen\|youtube\|web\|audio> [options]` | Normalize/capture media into `projects/<slug>/media/` (or `public/`) |
| `npm run transcribe -- --input <file> [--project <slug>] [--prompt "..."] [--trim-silence]` | Generate word-level `captions.json` via `mlx-whisper` (`--prompt`/`--script` guides spelling) |
| `npm run validate [-- --project <slug>]` | Validate `timeline.json`, media paths, and hydrate `captions.src` |
| `npm run studio [-- --project <slug>]` | Launch Remotion Studio with project `--public-dir` and `--props` |
| `npm run render [-- --project <slug>] [--no-master] [--skip-qa]` | Render H.264 MP4, master audio to `-14 LUFS`, and run `ffprobe` + contact-sheet QA |
| `npm run master-audio -- --video <in> --out <out> [options]` | Standalone `ffmpeg` VO cleanup, sidechain ducking, fade-out, and `-14 LUFS` pass |
| `npm run jumpcut -- --input <video> [--project <slug>] [--dry-run]` | Auto-splice detected silences out of talking-head video |
| `npm run tts -- --text "..." [--provider auto\|edge\|mlx\|elevenlabs] [--lang en\|el] [--voice <val>] [--project <slug>] [--name vo.wav]` | Multi-provider TTS (`auto` uses `mlx` if `--voice` file or `voices/default.wav` exists, else `edge` neural voices; optional `elevenlabs` via `ELEVENLABS_API_KEY`) |
| `npm run typecheck` | Run `tsc --noEmit` |

## Make Shortcuts

```bash
make help
make doctor
make new P=my-short PRESET=9:16
make tts TEXT="Hello world" P=my-short LANG=en
make render P=my-short
```
