.DEFAULT_GOAL := help
.PHONY: help doctor typecheck new validate storyboard roughcut studio render transcribe ingest-screen ingest-audio ingest-web ingest-youtube jumpcut tts

PRESET ?= 9:16
CHROME := /Applications/Google Chrome.app/Contents/MacOS/Google Chrome

PROJECT_FLAG := $(if $(P),--project $(P),)
NAME_FLAG := $(if $(NAME),--name "$(NAME)",)
SECTION_FLAG := $(if $(SECTION),--section "$(SECTION)",)

help:
	@echo "ShortForge Make Shortcuts:"
	@echo "  make doctor                                  Verify local toolchain"
	@echo "  make typecheck                               Run TypeScript check"
	@echo "  make new P=<slug> [PRESET=9:16]              Scaffold <slug> in shared output root"
	@echo "  make validate [P=<slug>]                     Validate timeline.json"
	@echo "  make storyboard [P=<slug>]                   Generate per-scene stills & HTML storyboard"
	@echo "  make roughcut IN=<file> [P=<slug>]           Launch local rough-cut player"
	@echo "  make studio [P=<slug>]                       Launch Remotion Studio"
	@echo "  make render [P=<slug>] [FLAGS=\"--no-master\"] Render, master, and QA"
	@echo "  make transcribe IN=<file> [P=<slug>]         Transcribe VO with silence detection"
	@echo "  make ingest-screen IN=<file> [P=<slug>] [NAME=<file>]"
	@echo "  make ingest-audio IN=<file> [P=<slug>] [NAME=<file>]"
	@echo "  make ingest-web URL=<url> [P=<slug>] [NAME=<file>]"
	@echo "  make ingest-youtube URL=<url> [P=<slug>] [NAME=<file>] [SECTION=<*start-end>]"
	@echo "  make jumpcut IN=<file> [P=<slug>] [NAME=<file>] Auto-splice silences out of video"
	@echo "  make tts TEXT=\"...\" | FILE=<path> [P=<slug>] [PROVIDER=auto] [LANG=en] [VOICE=<val>] [NAME=vo.wav]"
	@echo ""
	@echo "Variables: P=<slug>  PRESET=9:16|16:9|1:1|4:5  IN=<file>  URL=<url>  NAME=<file>  SECTION=<*start-end>  TEXT=...  FILE=<path>  PROVIDER=auto|edge|mlx|elevenlabs  LANG=en|el  VOICE=<val>  FLAGS=..."

doctor:
	@missing=0; \
	check_cmd() { \
		if command -v "$$1" >/dev/null 2>&1; then \
			printf "OK       %-16s %s\n" "$$1" "$$(command -v "$$1")"; \
		else \
			printf "MISSING  %-16s (%s)\n" "$$1" "$$2"; \
			missing=1; \
		fi; \
	}; \
	check_cmd node "install Node 24+"; \
	check_cmd ffmpeg "brew install ffmpeg"; \
	check_cmd ffprobe "brew install ffmpeg"; \
	check_cmd yt-dlp "brew install yt-dlp"; \
	check_cmd uvx "brew install uv"; \
	check_cmd playwright-cli "install playwright-cli globally"; \
	if [ -x "$(CHROME)" ]; then \
		printf "OK       %-16s %s\n" "chrome" "$(CHROME)"; \
	else \
		printf "MISSING  %-16s (install Google Chrome at $(CHROME))\n" "chrome"; \
		missing=1; \
	fi; \
	exit $$missing

typecheck:
	npm run typecheck

new:
	@test -n "$(P)" || (echo "Error: P=<slug> is required (e.g. make new P=my-short PRESET=9:16)" && exit 1)
	npm run new-project -- $(P) --preset $(PRESET)

validate:
	npm run validate $(if $(P),-- --project $(P),)

storyboard:
	npm run storyboard $(if $(P),-- --project $(P),)

roughcut:
	@test -n "$(IN)" || (echo "Error: IN=<file> is required" && exit 1)
	npm run roughcut -- --input "$(IN)" $(PROJECT_FLAG)

studio:
	npm run studio $(if $(P),-- --project $(P),)

render:
	npm run render $(if $(or $(P),$(FLAGS)),-- $(PROJECT_FLAG) $(FLAGS),)

transcribe:
	@test -n "$(IN)" || (echo "Error: IN=<file> is required" && exit 1)
	npm run transcribe -- --input "$(IN)" $(PROJECT_FLAG) --trim-silence

ingest-screen:
	@test -n "$(IN)" || (echo "Error: IN=<file> is required" && exit 1)
	npm run ingest -- screen --input "$(IN)" $(PROJECT_FLAG) $(NAME_FLAG)

ingest-audio:
	@test -n "$(IN)" || (echo "Error: IN=<file> is required" && exit 1)
	npm run ingest -- audio --input "$(IN)" $(PROJECT_FLAG) $(NAME_FLAG)

ingest-web:
	@test -n "$(URL)" || (echo "Error: URL=<url> is required" && exit 1)
	npm run ingest -- web --url "$(URL)" $(PROJECT_FLAG) $(NAME_FLAG)

ingest-youtube:
	@test -n "$(URL)" || (echo "Error: URL=<url> is required" && exit 1)
	npm run ingest -- youtube --url "$(URL)" $(PROJECT_FLAG) $(NAME_FLAG) $(SECTION_FLAG)

jumpcut:
	@test -n "$(IN)" || (echo "Error: IN=<file> is required" && exit 1)
	npm run jumpcut -- --input "$(IN)" $(PROJECT_FLAG) $(NAME_FLAG)

tts:
	@test -n "$(TEXT)" -o -n "$(FILE)" || (echo "Error: TEXT=... or FILE=<path> is required" && exit 1)
	npm run tts -- $(if $(TEXT),--text "$(TEXT)",--file "$(FILE)") $(PROJECT_FLAG) $(if $(PROVIDER),--provider "$(PROVIDER)",) $(if $(filter command line,$(origin LANG)),--lang "$(LANG)",) $(if $(VOICE),--voice "$(VOICE)",) $(NAME_FLAG) $(FLAGS)
