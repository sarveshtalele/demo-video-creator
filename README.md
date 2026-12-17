# `demo-video-creator`

**Universal TypeScript Agent Skill (Zero HyperFrames) that transforms ANY input — GitHub repo, local project, PowerPoint (`.pptx`), Word (`.docx`), PDF, Markdown, CSV/JSON, or raw prompt — into an interactive, infographic-rich `60 fps` demo video.**

![TypeScript](https://img.shields.io/badge/TypeScript-5.7%2B%20%7C%20Node%2022%2B-3178C6)
![FPS](https://img.shields.io/badge/Render-60%20fps%20Deterministic-0071E3)
![Zero HyperFrames](https://img.shields.io/badge/Engine-Zero%20HyperFrames%20(Playwright%20%2B%20FFmpeg)-059669)
![DataViz](https://img.shields.io/badge/Charts-datavizproject.com%20Decision%20Matrix-black)

---

## One-Command Installation (macOS, Windows & Linux)

Install `demo-video-creator` directly into **Claude Code**, **VS Code (GitHub Copilot)**, or **OpenAI Codex** with one command:

```bash
# Interactive IDE & scope selection (recommended)
npx --yes skills@1.11.0 add sarveshtalele/demo-video-creator --skill demo-video-creator
```

Explicit single-line non-interactive variants (`--copy` works cleanly across macOS & Windows):

```bash
# Claude Code (project scope)
npx --yes skills@1.11.0 add sarveshtalele/demo-video-creator -s demo-video-creator -a claude-code -p --copy -y

# VS Code / GitHub Copilot (project scope)
npx --yes skills@1.11.0 add sarveshtalele/demo-video-creator -s demo-video-creator -a github-copilot -p --copy -y

# OpenAI Codex (global user scope)
npx --yes skills@1.11.0 add sarveshtalele/demo-video-creator -s demo-video-creator -a codex -g --copy -y
```

> **Local Prerequisites**: `Node.js 22+` (native TypeScript execution), `ffmpeg` / `ffprobe` on `PATH`, Chrome / Edge / Chromium (auto-detected), and `npm install` inside the installed skill folder (`playwright-core`).

---

## What Makes `demo-video-creator` Different

1. **Accepts ANY Input Deterministically (`scripts/ingest_source.ts`)**
   - **GitHub URLs / `owner/repo` slugs** & local codebases (`.gitignore`-aware scan of README/SKILL commands, test suites, file extensions, CI platforms).
   - **PowerPoint (`.pptx`)**, **Word (`.docx`)**, & **PDF** decks (slides, speaker notes, section bullets, numbers).
   - **Markdown / TXT briefs**, **CSV / JSON datasets**, or free-form **`--prompt "..."`** product ideas.
2. **Mandatory Brainstorming & Discovery Questions First**
   - Stops before generating scenes to interview the user on audience, top pain points, real live execution steps to spotlight, DataViz infographic picks, theme (`apple-ceramic-light` / `studio-dark`), and audio preference.
3. **Strict `datavizproject.com` Decision Matrix (`scripts/select_dataviz.ts`)**
   - Every chart, diagram, and infographic is mapped from [references/dataviz-decision-matrix.md](demo-video-creator/references/dataviz-decision-matrix.md) (`Icon and Number`, `Timeline`, `Comparison Chart`, `Radar Diagram`, `Sankey Diagram`, `Treemap`, `Step by Step Illustration`, `Flow Chart`, `Network Visualisation`, `Dumbbell Plot`, `Donut Chart`, `Waterfall Chart`, `Solid Gauge Chart`, `Matrix Diagram`) and verified programmatically against the `145`-item catalog whitelist.
4. **Pure TypeScript `60 fps` Render Engine — Zero HyperFrames (`scripts/render_video.ts`)**
   - Launches parallel headless Chromium workers stepping deterministic time `window.__renderFrame(timeSec)` at `60 fps` (`16.67ms` cadence) with damped spring & `easeOutExpo` physics, streaming PNG frames over `stdin` straight into `ffmpeg` (`libx264`, `-crf 15`, `+faststart`).

---

## Step-by-Step Pipeline

```bash
cd demo-video-creator

# 0. Install TypeScript & Playwright dependencies
npm install && npm run typecheck

# 1. Ingest ANY input (GitHub repo, .pptx, .docx, .pdf, .csv, or prompt)
node scripts/ingest_source.ts --source sarveshtalele/skill-spec-converter --out /tmp/ingest.json
# Or:
node scripts/ingest_source.ts --source ./deck.pptx --out /tmp/ingest.json
node scripts/ingest_source.ts --prompt "Explain our zero-trust API gateway to CISOs" --out /tmp/ingest.json

# 2. Validate storyboard DataViz choices & 3-4 word heroTitle rule
node scripts/select_dataviz.ts --storyboard ../examples/skill-spec-converter/storyboard.json

# 3. Synthesize storytelling executive voiceover + subtle studio bed (requires FFmpeg)
node scripts/generate_voiceover.ts --narration ../examples/skill-spec-converter/narration.json --out ../examples/skill-spec-converter/voiceover.m4a

# 4. Fast 8-worker CDP render at 60fps with voiceover mux (zero HyperFrames)
node scripts/render_video.ts --entry ../examples/skill-spec-converter/index.html --duration 46 --fps 60 --audio ../examples/skill-spec-converter/voiceover.m4a --out ../output/demo-60fps.mp4

# 5. Verify AV container specs (H.264 + AAC), DataViz whitelist, and decode beat frames
node scripts/verify_video.ts --video ../output/demo-60fps.mp4 --storyboard ../examples/skill-spec-converter/storyboard.json --require-audio --frames-dir /tmp/verify-frames
```

---

## Included Reference Example

See [`examples/skill-spec-converter/`](examples/skill-spec-converter/) for a verified `46s`, `1920x1080 @ 60 fps` (`2,760` frames) enterprise walkthrough answering all four core questions with interactive terminal execution, mouse click copy ripples, and `14` synchronized `datavizproject.com` diagrams and infographics.
