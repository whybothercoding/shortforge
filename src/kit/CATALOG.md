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

## Scene Rigs (`type`)
- `screen` — zoomed 16:9 screen recording (`zoom: {from, to, originX, originY}`, `startFrom?`, `endAt?`, `muted?` (default `true`), `volume?`)
- `github-readme` — framed browser card with vertical scroll (`scroll: {fromY, toY}`, `tilt25d?: boolean`, `url?` (defaults to `'preview'`))
- `youtube-clip` — centered 16:9 card over blurred ambient fill (`startFrom?`, `endAt?`, `muted?` (default `true`), `volume?`)
- `outro` — radial-gradient closing card
