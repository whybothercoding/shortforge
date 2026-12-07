# ShortForge

**Local, deterministic, agent-driven video production kit and CLI** built on **Remotion + `ffmpeg` + `yt-dlp` + `playwright-cli` + `mlx-whisper` + `mlx-audio`**.

Author a declarative `timeline.json` in any folder, ingest or synthesize your media locally, preview in Remotion Studio, and render mastered, QA-verified MP4s — with zero SaaS dependencies and 100% frame-accurate animations.

---

## Highlights

### Deterministic Motion Kit (`src/kit/`)
All animations are strictly frame-driven (`useCurrentFrame()`, `interpolate()`, `spring()`, `presentationProgress`) — no wall-clock timers or CSS `@keyframes`. See [src/kit/CATALOG.md](src/kit/CATALOG.md) for the full schema.

- **10 Scene Rigs**: `screen`, `github-readme`, `youtube-clip`, `ken-burns`, `kinetic-type`, `bullet-panel`, `split-screen`, `metric-card`, `video-bg`, `outro`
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

---

## Prerequisites

- **Node.js** (v20+ recommended) & **npm**
- **`ffmpeg` / `ffprobe`**
- **Google Chrome** (used by Remotion via `--browser-executable` on macOS)
- **Optional** (for ingestion, transcription, and TTS): [`uv` / `uvx`](https://docs.astral.sh/uv/) (`yt-dlp`, `mlx-whisper`, `mlx-audio`, `edge-tts`) and `playwright-cli`

Run `make doctor` inside the repo to verify your local toolchain.

---

## Quick Start (Global CLI)

Clone, install dependencies, and link `shortforge` globally once:

```bash
git clone https://github.com/whybothercoding/shortforge.git
cd shortforge
npm install
npm link
```

Then run `shortforge` from **any folder** — it reads and writes `./timeline.json`, `./media/`, and `./out/` in your current working directory:

```bash
mkdir my-video && cd my-video
shortforge init --preset 9:16
shortforge validate
shortforge studio
shortforge render
```

> Inside the ShortForge repo itself, `shortforge` (and `npm run <script>`) also supports `--project <slug>` to target `projects/<slug>/`, or defaults to the built-in `src/timeline.json` + `public/` demo.

---

## Example `timeline.json`

```json
{
  "fps": 30,
  "preset": "9:16",
  "theme": {
    "mode": "dark",
    "accent": "#6366f1"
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
      "id": "closing",
      "type": "outro",
      "durationFrames": 90,
      "title": "100% Local",
      "subtitle": "Frame-accurate Remotion + ffmpeg",
      "badge": "BUILT WITH SHORTFORGE",
      "textEffect": "slide-up"
    }
  ]
}
```

---

## CLI Reference

| Command | Purpose |
| --- | --- |
| `shortforge init [--preset 9:16\|16:9\|1:1\|4:5]` | Initialize `./timeline.json`, `./media/`, and `./out/` in the current folder |
| `shortforge new <slug> [--preset ...]` | Create a new project folder (or `projects/<slug>/` when inside the repo) |
| `shortforge ingest <screen\|youtube\|web\|audio> [options]` | Normalize or capture media into `media/` |
| `shortforge jumpcut --input <video> [--dry-run]` | Auto-splice detected silences out of talking-head video |
| `shortforge transcribe --input <file> [--prompt "..."] [--trim-silence]` | Generate word-level `captions.json` via `mlx-whisper` |
| `shortforge tts --text "..." [--provider auto\|edge\|mlx\|elevenlabs] [--lang en\|el]` | Synthesize voiceover audio into `media/` |
| `shortforge validate [--project <slug>]` | Validate `timeline.json`, media paths, and hydrate `captions.src` |
| `shortforge studio [--project <slug>]` | Launch Remotion Studio with the project's `media/` and `timeline.json` |
| `shortforge render [--out <path>] [--no-master] [--skip-qa]` | Render H.264 MP4, master audio to `-14 LUFS`, and run `ffprobe` + contact-sheet QA |
| `shortforge master-audio --video <in> --out <out> [options]` | Standalone `ffmpeg` VO cleanup, sidechain ducking, fade-out, and `-14 LUFS` pass |
| `shortforge help [command]` | Show top-level or command-specific help (`shortforge <cmd> --help` also works) |

---

## Project Layout

```text
shortforge/
├── bin/shortforge.mjs        # Global CLI dispatcher
├── scripts/                  # Pipeline scripts (ingest, jumpcut, transcribe, tts, validate, studio, render, master-audio)
│   └── lib/project.mjs       # Directory-aware project & Remotion path resolution
├── src/
│   ├── kit/                  # Deterministic Remotion motion kit + CATALOG.md
│   ├── ShortComposition.tsx  # Main Remotion composition
│   ├── Root.tsx              # Composition registration
│   └── timeline.json         # Built-in demo timeline (with assets in public/)
├── Makefile                  # Repo-local shortcuts (make doctor, make render, ...)
└── package.json
```

---

## Make Shortcuts

```bash
make help
make doctor
make new P=my-short PRESET=9:16
make tts TEXT="Hello world" P=my-short LANG=en
make render P=my-short
```
