# Video Motion Kit (`src/kit/`)

Deterministic, frame-driven Remotion primitives ported from `matinmonshizadeh/animation-handbook` (zero `motion`/`framer-motion` wall-clock dependencies).

## Transitions (`transitionAfter.type`)
- `overlay-wipe` — angled gradient panel sweeps across the cut
- `portal-zoom` — circular `clip-path` portal expansion with scale punch
- `flash` — warm/white light-leak burst at cut midpoint
- `tile-dissolve` — 4×6 deterministic tile clip-path reveal (single video mount)
- `elastic-slide` — horizontal slide with `Easing.back(1.4)` overshoot

## Text Effects (`textEffect`)
- `slide-up` — masked spring rise (default)
- `curtain-reveal` — sweeping accent bar uncovers each line
- `scramble-text` — deterministic glyph scramble locking left-to-right
- `glitch-text` — brief cyan/magenta RGB split + slice jitter

## Aspect Ratio Presets (`preset`)
- `9:16` — `1080×1920` vertical short (default)
- `16:9` — `1920×1080` landscape widescreen
- `1:1` — `1080×1080` square feed
- `4:5` — `1080×1350` portrait feed
- Optional `width` / `height` on `TimelineSpec` override `preset`.

## Scene Rigs (`type`)
- `screen` — zoomed 16:9 screen recording (`zoom: {from, to, originX, originY}`, `callout?: {x, y, width, height, label?, color?, startFrame?, endFrame?}`, `startFrom?`, `endAt?`, `muted?` (default `true`), `volume?`)
- `github-readme` — framed browser card with vertical scroll (`scroll: {fromY, toY}`, `tilt25d?: boolean`, `url?` (defaults to `'preview'`))
- `youtube-clip` — centered 16:9 card over blurred ambient fill (`startFrom?`, `endAt?`, `muted?` (default `true`), `volume?`)
- `ken-burns` — full-bleed still image with deterministic pan & zoom (`kenBurns?: {fromScale?, toScale?, fromX?, toX?, fromY?, toY?}`)
- `outro` — radial-gradient closing card

## Audio & Captions (`TimelineSpec`)
- `audio?: { src, volume, fadeOutSec? }` — optional background music track (`fadeOutSec` defaults to `1.2`s during mastering)
- `voiceover?: { src, volume? }` — optional voiceover track (default `volume: 1`; cleaned & sidechain-ducks music during mastering to `-14 LUFS`)
- `captions?: { src?, words?, style?, position?, maxWordsPerLine?, highlightColor? }` — deterministic word-synced overlay (`style`: `'karaoke' | 'pill'`, `position`: `'bottom' | 'center'`). `src` points to a `captions.json` file in `mediaDir` (hydrated into `words` at validate/render time) or `words` can be provided inline.

## Face Bubble Overlay (`faceBubble`)
- `faceBubble?: { src, position?, shape?, size?, borderColor?, startFrom?, endAt?, muted?, volume? }` — composition-level PiP talking-head `<OffthreadVideo>` that stays mounted across cuts for continuous lip-sync (`position`: `'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'hidden'`, default `'top-right'`; `shape`: `'circle' | 'rounded'`, default `'circle'`; `size`: diameter/side in px; `muted`: default `true`).
- Per-scene `scene.faceBubble?: { position?, shape?, size? }` overrides defaults and spring-animates smoothly between corners, shapes, sizes, and `hidden` state.

## Theme (`theme`)
- `theme?: { accent?, accentSecondary?, background?, surfaceGlow? }` — optional brand palette applied to badge pills, `curtain-reveal` sweeps, `overlay-wipe` gradients, dark scene canvases, and radial glows (`ReadmeScene`, `OutroScene`).
