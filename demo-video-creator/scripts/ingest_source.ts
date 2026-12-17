#!/usr/bin/env node
/**
 * Complete repository & Agent Skill/Plugin deep analyzer for demo-video-creator.
 * Walks entire repos (honoring .gitignore), discovers SKILL.md / plugin.json / agents / scripts,
 * traces real Python/TS/JS import dependency edges, parses argparse/CLI commands, and supports
 * PPTX, DOCX, PDF, Markdown, CSV/JSON, and raw --prompt inputs.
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

export interface SkillOrPluginRecord {
  kind: "skill" | "plugin";
  name: string;
  description: string;
  path: string;
  compatibility?: string;
}

export interface ModuleNode {
  path: string;
  language: "python" | "typescript" | "javascript" | "shell";
  summary: string;
  imports: string[];
  cliFlags: string[];
}

export interface DependencyEdge {
  from: string;
  to: string;
  kind: "import" | "agent_delegate" | "viewer_data";
}

export interface RepoArchitecture {
  skillsAndPlugins: SkillOrPluginRecord[];
  agents: string[];
  evalFiles: string[];
  references: string[];
  supportedHarnesses: string[];
  modules: ModuleNode[];
  dependencyEdges: DependencyEdge[];
  layers: Array<{ layer: string; components: string[] }>;
}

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
  architecture: RepoArchitecture | null;
  sections: SlideOrSection[];
  suggestedBrainstormQuestions: string[];
  suggestedStoryboardDataviz: Record<string, string>;
}

const SKIP_DIRS = new Set([".git", "node_modules", "__pycache__", ".venv", ".pytest_cache", "dist", ".hyperframes", ".workspaces"]);

function extractNumbers(text: string): string[] {
  const matches = text.match(/\b\d+(?:\.\d+)?%|\b\d+\s*\/\s*\d+\b|\b\d+(?:\.\d+)?\s*(?:KB|MB|GB|fps|ms|s)\b/g) ?? [];
  return Array.from(new Set(matches)).slice(0, 14);
}

function parseFrontmatter(mdText: string): { name?: string; description?: string; compatibility?: string } {
  const m = mdText.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return {};
  const block = m[1];
  const name = block.match(/^name:\s*(.+)$/m)?.[1]?.trim().replace(/^["']|["']$/g, "");
  const compat = block.match(/^compatibility:\s*(.+)$/m)?.[1]?.trim().replace(/^["']|["']$/g, "");
  let description = "";
  const blockDesc = block.match(/^description:\s*[>|]-?\r?\n((?:[ \t]+.+\r?\n?)+)/m);
  if (blockDesc) {
    description = blockDesc[1].replace(/^[ \t]+/gm, "").replace(/\r?\n/g, " ").trim();
  } else {
    description = block.match(/^description:\s*([^>|].+)$/m)?.[1]?.trim().replace(/^["']|["']$/g, "") ?? "";
  }
  return { name, description, compatibility: compat };
}

function analyzeCodeFile(relPath: string, content: string): ModuleNode {
  const ext = path.extname(relPath).toLowerCase();
  const language: ModuleNode["language"] =
    ext === ".py" ? "python" : ext === ".ts" || ext === ".tsx" ? "typescript" : ext === ".sh" ? "shell" : "javascript";

  const imports = new Set<string>();
  const cliFlags = new Set<string>();
  let summary = "";

  if (language === "python") {
    const doc = content.match(/^\s*(?:"""|''')([\s\S]*?)(?:"""|''')/);
    if (doc) summary = doc[1].trim().split(/\r?\n/)[0].slice(0, 120);
    for (const m of content.matchAll(/(?:from\s+([\w.]+)\s+import|import\s+([\w.]+))/gm)) {
      const fullMod = m[1] || m[2] || "";
      const parts = fullMod.split(".");
      if (parts[0]) imports.add(parts[0]);
      if (parts.length > 1) imports.add(parts[parts.length - 1]);
    }
    for (const m of content.matchAll(/add_argument\(\s*["'](--[\w-]+)["']/g)) {
      cliFlags.add(m[1]);
    }
  } else if (language === "typescript" || language === "javascript") {
    const doc = content.match(/\/\*\*([\s\S]*?)\*\//);
    if (doc) summary = doc[1].replace(/^\s*\*?\s?/gm, "").trim().split(/\r?\n/)[0].slice(0, 120);
    for (const m of content.matchAll(/from\s+["']([^"']+)["']/g)) {
      imports.add(m[1]);
    }
    for (const m of content.matchAll(/["'](--[\w-]+)["']/g)) {
      cliFlags.add(m[1]);
    }
  }

  return {
    path: relPath,
    language,
    summary,
    imports: Array.from(imports),
    cliFlags: Array.from(cliFlags).slice(0, 8)
  };
}

function deepAnalyzeRepo(rootDir: string): {
  fileCount: number;
  extCounts: Record<string, number>;
  commands: string[];
  ciPlatforms: string[];
  headline: string;
  numbers: string[];
  architecture: RepoArchitecture;
} {
  let fileCount = 0;
  const extCounts: Record<string, number> = {};
  const commands = new Set<string>();
  const ciPlatforms = new Set<string>();
  let headline = "";
  let corpus = "";

  const skillsAndPlugins: SkillOrPluginRecord[] = [];
  const agents: string[] = [];
  const evalFiles: string[] = [];
  const references: string[] = [];
  const harnesses = new Set<string>();
  const modules: ModuleNode[] = [];
  const ignoredGlobs = new Set<string>();

  const gitignorePath = path.join(rootDir, ".gitignore");
  if (fs.existsSync(gitignorePath)) {
    for (const line of fs.readFileSync(gitignorePath, "utf-8").split(/\r?\n/)) {
      const clean = line.trim().replace(/\/$/, "");
      if (clean && !clean.startsWith("#") && !clean.startsWith("!")) ignoredGlobs.add(clean);
    }
  }

  function walk(dir: string): void {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(entry.name) || ignoredGlobs.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      const rel = path.relative(rootDir, full).replace(/\\/g, "/");

      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!entry.isFile()) continue;

      fileCount++;
      const ext = path.extname(entry.name).toLowerCase() || "(no-ext)";
      extCounts[ext] = (extCounts[ext] ?? 0) + 1;

      if (rel.startsWith("agents/") && ext === ".md") agents.push(rel);
      if (rel.startsWith("references/")) references.push(rel);
      if (rel.startsWith("evals/") || entry.name.includes("eval")) evalFiles.push(rel);

      if (entry.name === "SKILL.md") {
        const md = fs.readFileSync(full, "utf-8");
        const fm = parseFrontmatter(md);
        skillsAndPlugins.push({
          kind: "skill",
          name: fm.name || path.basename(path.dirname(full)),
          description: fm.description || "",
          path: rel,
          compatibility: fm.compatibility
        });
      }

      if (entry.name === "plugin.json" || entry.name === "marketplace.json") {
        try {
          const pj = JSON.parse(fs.readFileSync(full, "utf-8")) as { name?: string; description?: string };
          skillsAndPlugins.push({ kind: "plugin", name: pj.name || entry.name, description: pj.description || "", path: rel });
        } catch { /* ignore malformed */ }
      }

      if (entry.name === "skill-card.json") {
        try {
          const sc = JSON.parse(fs.readFileSync(full, "utf-8")) as { skill_card?: { supported_harness?: string[] } };
          for (const h of sc.skill_card?.supported_harness ?? []) harnesses.add(h);
        } catch { /* ignore */ }
      }

      if (ext === ".md" && fs.statSync(full).size < 128000) {
        const text = fs.readFileSync(full, "utf-8");
        corpus += "\n" + text.slice(0, 6000);
        if ((entry.name === "README.md" || entry.name === "SKILL.md") && !headline) {
          const h1 = text.match(/^#\s+(.+)$/m);
          if (h1) headline = h1[1].trim();
        }
        for (const line of text.split(/\r?\n/)) {
          const trimmed = line.trim();
          if (/^(python3?|npx|npm|node|bash|docker)\s+/.test(trimmed) && trimmed.length <= 135) {
            commands.add(trimmed);
          }
        }
      }

      if (rel.startsWith(".github/workflows/") && (ext === ".yml" || ext === ".yaml")) {
        const wf = fs.readFileSync(full, "utf-8");
        if (/ubuntu/i.test(wf)) ciPlatforms.add("Ubuntu");
        if (/macos/i.test(wf)) ciPlatforms.add("macOS");
        if (/windows/i.test(wf)) ciPlatforms.add("Windows");
      }

      if ((ext === ".py" || ext === ".ts" || ext === ".tsx" || ext === ".js" || ext === ".sh") && fs.statSync(full).size < 200000) {
        modules.push(analyzeCodeFile(rel, fs.readFileSync(full, "utf-8")));
      }
    }
  }

  walk(rootDir);

  // Build real codebase dependency edges by matching local module basenames
  const stemToPath = new Map<string, string>();
  for (const mod of modules) {
    const stem = path.basename(mod.path, path.extname(mod.path));
    stemToPath.set(stem, mod.path);
  }
  const edges: DependencyEdge[] = [];
  for (const mod of modules) {
    for (const imp of mod.imports) {
      const impStem = path.basename(imp, path.extname(imp));
      const target = stemToPath.get(impStem);
      if (target && target !== mod.path) {
        edges.push({ from: mod.path, to: target, kind: "import" });
      }
    }
  }

  const layers: Array<{ layer: string; components: string[] }> = [
    { layer: "1. Discovery & Manifests", components: skillsAndPlugins.map((s) => `${s.name} (${s.path})`) },
    { layer: "2. Reasoning & Agents", components: [...agents, ...references].slice(0, 6) },
    { layer: "3. Deterministic Scripts", components: modules.map((m) => m.path).slice(0, 8) },
    { layer: "4. Evals & Target IDEs", components: [...evalFiles.slice(0, 3), ...Array.from(harnesses)] }
  ].filter((l) => l.components.length > 0);

  return {
    fileCount,
    extCounts,
    commands: Array.from(commands).slice(0, 10),
    ciPlatforms: Array.from(ciPlatforms),
    headline,
    numbers: extractNumbers(corpus),
    architecture: {
      skillsAndPlugins,
      agents,
      evalFiles,
      references,
      supportedHarnesses: Array.from(harnesses),
      modules,
      dependencyEdges: edges,
      layers
    }
  };
}

function buildQuestions(kind: UniversalInputKind, name: string, hasCli: boolean): string[] {
  return [
    "VOICEOVER FIRST: Do you want spoken storytelling narration (e.g., en-GB-RyanNeural / en-US-AndrewNeural) or a silent 60 fps visual master?",
    `Confirm your 3-4 word max executive hero title & scene headings for '${name}'.`,
    `What top challenges & architectural layers (Exploded View + Network Diagram) should we highlight?`,
    hasCli
      ? `Should the live execution scenes animate the real detected CLI commands & module imports end to end?`
      : `What exact live execution workflow should appear right after the 3-4 word Title card?`
  ];
}

function defaultMatrix(): Record<string, string> {
  return {
    titleKpi: recommendDiagram("hero_kpi").primary,
    roadmap: recommendDiagram("chronology").primary,
    layeredArchitecture: recommendDiagram("layered_architecture").primary,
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

function ingestOfficeViaPython(filePath: string, kind: "pptx" | "docx" | "pdf"): SlideOrSection[] {
  const script =
    kind === "pptx"
      ? [
          "import json, sys",
          "from pptx import Presentation",
          "prs = Presentation(sys.argv[1])",
          "out = [{'index': i, 'title': (sl.shapes.title.text.strip() if sl.shapes.title else f'Slide {i}'), 'points': [p.text.strip() for sh in sl.shapes if sh.has_text_frame and sh != sl.shapes.title for p in sh.text_frame.paragraphs if p.text.strip()][:8]} for i, sl in enumerate(prs.slides, 1)]",
          "print(json.dumps(out))"
        ].join("\n")
      : kind === "docx"
      ? [
          "import json, sys, zipfile, xml.etree.ElementTree as ET",
          "with zipfile.ZipFile(sys.argv[1]) as z: xml_data = z.read('word/document.xml')",
          "root = ET.fromstring(xml_data)",
          "ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}",
          "paras = [t for p in root.findall('.//w:p', ns) if (t := ''.join(x.text or '' for x in p.findall('.//w:t', ns)).strip())]",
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
          "  out = [{'index': 1, 'title': 'PDF Document', 'points': ['PDF binary ingested']}]",
          "print(json.dumps(out))"
        ].join("\n");

  const parsed = JSON.parse(execFileSync("python3", ["-c", script, filePath], { encoding: "utf-8" })) as Array<{
    index: number;
    title: string;
    points: string[];
  }>;
  return parsed.map((sec) => ({ ...sec, recommendedDiagram: recommendDiagram("cli_steps").primary }));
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
      architecture: null,
      sections: [{ index: 1, title: "Product Brief", points: lines.slice(0, 8), recommendedDiagram: recommendDiagram("layered_architecture").primary }],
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
      const name = path.basename(resolved, path.extname(resolved));
      summary = {
        inputKind: kind,
        source: resolved,
        projectName: name,
        headlineHint: sections[0]?.title ?? name,
        keyNumbers: extractNumbers(sections.map((s) => s.points.join(" ")).join("\n")),
        cliOrWorkflowSteps: sections.map((s) => s.title).slice(0, 6),
        ciPlatforms: [],
        fileCount: sections.length,
        extensionCounts: { [path.extname(resolved)]: 1 },
        architecture: null,
        sections,
        suggestedBrainstormQuestions: buildQuestions(kind, name, false),
        suggestedStoryboardDataviz: defaultMatrix()
      };
    } else if (lower.endsWith(".md") || lower.endsWith(".txt") || lower.endsWith(".csv") || lower.endsWith(".json")) {
      const resolved = path.resolve(rawSource);
      const text = fs.readFileSync(resolved, "utf-8").slice(0, 64000);
      const name = path.basename(resolved, path.extname(resolved));
      summary = {
        inputKind: lower.endsWith(".csv") || lower.endsWith(".json") ? "data" : "markdown",
        source: resolved,
        projectName: name,
        headlineHint: name,
        keyNumbers: extractNumbers(text),
        cliOrWorkflowSteps: [],
        ciPlatforms: [],
        fileCount: 1,
        extensionCounts: { [path.extname(resolved)]: 1 },
        architecture: null,
        sections: [{ index: 1, title: name, points: text.split(/\r?\n/).filter(Boolean).slice(0, 8), recommendedDiagram: recommendDiagram("category_ranking").primary }],
        suggestedBrainstormQuestions: buildQuestions("data", name, false),
        suggestedStoryboardDataviz: defaultMatrix()
      };
    } else if (fs.existsSync(rawSource) && fs.statSync(rawSource).isDirectory()) {
      const resolved = path.resolve(rawSource);
      const deep = deepAnalyzeRepo(resolved);
      const name = path.basename(resolved);
      summary = {
        inputKind: "local_repo",
        source: resolved,
        projectName: name,
        headlineHint: deep.headline || name,
        keyNumbers: deep.numbers,
        cliOrWorkflowSteps: deep.commands,
        ciPlatforms: deep.ciPlatforms,
        fileCount: deep.fileCount,
        extensionCounts: deep.extCounts,
        architecture: deep.architecture,
        sections: [],
        suggestedBrainstormQuestions: buildQuestions("local_repo", name, deep.commands.length > 0),
        suggestedStoryboardDataviz: defaultMatrix()
      };
    } else {
      const repoUrl = normalizeGitHubUrl(rawSource);
      const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "dvc-repo-"));
      try {
        execFileSync("git", ["clone", "--depth", "1", repoUrl, tempRoot], { stdio: "pipe" });
        const deep = deepAnalyzeRepo(tempRoot);
        const repoName = path.basename(repoUrl, ".git");
        summary = {
          inputKind: "github",
          source: repoUrl,
          projectName: repoName,
          headlineHint: deep.headline || repoName,
          keyNumbers: deep.numbers,
          cliOrWorkflowSteps: deep.commands,
          ciPlatforms: deep.ciPlatforms,
          fileCount: deep.fileCount,
          extensionCounts: deep.extCounts,
          architecture: deep.architecture,
          sections: [],
          suggestedBrainstormQuestions: buildQuestions("github", repoName, deep.commands.length > 0),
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
    console.log(`Wrote deep ingest summary -> ${outPath}`);
  } else {
    console.log(json);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
