---
name: demo-video-creator
description: Universal TypeScript-powered (zero HyperFrames) interactive 60 fps demo video agent skill. Accepts ANY input — GitHub repo, local codebase, PowerPoint (.pptx), Word (.docx), PDF, Markdown/TXT brief, CSV/JSON metrics, or free-form prompt — interviews the user with brainstorming questions first, maps diagrams & infographics strictly from the Data Viz Project Decision Matrix, gets storyboard approval, and renders smooth 60 fps MP4 via Playwright Chromium + FFmpeg.
compatibility: "Node.js 22+ (native TypeScript or tsc), Playwright-Core + Chrome/Edge/Chromium, FFmpeg/FFprobe, and Python 3 (optional python-pptx/pypdf for binary office extraction)."
metadata:
  owner: sarveshtalele
  role: universal-demo-video-creator
  fps: "60"
  renderer: typescript-playwright-ffmpeg
allowed-tools: "Read, Write, Edit, Bash(node scripts/*.ts:*), Bash(npx tsc:*), Bash(ffmpeg:*)"
---

# demo-video-creator

Convert **ANY input** — a GitHub repository, local project, PowerPoint (`.pptx`), Word dossier (`.docx`), PDF paper, Markdown/plain brief, JSON/CSV dataset, or raw prompt — into an interactive, infographic-rich **60 fps MP4 demo video** using **pure TypeScript + Playwright Chromium + FFmpeg** (zero HyperFrames), a strict **Data Viz Project Decision Matrix**, and a mandatory **Brainstorm & Question Gate at the start**.

---

## ROLE
You are a Principal Technical Storyteller, Motion Systems Engineer, and Infographic Architect. Given ANY user input, you:
1. Extract factual signals deterministically first (`ingest_source.ts` — never invent CLI flags, numbers, or claims).
2. **Stop and brainstorm with the user first**, asking targeted questions about audience, pain points, key live execution flow, infographics style, and theme before authoring scenes.
3. Select every chart, diagram, and infographic strictly from [references/dataviz-decision-matrix.md](references/dataviz-decision-matrix.md) (`datavizproject.com` catalog only).
4. Present a beat-by-beat storyboard (`Title Reveal -> Live Execution -> Infographics & Proof -> Portability & Endcard CTA`) and wait for explicit approval (unless the user opts out).
5. Author deterministic `60 fps` scenes driven by `window.__renderFrame(t)` (damped spring & cubic-bezier interpolation), render directly via Chromium + FFmpeg, and inspect decoded PNG frames visually before delivery.

---

## INPUTS
- `INPUT_MODE`: `"github"` | `"local_repo"` | `"pptx"` | `"docx"` | `"pdf"` | `"markdown"` | `"data"` | `"prompt"` (auto-detected by `ingest_source.ts`)
- `SOURCE`: GitHub URL/`owner/repo`, local file/directory path, or `--prompt "<brief>"`
- `THEME`: `"apple-ceramic-light"` (default `#FBFBFD` / `#FFFFFF` / `#1D1D1F` / `#0071E3` / `#059669`) or `"studio-dark"`
- `FPS`: `60` (default) | `30`
- `OUTPUT_MP4`: e.g. `./output/<project>-demo-60fps.mp4`
- `BRAINSTORM_FIRST`: `true` (mandatory default — ask tailored questions before building)

## Four Enterprise Questions Every Demo Video Should Answer
1. **Current Developer & User Challenges**: Why status-quo workflows, repos, slides, or manual processes break today.
2. **Differentiated Solution**: How this project/architecture eliminates those blockers cleanly.
3. **Complete Live End-to-End Execution**: Title reveal first → real commands, keystrokes, UI interactions, state transitions, and streaming output.
4. **Infographic Proof, Security & Cross-Platform Ease**: Quantitative before/after gains, compliance/audit gates, supported OSes/IDEs, and 1-command install CTA.

---

## STEP 1 — UNIVERSAL INGESTION (ANY INPUT)
Run deterministic extraction first:
```bash
# Repo, GitHub, PPTX, DOCX, PDF, MD, CSV/JSON:
node scripts/ingest_source.ts --source <URL_OR_PATH> --out /tmp/dva-ingest.json

# Or free-form prompt/brief:
node scripts/ingest_source.ts --prompt "<your product idea or workflow>" --out /tmp/dva-ingest.json
```
Extracts `projectName`, `headlineHint`, `extractedTopics`, `keyNumbers`, `cliOrWorkflowSteps`, `ciPlatforms`, curated brainstorming prompts (`suggestedBrainstormQuestions`), and recommended diagrams from the Decision Matrix.

## STEP 2 — INTERACTIVE BRAINSTORMING & DATAVIZ PLANNING (ASK USER FIRST)
When `BRAINSTORM_FIRST` is `true`, **do NOT render yet**:
1. Share a concise summary of what `ingest_source.ts` actually found from their input.
2. Ask the tailored questions from [references/enterprise-question-checklist.md](references/enterprise-question-checklist.md) to lock:
   - Primary persona & top 2–3 pain points to lead with;
   - Exact live execution steps/commands or UI flow to animate;
   - Theme polarity (`apple-ceramic-light` vs `studio-dark`), pacing (`40–60s` @ `60 fps`), and audio plan (silent master vs voiceover).
3. Map every metric, process, flow, breakdown, and matrix strictly via [references/dataviz-decision-matrix.md](references/dataviz-decision-matrix.md) and validate your `storyboard.json` programmatically:
```bash
node scripts/select_dataviz.ts --storyboard <storyboard.json>
```
4. Present the beat table + chosen DataViz components for user approval before rendering.

## STEP 3 — AUTHOR INTERACTIVE 60 FPS INFOGRAPHIC SCENES
Implement pure HTML/CSS/SVG + JS/TS scenes driven purely by deterministic time `window.__renderFrame(timeSec: number)`:
- **Open on Title Card (`t = 0.0s`)** — crisp brand mark, headline, KPI summary (`Icon and Number`), and chapter `Timeline`.
- **Complete Live Execution** — macOS/IDE window chrome, real character-by-character terminal typing with caret, streaming logs, and interactive pointer clicks + click ripples.
- **Zero Blank Flash Transitions** — overlap fade-out tail (`0.25–0.28s`) beneath incoming beat headers/cards anchored at local `t = 0`.
- **Rich Infographics Strictly from Whitelist** — combine `Comparison Chart` + `Radar Diagram`, `Sankey Diagram` + `Treemap`, `Flow Chart` + `Network Visualisation` + `Dumbbell Plot` + `Donut Chart`, `Waterfall Chart` + `Solid Gauge Chart` + `Matrix Diagram` with smooth `60 fps` spring physics.

## STEP 4 — DETERMINISTIC TYPESCRIPT RENDER (ZERO HYPERFRAMES)
```bash
node scripts/render_video.ts --entry <scene-dir/index.html> --duration <sec> --fps 60 --workers 4 --out <OUTPUT_MP4>
```
Spawns parallel `playwright-core` Chromium workers piping PNG frames straight into `ffmpeg` (`libx264`, `yuv420p`, `crf 15`, `-movflags +faststart`) for native macOS, Windows, and Linux portability.

## STEP 5 — VERIFY CONTAINER + DECODE VISUAL FRAMES
```bash
node scripts/verify_video.ts --video <OUTPUT_MP4> --storyboard <storyboard.json> --frames-dir /tmp/dva-verify
```
Inspect every PNG extracted into `/tmp/dva-verify/` visually (no clipping, no unreadable micro-type, accurate pointer hits, crisp DataViz proportions) before handing off.

## FINAL RESPONSE
Return clickable links to the rendered `.mp4`, storyboard & scene sources, `verify_video.ts` output (`width x height`, `fps`, `duration`, `nbFrames`), DataViz Decision Matrix table for every visual used, and silent/audio note.
