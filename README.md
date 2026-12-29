# ShortForge

**Local, deterministic, agent-driven video production kit and CLI** built on **Remotion + `ffmpeg` + `yt-dlp` + `playwright-cli` + `mlx-whisper` + `mlx-audio`**.

Author a declarative `timeline.json` in any folder, ingest or synthesize your media locally, preview in Remotion Studio, and render mastered, QA-verified MP4s — with zero SaaS dependencies and 100% frame-accurate animations.

---

## Highlights

### Deterministic Motion Kit (`src/kit/`)
All animations are strictly frame-driven (`useCurrentFrame()`, `interpolate()`, `spring()`, `presentationProgress`) — no wall-clock timers or CSS `@keyframes`. See [src/kit/CATALOG.md](src/kit/CATALOG.md) for the full schema.

- **11 Scene Rigs**: `screen`, `github-readme`, `youtube-clip`, `ken-burns`, `kinetic-type`, `bullet-panel`, `split-screen`, `metric-card`, `video-bg`, `outro`, `hyperframe` (hybrid HTML/CSS/GSAP beats via HyperFrames)
- **7 Transitions**: `overlay-wipe`, `portal-zoom`, `flash`, `tile-dissolve`, `elastic-slide`, `blur-crossfade`, `flip-card`
- **6 Text Effects**: `slide-up`, `curtain-reveal`, `scramble-text`, `glitch-text`, `word-pop`, `typewriter`
- **3 Floating Overlays**: `definition-card`, `chat-card`, `notification-stack`
- **Composition Overlays**: movable PiP `faceBubble` across scenes, persistent corner `brandLogo`, and word-synced `captions` (`karaoke` / `pill`)
- **Full Brand Theming**: `dark` / `light` modes, custom `fontFamily` / `displayFontFamily` / `fontUrl`, `radius`, `borderStyle`, and `accent` tokens
- **Aspect Ratio Presets**: `9:16` (`1080×1920`), `16:9` (`1920×1080`), `1:1` (`1080×1080`), `4:5` (`1080×1350`), or custom `width` / `height`

### Local Media & Mastering Pipeline
- **Ingest (`ingest`)**: Normalize screen recordings to 30fps H.264/AAC, slice YouTube B-roll (`yt-dlp`), capture high-DPI web/GitHub screenshots (`playwright-cli`), or prep audio tracks (`ffmpeg`).
- **Auto-Jumpcut (`jumpcut`)**: Detect silences via `ffmpeg silencedetect` and splice talking-head videos cleanly.
- **Transcription (`transcribe`)**: Generate word-level `captions.json` locally via `mlx-whisper`, with optional `--prompt` / `--script` spelling guidance.
- **Multi-Provider TTS (`tts`)**: Synthesize voiceovers locally via `mlx-audio` (Chatterbox Multilingual voice cloning in English, Greek, etc.), `edge-tts` neural voices, or ElevenLabs (`ELEVENLABS_API_KEY`).
- **Mastering & QA (`render` / `master-audio`)**: High-pass + compression on VO, sidechain music ducking, fade-out, `-14 LUFS` loudness normalization, `ffprobe` codec/resolution/duration checks, and a 3×2 QA contact sheet (`<slug>-qa-sheet.jpg`).
- **Pre-Render Storyboard (`storyboard`)**: Midpoint JPEG stills per scene, tiled contact sheet (`<slug>-storyboard.jpg`), and a self-contained HTML review board (`<slug>-storyboard.html`) before committing to a full render.
- **Beat-Cached & Partial Renders (`render --scene | --frames | --cached`)**: Iterate on single beats or reuse cached transition-safe beat groups via `ffmpeg` concat.
- **Reusable Rough-Cut Player (`roughcut`)**: Local HTTP player with transcript keep/cut toggling, keyboard shortcuts, and headless `--apply` splicing via `ffmpeg`.
- **Agent Skill (`SKILL.md`)**: Ready-to-use end-to-end deterministic workflow instructions for coding agents.

---

## Installation Guide

### 1. System Prerequisites

ShortForge is built for macOS (Apple Silicon recommended for `mlx-whisper` / `mlx-audio`, though `edge-tts` and Remotion rendering work anywhere).

- **Node.js** (v20+ recommended) & **npm**
- **`ffmpeg` / `ffprobe`** (media normalization, jumpcut, mastering, QA)
- **Google Chrome** at `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` (used by Remotion via `--browser-executable`)
- **Optional** (for ingestion, transcription, and TTS):
  - [`uv` / `uvx`](https://docs.astral.sh/uv/) — runs `yt-dlp`, `mlx-whisper`, `mlx-audio`, and `edge-tts` on demand without polluting global Python
  - `playwright-cli` — for `shortforge ingest web` high-DPI screenshots

Install the macOS toolchain with Homebrew:

```bash
brew install node ffmpeg uv
brew install --cask google-chrome
```

### 2. Install ShortForge & Link the Global CLI

```bash
git clone https://github.com/whybothercoding/shortforge.git
cd shortforge
npm install
npm link
```

Verify your toolchain and global CLI:

```bash
make doctor
shortforge help
```

> **Note:** `shortforge` runs directly from your repo checkout via `npm link`. Pulling updates in the repo immediately updates the global CLI.

---

## Usage Guide (Step-by-Step)

You can run `shortforge` inside **any directory** — it reads `./timeline.json` and `./media/` in your current working directory. Renders always land in the shared output folder `~/Documents/tools/media/output/<folder-name>/` (override the root with `$MEDIA_OUTPUT_DIR`, one render with `--out`).

> Inside the ShortForge repo itself, you can also pass `--project <slug>` to manage projects under `~/Documents/tools/media/output/<slug>/`, or omit it to use the built-in `src/timeline.json` demo.

### Step 1: Initialize a Project Folder

```bash
mkdir my-launch-short && cd my-launch-short
shortforge init --preset 9:16
```

This creates:
- `raw/` (untouched source recordings & voice memos)
- `references/` (style references, screenshots, inspiration clips)
- `b-roll/` (downloaded or captured B-roll before normalization)
- `beats/` (optional HyperFrames HTML/CSS/GSAP beat folders)
- `media/` (your normalized video, audio, image, and `captions.json` assets)
- `timeline.json` (starter timeline)

Supported presets: `9:16` (default), `16:9`, `1:1`, `4:5`.

### Step 2: Ingest Media (and Optional Jumpcut)

Bring raw recordings, YouTube B-roll, web screenshots, or music into `media/`:

```bash
# Normalize a screen recording to 30fps H.264/AAC
shortforge ingest screen --input ~/Movies/demo.mov --name screen.mp4

# Download & slice a YouTube section (requires uvx yt-dlp)
shortforge ingest youtube --url "https://youtu.be/..." --section "*0:15-0:25" --name broll.mp4

# Capture a high-DPI web/GitHub screenshot (requires playwright-cli)
shortforge ingest web --url "https://github.com/whybothercoding/shortforge" --name repo.png

# Prepare a background music track (AAC .m4a or 48kHz PCM .wav)
shortforge ingest audio --input ~/Music/bed.mp3 --name music.m4a
```

If you have a talking-head clip with pauses, auto-splice silences into `media/face-cut.mp4`:

```bash
# Preview detected cuts first
shortforge jumpcut --input ~/Movies/talking-head.mov --dry-run

# Encode jump-cut clip into media/
shortforge jumpcut --input ~/Movies/talking-head.mov --name face-cut.mp4
```

### Step 3: Generate or Add Voiceover (`tts`)

Synthesize `media/vo.wav` using one of three providers:

```bash
# Auto: uses mlx voice cloning if voices/default.wav exists, otherwise Edge neural TTS
shortforge tts --text "Stop editing timelines by hand." --name vo.wav

# Edge TTS (free neural voices, supports --voice male|female|<voiceName>)
shortforge tts --provider edge --lang en --voice male --speed 1.05 --text "Hello world."

# Local MLX voice cloning (uses ./voices/default.wav, repo voices/default.wav, or --voice <wav>)
shortforge tts --provider mlx --lang en --voice ~/voices/me.wav --file script.txt --name vo.wav

# ElevenLabs (requires ELEVENLABS_API_KEY env var)
ELEVENLABS_API_KEY=... shortforge tts --provider elevenlabs --file script.txt --name vo.wav
```

### Step 4: Transcribe Word-Synced Captions (`transcribe`)

Generate `media/captions.json` with word-level timestamps via `mlx-whisper`:

```bash
shortforge transcribe --input media/vo.wav --script script.txt --trim-silence
```

Passing `--script script.txt` (or `--prompt "..."`) guides Whisper on product names, acronyms, and spelling.

### Step 5: Author `timeline.json`

Edit `timeline.json` using any combination of scene rigs, transitions, text effects, overlays, and theme tokens from [src/kit/CATALOG.md](src/kit/CATALOG.md). Media paths are relative to `media/`:

```json
{
  "fps": 30,
  "preset": "9:16",
  "theme": {
    "mode": "dark",
    "accent": "#6366f1",
    "radius": "rounded"
  },
  "audio": {
    "src": "music.m4a",
    "volume": 0.85,
    "fadeOutSec": 1.2
  },
  "voiceover": {
    "src": "vo.wav",
    "volume": 1
  },
  "captions": {
    "src": "captions.json",
    "style": "karaoke",
    "position": "bottom"
  },
  "scenes": [
    {
      "id": "hook",
      "type": "kinetic-type",
      "durationFrames": 90,
      "kinetic": {
        "kicker": "SHORTFORGE",
        "lines": ["Declarative", "Video Pipeline"],
        "highlightWord": "Pipeline"
      },
      "transitionAfter": {
        "type": "overlay-wipe",
        "durationFrames": 18
      }
    },
    {
      "id": "demo",
      "type": "screen",
      "src": "screen.mp4",
      "durationFrames": 150,
      "badge": "01 · DEMO",
      "title": "Frame-Accurate Motion",
      "subtitle": "Zero SaaS · 100% Local",
      "textEffect": "slide-up",
      "transitionAfter": {
        "type": "portal-zoom",
        "durationFrames": 18
      }
    },
    {
      "id": "closing",
      "type": "outro",
      "durationFrames": 75,
      "title": "Built with ShortForge",
      "subtitle": "timeline.json -> mastered MP4",
      "badge": "OPEN SOURCE",
      "textEffect": "word-pop"
    }
  ]
}
```

### Step 6: Validate, Storyboard, Preview, and Render

```bash
# Check schema, media files, and caption hydration
shortforge validate

# Generate per-scene midpoint stills + contact sheet + HTML storyboard
shortforge storyboard

# Open interactive Remotion Studio preview
shortforge studio

# Iterate on a single beat
shortforge render --scene demo

# Render H.264 MP4 (or add --cached to reuse unchanged beat groups), master audio to -14 LUFS, and run QA
shortforge render --cached
```

Your finished video and QA sheet land in `~/Documents/tools/media/output/<folder-name>/`:
- `<folder-name>.mp4` (or pass `--out path/to/final.mp4`)
- `<folder-name>-qa-sheet.jpg` (3×2 frame contact sheet)

---

## CLI Reference

| Command | Purpose |
| --- | --- |
| `shortforge init [--preset 9:16\|16:9\|1:1\|4:5]` | Initialize `./timeline.json` and `./media/` in the current folder (renders go to the shared output folder) |
| `shortforge new <slug> [--preset ...]` | Create a new project folder (or `~/Documents/tools/media/output/<slug>/` when inside the repo) |
| `shortforge doctor` | Verify the local toolchain (`node`, `npx`, `ffmpeg`, `ffprobe`, `yt-dlp`, `uvx`, `playwright-cli`, Chrome) |
| `shortforge catalog` | Print the motion kit catalog (scene rigs, transitions, text effects, overlays, theming, presets) |
| `shortforge ingest <screen\|youtube\|web\|audio> [options]` | Normalize or capture media into `media/` |
| `shortforge jumpcut --input <video> [--dry-run]` | Auto-splice detected silences out of talking-head video |
| `shortforge transcribe --input <file> [--prompt "..."] [--script <path>] [--trim-silence]` | Generate word-level `captions.json` via `mlx-whisper` |
| `shortforge tts --text "..." \| --file <path> [--provider auto\|edge\|mlx\|elevenlabs] [--lang en\|el]` | Synthesize voiceover audio into `media/` |
| `shortforge validate [--project <slug>]` | Validate `timeline.json`, media paths, and hydrate `captions.src` |
| `shortforge storyboard [--out <dir>]` | Render per-scene midpoint stills, contact sheet, and HTML storyboard |
| `shortforge roughcut --input <video> [--apply <json>]` | Launch local rough-cut player or splice segments headlessly into `media/` |
| `shortforge studio [--project <slug>]` | Launch Remotion Studio with the project's `media/` and `timeline.json` |
| `shortforge render [--scene <id>\|--frames <a-b>\|--cached] [--out <path>] [--crf <n>] [--no-master] [--skip-qa]` | Render H.264 MP4 (full, partial, or beat-cached), master audio to `-14 LUFS`, and run `ffprobe` + QA |
| `shortforge master-audio --video <in> --out <out> [options]` | Standalone `ffmpeg` VO cleanup, sidechain ducking, fade-out, and `-14 LUFS` pass |
| `shortforge help [command]` | Show top-level or command-specific help (`shortforge <cmd> --help` also works) |
| `shortforge --version` | Print the ShortForge CLI version (`-v` also works) |

---

## Project Layout

```text
shortforge/
├── bin/shortforge.mjs        # Global CLI dispatcher
├── scripts/                  # Pipeline scripts (ingest, jumpcut, transcribe, tts, roughcut, validate, storyboard, studio, render, master-audio)
│   └── lib/                  # Project resolution, frame/beat math, HyperFrames adapter, rough-cut player UI
├── src/
│   ├── kit/                  # Deterministic Remotion motion kit + CATALOG.md
│   ├── ShortComposition.tsx  # Main Remotion composition
│   ├── Root.tsx              # Composition registration
│   └── timeline.json         # Self-contained built-in demo timeline
├── test/                     # node:test unit tests
├── SKILL.md                  # Reusable agent workflow instructions
├── Makefile                  # Repo-local shortcuts (make doctor, make render, ...)
└── package.json
```

---

## Make Shortcuts (Repo-Local)

```bash
make help
make doctor
make new P=my-short PRESET=9:16
make tts TEXT="Hello world" P=my-short LANG=en
make render P=my-short
```

## License

MIT (see [LICENSE](LICENSE)) for the shortforge code. Remotion, a dependency, keeps its own [licence terms](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md): some companies need a paid Remotion licence.
