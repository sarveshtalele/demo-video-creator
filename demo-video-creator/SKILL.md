---
name: demo-video-creator
description: Universal TypeScript-powered (zero HyperFrames) interactive 60 fps executive demo video agent skill with storytelling voiceover. Accepts ANY input — GitHub repo, local codebase, PowerPoint (.pptx), Word (.docx), PDF, Markdown/TXT brief, CSV/JSON metrics, or free-form prompt — interviews the user first, enforces crisp 3-4 word executive titles for enterprise stakeholders, maps infographics strictly from the Data Viz Project Decision Matrix, renders fast multi-worker 60 fps video, and mixes neural storytelling voiceover.
compatibility: "Node.js 22+ (native TypeScript), Playwright-Core + Chrome/Edge/Chromium, FFmpeg/FFprobe, edge-tts or macOS say / Windows SAPI5 for voiceover."
metadata:
  owner: sarveshtalele
  role: enterprise-demo-video-creator
  fps: "60"
  renderer: typescript-cdp-ffmpeg
allowed-tools: "Read, Write, Edit, Bash(node scripts/*.ts:*), Bash(npx tsc:*), Bash(ffmpeg:*)"
---

# demo-video-creator

Convert **ANY input** — GitHub repository, local project, PowerPoint (`.pptx`), Word (`.docx`), PDF, Markdown/plain brief, CSV/JSON dataset, or raw prompt — into an executive-ready, **infographic-driven `60 fps` MP4 demo video with synchronized storytelling voiceover** using pure **TypeScript + Chromium CDP + FFmpeg** (zero HyperFrames).

---

## ROLE
You are an Executive Demo Video Architect, Motion Designer, and Technical Storyteller creating videos viewed by **enterprise stakeholders** (CTOs, CISOs, VPs of Engineering, and engineering leads). Every video opens with a sharp **3–4 word max title**, demonstrates complete live skill execution, backs every claim with **datavizproject.com** infographics, narrates with concise executive storytelling voiceover, and renders at silky `60 fps`.

## Enterprise Executive Formatting Standards
1. **3–4 Word Max Hero Title**: `storyboard.heroTitle` MUST contain **at most 4 words** (e.g., `"Zero-Drift Skill Portability"`, `"Auditable Enterprise Skill Specs"`). Executive stakeholders scan outcomes instantly — keep scene headlines sharp (`<= 7 words`).
2. **Answers Four Enterprise Questions**:
   - **Challenges**: Why current workflows expose risk, bloat, or blocked delivery.
   - **Architecture Differentiator**: How this solution eliminates friction with zero compromise.
   - **Complete Live Execution**: Interactive terminal commands, cursor interactions, state transitions, and live telemetry.
   - **Measured Proof, Security & Portability**: Before/after gains, audit score, OS × IDE coverage, and 1-command adoption.
3. **Storytelling Voiceover**: Every beat carries a calm, timed 1–2 sentence executive voiceover script (`scripts/generate_voiceover.ts`) normalized to `-16 LUFS` over a subtle studio ambient pulse bed (`-30 dB`).

---

## STEP 1 — UNIVERSAL INGESTION (ANY INPUT)
```bash
node scripts/ingest_source.ts --source <URL_OR_PATH> --out /tmp/dva-ingest.json
# Or raw prompt:
node scripts/ingest_source.ts --prompt "<your product idea>" --out /tmp/dva-ingest.json
```

## STEP 2 — BRAINSTORM FIRST & VOICEOVER / DATAVIZ GATE
Before writing scenes or rendering ANY video, **always ask the user first**:
1. Review extracted facts from `/tmp/dva-ingest.json`.
2. **Mandatory Question Checklist** ([references/enterprise-question-checklist.md](references/enterprise-question-checklist.md)):
   - **Ask whether they want a Voiceover or Silent video** (never assume — ask explicitly: *"Do you want a spoken storytelling voiceover or a silent visual-only video? If voiced, which voice/accent style do you prefer?"*).
   - Lock the **3–4 word max executive title**, target stakeholders, top challenges, exact live workflow steps, and `datavizproject.com` choices from [references/dataviz-decision-matrix.md](references/dataviz-decision-matrix.md).
3. Validate `storyboard.json` (`heroTitle <= 4 words` + catalog whitelist):
```bash
node scripts/select_dataviz.ts --storyboard <storyboard.json>
```
4. Present the beat table + exact spoken script per beat (if voiceover chosen, budgeted to `~2.3 words/sec` so speech stays at `1.0x` natural pace) for user approval before rendering.

## STEP 3 — AUTHOR 60 FPS INTERACTIVE SCENES & VOICEOVER
- Drive deterministic animations at `60 fps` via `window.__renderFrame(t: number)` using spring overshoot & cubic-bezier easing, animated glowing packets along `Sankey` / `Network` paths, sweeping `Solid Gauge` / `Donut` arcs, and morphing `Radar` / `Waterfall` / `Dumbbell` infographics.
- Generate beat-synced studio narration track:
```bash
node scripts/generate_voiceover.ts --narration <narration.json> --out <voiceover.m4a>
```

## STEP 4 — FAST MULTI-WORKER 60 FPS RENDER (ZERO HYPERFRAMES)
Uses direct Chromium CDP `Page.captureScreenshot`, static-frame deduplication, up to `8` parallel workers, and `libx264 -preset veryfast`:
```bash
node scripts/render_video.ts --entry <index.html> --duration <sec> --fps 60 --audio <voiceover.m4a> --out <OUTPUT_MP4>
```

## STEP 5 — VERIFY AV STREAMS & VISUAL FRAMES
```bash
node scripts/verify_video.ts --video <OUTPUT_MP4> --storyboard <storyboard.json> --frames-dir /tmp/dvc-verify
```
Inspect decoded PNG frames visually and confirm audio stream presence (`aac`) + exact `60 fps` resolution before handoff.
