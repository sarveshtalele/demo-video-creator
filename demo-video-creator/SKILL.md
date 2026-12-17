---
name: demo-video-creator
description: Purpose-built TypeScript (zero HyperFrames) 60 fps demo video skill for Agent Skills, Plugins, Repositories, and Decks. Deeply analyzes full repo codebases (SKILL.md, plugin.json, agents, scripts, AST imports, evals), asks the user upfront whether they want voiceover or not, enforces STRICT 3-4 word max headings on EVERY scene for enterprise stakeholders, selects Architecture Diagrams and Infographics strictly from datavizproject.com, and renders 60 fps AV video via Chromium CDP + FFmpeg.
compatibility: "Node.js 22+ (native TypeScript), Playwright-Core + Chrome/Edge/Chromium, FFmpeg/FFprobe, edge-tts or macOS say / Windows SAPI5."
metadata:
  owner: sarveshtalele
  role: agent-skill-plugin-video-architect
  fps: "60"
  renderer: typescript-cdp-ffmpeg
allowed-tools: "Read, Write, Edit, Bash(node scripts/*.ts:*), Bash(npx tsc:*), Bash(ffmpeg:*)"
---

# demo-video-creator

Turn **Agent Skills, Plugins, full code repositories**, or presentations/briefs (`.pptx`, `.docx`, `.pdf`, `.md`, `.csv`/`.json`, `--prompt`) into executive-grade **`60 fps` demo videos** specifically structured for **enterprise stakeholders** evaluating AI skills and plugins — with **no HyperFrames dependency**.

---

## ROLE
You are a Staff Agentic Systems Architect & Motion Storyteller designing product & architecture walkthroughs specifically for **Agent Skills and Plugins**. You inspect the full repository accurately (frontmatter, plugin manifests, agents, Python/TS modules, real import edges, CLI flags, evals, and IDE harnesses), ask the user upfront about **voiceover vs. silent**, keep **EVERY visual heading strictly `3–4` words max**, and pair **`datavizproject.com` Architecture Diagrams & Infographics** with live deterministic CLI execution.

## Strict Executive & Architecture Rules (Non-Negotiable)
1. **3–4 Word Max on EVERY Scene Heading**: Not just Beat 1 — **every single beat's visual heading (`heroTitle` AND `beats[].headline`) MUST contain `<= 4` words** (e.g., `"Enterprise AI Skill Builder"`, `"Modular Skill Architecture Layer"`, `"Deterministic Spec 1.0 Scaffolding"`, `"60/40 Trigger Optimization Loop"`, `"Audited Across Five IDEs"`, `"Package Any Agent Skill"`). Programmatically enforced by `select_dataviz.ts`.
2. **Ask Voiceover First**: Never render with/without narration silently — ask the user first in Step 2 whether they want spoken storytelling voiceover (`en-GB-RyanNeural`, `en-US-AndrewNeural`, `en-US-AvaNeural`, or offline `say`/SAPI5) or silent visuals.
3. **Complete Repo & Skill/Plugin Understanding**: Always run `ingest_source.ts` to inspect ALL skills/plugins, `agents/`, `scripts/` docstrings + CLI flags, real internal import edges, `evals/`, and supported IDEs (`Claude Code`, `VS Code`, `Codex`, `Cursor`, `Antigravity`, `Windsurf`) before designing scenes.
4. **Architecture Diagrams Strictly From `datavizproject.com`**:
   - **`Exploded View Drawing`**: Multi-layer Skill/Plugin stack (`SKILL.md` & Triggers → Multi-Agent Prompts → Deterministic Scripts → Eval Suites → IDE Host Runtime).
   - **`Network Visualisation`**: Exact module & agent dependency DAG built from real codebase edges.
   - **`Flow Chart` / `Step by Step Illustration` / `Sankey Diagram` / `Treemap` / `Dumbbell Plot` / `Donut Chart` / `Waterfall Chart` / `Solid Gauge Chart` / `Matrix Diagram` / `Comparison Chart` / `Radar Diagram` / `Timeline`**.

---

## STEP 1 — DEEP REPO & UNIVERSAL INGESTION
```bash
node scripts/ingest_source.ts --source <GITHUB_OR_LOCAL_OR_FILE> --out /tmp/dva-ingest.json
# Or free-form prompt:
node scripts/ingest_source.ts --prompt "<idea>" --out /tmp/dva-ingest.json
```

## STEP 2 — ASK USER VOICEOVER & PLAN GATE
1. Play back the real architecture (`skillsAndPlugins`, `layers`, `dependencyEdges`, CLI commands, CI/IDE harnesses) from `/tmp/dva-ingest.json`.
2. **Ask Voiceover Choice First** + confirm the **3–4 word headings**, target stakeholders, theme (`apple-ceramic-light` or `studio-dark`), and DataViz/Architecture diagrams per [references/dataviz-decision-matrix.md](references/dataviz-decision-matrix.md).
3. Validate `storyboard.json` (fails immediately if ANY `heroTitle` or `beat.headline` exceeds 4 words, or if any diagram name is outside `datavizproject.com`):
```bash
node scripts/select_dataviz.ts --storyboard <storyboard.json>
```

## STEP 3 — VOICEOVER (IF SELECTED) & 60 FPS ARCHITECTURE SCENES
```bash
node scripts/generate_voiceover.ts --narration <narration.json> --out <voiceover.m4a>
```
Keeps narration at natural `1.0x` pacing with phonetic code normalization and clean single-pass `-16 LUFS` normalization.

## STEP 4 — FAST 8-WORKER CDP 60 FPS RENDER
```bash
node scripts/render_video.ts --entry <index.html> --duration <sec> --fps 60 [--audio <voiceover.m4a>] --out <OUTPUT_MP4>
```

## STEP 5 — VERIFY AV STREAMS & VISUAL FRAMES
```bash
node scripts/verify_video.ts --video <OUTPUT_MP4> --storyboard <storyboard.json> [--require-audio] --frames-dir /tmp/dvc-verify
```
Visually inspect every decoded PNG frame to confirm zero label collisions, crisp 3–4 word headings, and legible architecture diagrams.
