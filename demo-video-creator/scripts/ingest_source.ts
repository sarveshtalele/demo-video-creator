#!/usr/bin/env node
/**
 * Universal input ingester for demo-video-creator.
 * Accepts GitHub URLs/slugs, local repositories, .pptx decks, .docx documents, .pdf files,
 * Markdown/TXT briefs, JSON/CSV metrics, or raw --prompt strings.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { recommendDiagram } from "./select_dataviz.ts";

export type UniversalInputKind =
  | "github"
  | "local_repo"
  | "pptx"
  | "docx"
  | "pdf"
  | "markdown"
  | "data"
  | "prompt";

export interface SlideOrSection {
  index: number;
  title: string;
  points: string[];
  recommendedDiagram: string;
}

export interface UniversalIngestSummary {
  inputKind: UniversalInputKind;
  source: string;
  projectName: string;
  headlineHint: string;
  keyNumbers: string[];
  cliOrWorkflowSteps: string[];
  ciPlatforms: string[];
  fileCount: number;
  extensionCounts: Record<string, number>;
  sections: SlideOrSection[];
  suggestedBrainstormQuestions: string[];
  suggestedStoryboardDataviz: Record<string, string>;
}

const SKIP_DIRS = new Set([".git", "node_modules", "__pycache__", ".venv", ".pytest_cache", "dist", ".hyperframes"]);

function extractNumbers(text: string): string[] {
  const matches = text.match(/\b\d+(?:\.\d+)?%|\b\d+\s*\/\s*\d+\b|\b\d+(?:\.\d+)?\s*(?:KB|MB|GB|fps|ms|s)\b/g) ?? [];
  return Array.from(new Set(matches)).slice(0, 12);
}

function buildQuestions(kind: UniversalInputKind, name: string, hasCli: boolean): string[] {
  const base = [
    `Who is the primary viewer for '${name}' (engineers, security reviewers, or executive buyers)?`,
    `What top 2-3 current workflow pain points should Beat 2 highlight?`,
    hasCli
      ? `Should the live execution spotlight run the detected CLI commands verbatim at 60 fps?`
      : `What step-by-step live execution flow should appear directly after the Title card?`,
    `Which infographics from our DataViz Matrix look right, and do you prefer apple-ceramic-light or studio-dark?`
  ];
  if (kind === "pptx" || kind === "pdf" || kind === "docx") {
    base.splice(2, 0, "Which slides or sections carry the essential metrics vs filler we can drop?");
  }
  return base;
}

function walkRepo(rootDir: string): {
  fileCount: number;
  extCounts: Record<string, number>;
  commands: string[];
  ciPlatforms: string[];
  headline: string;
  numbers: string[];
} {
  let fileCount = 0;
  const extCounts: Record<string, number> = {};
  const commands = new Set<string>();
  const ciPlatforms = new Set<string>();
  let headline = "";
  let corpus = "";

  function walk(dir: string, depth: number): void {
    if (depth > 5) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, depth + 1);
      } else if (entry.isFile()) {
        fileCount++;
        const ext = path.extname(entry.name).toLowerCase() || "(no-ext)";
        extCounts[ext] = (extCounts[ext] ?? 0) + 1;

        if ((entry.name === "README.md" || entry.name === "SKILL.md") && full.length < 4096) {
          const text = fs.readFileSync(full, "utf-8").slice(0, 16000);
          corpus += "\n" + text.slice(0, 4000);
          if (!headline) {
            const h1 = text.match(/^#\s+(.+)$/m);
            if (h1) headline = h1[1].trim();
          }
          for (const line of text.split(/\r?\n/)) {
            const trimmed = line.trim();
            if (/^(python3|npx|npm|node|bash|docker)\s+/.test(trimmed) && trimmed.length <= 125) {
              commands.add(trimmed);
            }
          }
        }
        if (full.includes(".github/workflows") && (ext === ".yml" || ext === ".yaml")) {
          const wf = fs.readFileSync(full, "utf-8");
          if (/ubuntu/i.test(wf)) ciPlatforms.add("Ubuntu");
          if (/macos/i.test(wf)) ciPlatforms.add("macOS");
          if (/windows/i.test(wf)) ciPlatforms.add("Windows");
        }
      }
    }
  }

  walk(rootDir, 0);
  return {
    fileCount,
    extCounts,
    commands: Array.from(commands).slice(0, 8),
    ciPlatforms: Array.from(ciPlatforms),
    headline,
    numbers: extractNumbers(corpus)
  };
}

function classifyTextIntent(joined: string): string {
  const s = joined.toLowerCase();
  if (/problem|challenge|vs|before|risk/.test(s)) return "problem_vs_solution";
  if (/radar|dimension|capability/.test(s)) return "capability_radar";
  if (/waterfall|reduction|compress|prune/.test(s)) return "size_waterfall";
  if (/flow|state|architecture|pipeline/.test(s)) return "state_machine";
  if (/sankey|split|route/.test(s)) return "volume_split";
  if (/benchmark|lift|compare|accuracy|score/.test(s)) return "before_after_lift";
  if (/security|audit|safe|zero-trust/.test(s)) return "safety_threshold";
  if (/platform|os|ide|matrix|support/.test(s)) return "os_ide_matrix";
  return "cli_steps";
}

function ingestOfficeViaPython(filePath: string, kind: "pptx" | "docx" | "pdf"): SlideOrSection[] {
  const script =
    kind === "pptx"
      ? [
          "import json, sys",
          "from pptx import Presentation",
          "prs = Presentation(sys.argv[1])",
          "out = []",
          "for i, sl in enumerate(prs.slides, 1):",
          "  t = sl.shapes.title.text.strip() if sl.shapes.title else f'Slide {i}'",
          "  pts = [p.text.strip() for sh in sl.shapes if sh.has_text_frame and sh != sl.shapes.title for p in sh.text_frame.paragraphs if p.text.strip()]",
          "  out.append({'index': i, 'title': t, 'points': pts[:8]})",
          "print(json.dumps(out))"
        ].join("\n")
      : kind === "docx"
      ? [
          "import json, sys, zipfile, xml.etree.ElementTree as ET",
          "with zipfile.ZipFile(sys.argv[1]) as z: xml_data = z.read('word/document.xml')",
          "root = ET.fromstring(xml_data)",
          "ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}",
          "paras = [''.join(t.text or '' for t in p.findall('.//w:t', ns)).strip() for p in root.findall('.//w:p', ns)]",
          "paras = [p for p in paras if p]",
          "chunks = [{'index': i+1, 'title': f'Section {i+1}', 'points': paras[i*8:(i+1)*8]} for i in range(max(1, (min(len(paras), 40)+7)//8))]",
          "print(json.dumps(chunks))"
        ].join("\n")
      : [
          "import json, sys",
          "try:",
          "  from pypdf import PdfReader",
          "  reader = PdfReader(sys.argv[1])",
          "  out = [{'index': i+1, 'title': f'Page {i+1}', 'points': [l.strip() for l in (p.extract_text() or '').splitlines() if l.strip()][:8]} for i, p in enumerate(reader.pages[:10])]",
          "except Exception:",
          "  out = [{'index': 1, 'title': 'PDF Document', 'points': ['PDF binary ingested (install pypdf or pdftotext for deeper extraction)']}]",
          "print(json.dumps(out))"
        ].join("\n");

  const stdout = execFileSync("python3", ["-c", script, filePath], { encoding: "utf-8" });
  const parsed = JSON.parse(stdout) as Array<{ index: number; title: string; points: string[] }>;
  return parsed.map((sec) => ({
    ...sec,
    recommendedDiagram: recommendDiagram(classifyTextIntent(`${sec.title} ${sec.points.join(" ")}`)).primary
  }));
}

function ingestDataFile(filePath: string): SlideOrSection[] {
  const raw = fs.readFileSync(filePath, "utf-8").slice(0, 64000);
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".csv") {
    const lines = raw.trim().split(/\r?\n/);
    const header = lines[0]?.split(",").map((s) => s.trim()) ?? [];
    const hasTime = header.some((h) => /date|time|month|year|day/i.test(h));
    const intent = hasTime ? "time_series" : "category_ranking";
    return [{
      index: 1,
      title: `CSV Dataset (${lines.length - 1} rows)`,
      points: [`Columns: ${header.join(", ")}`, ...lines.slice(1, 6)],
      recommendedDiagram: recommendDiagram(intent).primary
    }];
  }
  const obj = JSON.parse(raw) as unknown;
  const keys = Array.isArray(obj) ? [`Array (${obj.length} items)`] : Object.keys(obj as Record<string, unknown>);
  return [{
    index: 1,
    title: "Structured JSON Input",
    points: keys.slice(0, 8),
    recommendedDiagram: recommendDiagram("repo_composition").primary
  }];
}

function defaultMatrix(): Record<string, string> {
  return {
    titleKpi: recommendDiagram("hero_kpi").primary,
    roadmap: recommendDiagram("chronology").primary,
    challenges: recommendDiagram("problem_vs_solution").primary,
    capabilityRadar: recommendDiagram("capability_radar").primary,
    classificationFlow: recommendDiagram("volume_split").primary,
    assetBreakdown: recommendDiagram("repo_composition").primary,
    executionStateMachine: recommendDiagram("state_machine").primary,
    astGraph: recommendDiagram("ast_topology").primary,
    benchmarkLift: recommendDiagram("before_after_lift").primary,
    passRateRing: recommendDiagram("pass_rate_ring").primary,
    sizeWaterfall: recommendDiagram("size_waterfall").primary,
    securityGauge: recommendDiagram("safety_threshold").primary,
    platformMatrix: recommendDiagram("os_ide_matrix").primary
  };
}

function normalizeGitHubUrl(raw: string): string {
  if (/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(\.git)?$/.test(raw)) return raw;
  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(raw)) return `https://github.com/${raw}.git`;
  throw new Error(`Unsupported or unsafe GitHub specifier: ${raw}`);
}

function main(): void {
  const args = process.argv.slice(2);
  const promptIdx = args.indexOf("--prompt");
  const srcIdx = args.indexOf("--source");
  const outIdx = args.indexOf("--out");

  if (promptIdx === -1 && (srcIdx === -1 || !args[srcIdx + 1])) {
    console.error("Usage: node scripts/ingest_source.ts (--source <github|dir|pptx|docx|pdf|md|csv|json> | --prompt <text>) [--out <json>]");
    process.exit(1);
  }

  const outPath = outIdx !== -1 && args[outIdx + 1] ? path.resolve(args[outIdx + 1]) : null;
  let summary: UniversalIngestSummary;

  if (promptIdx !== -1 && args[promptIdx + 1]) {
    const promptText = args[promptIdx + 1].trim();
    const lines = promptText.split(/\r?\n|\.\s+/).map((s) => s.trim()).filter(Boolean);
    summary = {
      inputKind: "prompt",
      source: "inline-prompt",
      projectName: lines[0]?.slice(0, 48) || "Custom Product Brief",
      headlineHint: lines[0] || promptText.slice(0, 80),
      keyNumbers: extractNumbers(promptText),
      cliOrWorkflowSteps: lines.slice(0, 6),
      ciPlatforms: [],
      fileCount: 1,
      extensionCounts: { prompt: 1 },
      sections: [{
        index: 1,
        title: "Product Concept Brief",
        points: lines.slice(0, 8),
        recommendedDiagram: recommendDiagram(classifyTextIntent(promptText)).primary
      }],
      suggestedBrainstormQuestions: buildQuestions("prompt", "your brief", false),
      suggestedStoryboardDataviz: defaultMatrix()
    };
  } else {
    const rawSource = args[srcIdx + 1];
    const lower = rawSource.toLowerCase();

    if (lower.endsWith(".pptx") || lower.endsWith(".docx") || lower.endsWith(".pdf")) {
      const resolved = path.resolve(rawSource);
      const kind: UniversalInputKind = lower.endsWith(".pptx") ? "pptx" : lower.endsWith(".docx") ? "docx" : "pdf";
      const sections = ingestOfficeViaPython(resolved, kind);
      const joined = sections.map((s) => `${s.title} ${s.points.join(" ")}`).join("\n");
      const name = path.basename(resolved, path.extname(resolved));
      summary = {
        inputKind: kind,
        source: resolved,
        projectName: name,
        headlineHint: sections[0]?.title ?? name,
        keyNumbers: extractNumbers(joined),
        cliOrWorkflowSteps: sections.map((s) => s.title).slice(0, 6),
        ciPlatforms: [],
        fileCount: sections.length,
        extensionCounts: { [path.extname(resolved)]: 1 },
        sections,
        suggestedBrainstormQuestions: buildQuestions(kind, name, false),
        suggestedStoryboardDataviz: defaultMatrix()
      };
    } else if (lower.endsWith(".md") || lower.endsWith(".txt")) {
      const resolved = path.resolve(rawSource);
      const text = fs.readFileSync(resolved, "utf-8").slice(0, 32000);
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      const name = path.basename(resolved, path.extname(resolved));
      summary = {
        inputKind: "markdown",
        source: resolved,
        projectName: name,
        headlineHint: lines.find((l) => l.startsWith("#"))?.replace(/^#+\s*/, "") ?? name,
        keyNumbers: extractNumbers(text),
        cliOrWorkflowSteps: lines.filter((l) => /^(python3|npx|npm|node|bash)\s+/.test(l.trim())).slice(0, 6),
        ciPlatforms: [],
        fileCount: 1,
        extensionCounts: { [path.extname(resolved)]: 1 },
        sections: [{ index: 1, title: name, points: lines.slice(0, 8), recommendedDiagram: recommendDiagram("cli_steps").primary }],
        suggestedBrainstormQuestions: buildQuestions("markdown", name, false),
        suggestedStoryboardDataviz: defaultMatrix()
      };
    } else if (lower.endsWith(".csv") || lower.endsWith(".json")) {
      const resolved = path.resolve(rawSource);
      const sections = ingestDataFile(resolved);
      const name = path.basename(resolved, path.extname(resolved));
      summary = {
        inputKind: "data",
        source: resolved,
        projectName: name,
        headlineHint: sections[0]?.title ?? name,
        keyNumbers: extractNumbers(sections[0]?.points.join(" ") ?? ""),
        cliOrWorkflowSteps: [],
        ciPlatforms: [],
        fileCount: 1,
        extensionCounts: { [path.extname(resolved)]: 1 },
        sections,
        suggestedBrainstormQuestions: buildQuestions("data", name, false),
        suggestedStoryboardDataviz: defaultMatrix()
      };
    } else if (fs.existsSync(rawSource) && fs.statSync(rawSource).isDirectory()) {
      const resolved = path.resolve(rawSource);
      const walked = walkRepo(resolved);
      const name = path.basename(resolved);
      summary = {
        inputKind: "local_repo",
        source: resolved,
        projectName: name,
        headlineHint: walked.headline || name,
        keyNumbers: walked.numbers,
        cliOrWorkflowSteps: walked.commands,
        ciPlatforms: walked.ciPlatforms,
        fileCount: walked.fileCount,
        extensionCounts: walked.extCounts,
        sections: [],
        suggestedBrainstormQuestions: buildQuestions("local_repo", name, walked.commands.length > 0),
        suggestedStoryboardDataviz: defaultMatrix()
      };
    } else {
      const repoUrl = normalizeGitHubUrl(rawSource);
      const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "dvc-repo-"));
      try {
        execFileSync("git", ["clone", "--depth", "1", repoUrl, tempRoot], { stdio: "pipe" });
        const walked = walkRepo(tempRoot);
        const repoName = path.basename(repoUrl, ".git");
        summary = {
          inputKind: "github",
          source: repoUrl,
          projectName: repoName,
          headlineHint: walked.headline || repoName,
          keyNumbers: walked.numbers,
          cliOrWorkflowSteps: walked.commands,
          ciPlatforms: walked.ciPlatforms,
          fileCount: walked.fileCount,
          extensionCounts: walked.extCounts,
          sections: [],
          suggestedBrainstormQuestions: buildQuestions("github", repoName, walked.commands.length > 0),
          suggestedStoryboardDataviz: defaultMatrix()
        };
      } finally {
        fs.rmSync(tempRoot, { recursive: true, force: true });
      }
    }
  }

  const json = JSON.stringify(summary, null, 2);
  if (outPath) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, json, "utf-8");
    console.log(`Wrote universal ingest summary -> ${outPath}`);
  } else {
    console.log(json);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
