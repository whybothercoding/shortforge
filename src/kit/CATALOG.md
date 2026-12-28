# Video Motion Kit (`src/kit/`)

Deterministic, frame-driven Remotion primitives (zero `motion`/`framer-motion` wall-clock runtime or CSS `@keyframes`).

## Transitions (`transitionAfter.type`) — 7
- `overlay-wipe` — angled gradient panel sweeps across the cut (uses `theme.accent` -> `theme.accentSecondary`)
- `portal-zoom` — circular `clip-path` portal expansion with scale punch
- `flash` — warm/white light-leak burst at cut midpoint
- `tile-dissolve` — 4×6 deterministic tile clip-path reveal (single video mount)
- `elastic-slide` — horizontal slide with `Easing.back(1.4)` overshoot
- `blur-crossfade` — smooth blur + opacity crossfade across the cut
- `flip-card` — 3D perspective `rotateY` card flip (`backfaceVisibility: 'hidden'`)

## Text Effects (`textEffect`) — 6
- `slide-up` — masked spring rise (default)
- `curtain-reveal` — sweeping accent bar uncovers each line
- `scramble-text` — deterministic glyph scramble locking left-to-right
- `glitch-text` — brief cyan/magenta RGB split + slice jitter
- `word-pop` — word-by-word spring scale + blur-to-sharp entrance
- `typewriter` — deterministic character reveal with blinking accent cursor

> `badge`, `title`, and `subtitle` are all optional on every `SceneSpec` (omitting all three hides the lower-third heading).

## Aspect Ratio Presets (`preset`)
- `9:16` — `1080×1920` vertical short (default)
- `16:9` — `1920×1080` landscape widescreen
- `1:1` — `1080×1080` square feed
- `4:5` — `1080×1350` portrait feed
- Optional `width` / `height` on `TimelineSpec` override `preset`.

## Scene Rigs (`type`) — 11
- `screen` — zoomed 16:9 screen recording (`zoom`, `callout?`, `startFrom?`, `endAt?`, `muted?`, `volume?`)
- `github-readme` — framed browser card with vertical scroll (`scroll`, `tilt25d?`, `url?`)
- `youtube-clip` — centered 16:9 card over blurred ambient fill (`startFrom?`, `endAt?`, `muted?`, `volume?`)
- `ken-burns` — full-bleed still image with deterministic pan & zoom (`kenBurns?`)
- `outro` — radial-gradient closing card
- `kinetic-type` — full-screen editorial typography (`kinetic: { kicker?, lines, highlightWord?, align? }`)
- `bullet-panel` — branded card with staggered spring bullets (`bullets: [{ icon?, text, subtext?, revealAtFrame? }]`, optional dimmed `src`)
- `split-screen` — responsive 2-panel image/video comparison (`panels: [SplitPanel, SplitPanel]`) with animated accent divider
- `metric-card` — eased KPI count-up (`metric: { value, prefix?, suffix?, decimals?, label, delta? }`) or editorial pull-quote (`quote: { text, author, role? }`)
- `video-bg` — full-bleed `objectFit: 'cover'` video clip (`startFrom?`, `endAt?`, `muted?`, `volume?`, `zoom?`)
- `hyperframe` — hybrid HyperFrames HTML/CSS/GSAP beat (`html: "beats/<id>/index.html"` or directory containing `index.html`). Auto-rendered & cached via `npx hyperframes render` into `media/.hyperframes/` and composited inside `<VideoBgScene>` with full access to transitions, overlays, `faceBubble`, `brandLogo`, captions, and audio mastering.

## Floating Overlays (`scene.overlay`) — 3
Rendered inside any scene with spring entrance (`startFrame?`, default `10`) and exit (`endFrame?`, default `durationFrames - 8`) at `position?: 'top' | 'center' | 'bottom'`:
- `definition-card` — `{ kind: 'definition-card', term, definition }`
- `chat-card` — `{ kind: 'chat-card', author, handle?, message, avatarText? }`
- `notification-stack` — `{ kind: 'notification-stack', items: [{ app, title, body?, time?, revealAtFrame? }] }`

## Face Bubble Overlay (`faceBubble`)
- `faceBubble?: { src, position?, shape?, size?, borderColor?, startFrom?, endAt?, muted?, volume? }` — composition-level PiP talking-head `<OffthreadVideo>` kept mounted across cuts (`position`: `'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'hidden'`, default `'top-right'`; `shape`: `'circle' | 'rounded'`).
- Per-scene `scene.faceBubble?: { position?, shape?, size? }` spring-animates between corners, shapes, sizes, and `hidden`.

## Audio & Captions (`TimelineSpec`)
- `audio?: { src, volume, fadeOutSec? }` — optional background music track (`fadeOutSec` defaults to `1.2`s during mastering)
- `voiceover?: { src, volume? }` — optional voiceover track (cleaned & sidechain-ducks music during mastering to `-14 LUFS`)
- `captions?: { src?, words?, style?, position?, maxWordsPerLine?, highlightColor? }` — deterministic word-synced overlay (`style`: `'karaoke' | 'pill'`, `position`: `'bottom' | 'center'`). Inherits `theme.fontFamily`, `theme.radius` (`pillRadius`), and `theme.accent` (when `highlightColor` is omitted).

## Brand Logo Overlay (`brandLogo`)
- `brandLogo?: { src, position?, width?, opacity?, hideOnOutro? }` — persistent composition-level corner `<Img>` anchored to `position` (`'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'`, default `'top-left'`), `width` (default `140` landscape / `120` portrait), `opacity` (default `0.9`), and optional `hideOnOutro` fade-out when an `outro` scene is active.

## Theme (`theme`)
- `theme?: { mode?, accent?, accentSecondary?, background?, surface?, surfaceGlow?, ink?, mutedInk?, scrim?, fontFamily?, displayFontFamily?, fontUrl?, radius?, borderStyle?, borderColor? }` — supports `'dark'` (default) and `'light'` modes plus full brand identity tokens across all scenes, headings, transitions, captions, and overlays:
  - `fontFamily` / `displayFontFamily` / `fontUrl` — body UI font stack, heading/kinetic/KPI display stack (defaults to `fontFamily`), and optional stylesheet URL injected once at composition level.
  - `radius` — `'sharp' | 'subtle' | 'rounded' | 'pill'` or non-negative number (derives `cardRadius`, `badgeRadius`, `pillRadius`).
  - `borderStyle` / `borderColor` — `'subtle'` (default soft 1.5px border + drop shadow), `'crisp'` (2px solid border + sharp offset shadow), or `'none'`.
