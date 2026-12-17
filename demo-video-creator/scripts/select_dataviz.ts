#!/usr/bin/env node
/**
 * Data Viz Project catalog whitelist, architecture diagram selector,
 * and strict 3-4 word executive heading validator.
 */
import fs from "node:fs";
import path from "node:path";

export interface DecisionRule {
  intent: string;
  dataShape: string;
  primary: string;
  fallback: string;
  motionPattern: string;
}

export interface StoryboardBeat {
  id: string;
  title: string;
  headline: string;
  startSec: number;
  durationSec: number;
  questionAnswered: string;
  dataviz?: string[];
}

export interface StoryboardDoc {
  title: string;
  heroTitle: string;
  fps: number;
  width: number;
  height: number;
  beats: StoryboardBeat[];
}

export const DATAVIZ_CATALOG: readonly string[] = [
  "Alluvial Diagram", "Sankey Diagram", "Line Graph", "Donut Chart", "Bar Chart (Vertical)",
  "Exploded View Drawing", "Polar Area Chart", "Radial Bar Chart", "Sunburst Diagram", "Heat Map",
  "Pictorial Percentage Chart", "Treemap", "Stacked Bar Chart", "Radial Histogram", "Flow Map",
  "Grouped Bar Chart", "Sorted Stream Graph", "Chord Diagram", "Proportional Area Chart (Square)",
  "Hexagonal Binning", "Table Chart", "Pictorial Stacked Chart", "Radial Line Graph",
  "Choropleth Map", "Multi-level Donut Chart", "Arc Diagram", "Progress Bar",
  "Proportional Area Chart (Circle)", "Pictorial Fraction Chart", "Matrix Diagram (Roof Shaped)",
  "Waterfall Plot", "Stream Graph", "Hyperbolic Tree", "Bubble Map", "Bubble Chart", "Pie Chart",
  "Packed Circle Chart", "Matrix Diagram", "Boxplot", "Isoline Map", "Funnel Chart", "Word Cloud",
  "Mind Map", "Parallel Sets", "Violin Plot", "Fishbone Diagram", "Nested Proportional Area Chart",
  "Timeline", "Stacked Area Chart", "Gantt Chart", "Radar Diagram", "Hanging Rootogram",
  "Population Pyramid", "Hive Plot", "Scatter Plot", "Waterfall Chart", "Dot Plot",
  "Pictorial Unit Chart", "3D Stream Graph", "Histogram", "Linear Process Diagram", "Transit Map",
  "Parallel Coordinates", "Topographic Map", "Cycle Diagram", "Angular Gauge", "Convex Treemap",
  "Semi Circle Donut Chart", "Flow Chart", "Bullet Graph", "Cluster Analysis", "Pareto Chart",
  "Area Chart", "Sociogram", "SWOT Analysis", "Venn Diagram", "Euler Diagram", "Icicle Diagram",
  "Solid Gauge Chart", "Candlestick Chart", "Contour Plot", "Polar Chart", "Phase Diagram",
  "Swimlane Flow Chart", "Pyramid Chart", "Kagi Chart", "Organisational Chart", "Comparison Chart",
  "Target Diagram", "Bagplot", "Column Range", "Compound Bubble and Pie Chart", "Span Chart",
  "Tally Chart", "Ternary Plot", "Range Area Chart", "Process Diagram", "Ternary Contour Plot",
  "Waffle Chart", "Dumbbell Plot", "Jitter Plot", "Network Visualisation", "Marimekko Chart",
  "Slope Chart", "Butterfly Chart", "Lollipop Chart", "Chernoff Faces", "Cartogram",
  "Bubble-based Heat Map", "Bar Chart (Horizontal)", "Bubble Timeline", "Connection Map",
  "Circular Heat Map", "Beeswarm Plot", "Bump Chart", "Strip Plot", "Icon and Number",
  "Bar Chart on a Map", "Dendrogram", "Non-ribbon Chord Diagram", "Layered Area Chart",
  "Circular Bubble Chart", "Proportional Area Chart (Half Circle)", "Dot Density Map",
  "Spiral Histogram", "Nomogram", "Win-loss Sparkline", "Scaled-up Number", "Sparkline",
  "Column Sparkline", "Profile Map", "Icon Count", "Fan Chart (Genealogy)", "Dot Chart",
  "Clustered Force Layout", "Stacked Ordered Area Chart", "Illustration Diagram",
  "Multiple Series 3D Bar Chart", "Curved Bar Chart", "Fan Chart (Time Series)", "Control Chart",
  "Counts Plot", "Pin Map", "Spiral Heat Map", "Radial Convergences", "Radial Area Chart",
  "Spline Graph", "Opposite Diagram", "Trendline", "Taylor Diagram",
  "Proportional Area Chart (Icon)", "Pictorial Bar Chart", "Pyramid Diagram",
  "Stepped Line Graph", "3D Scatter Plot", "Development and Causes", "Error Bars", "Route Map",
  "Multi-level Pie Chart", "Connected Scatter Plot", "Pie Chart on a Map", "Triangle Bar Chart",
  "Scaled Timeline", "Renko Chart", "Step by Step Illustration", "Matrix Diagram (Y-Shaped)"
] as const;

const CATALOG_SET = new Set<string>(DATAVIZ_CATALOG);

export const DECISION_MATRIX: readonly DecisionRule[] = [
  { intent: "hero_kpi", dataShape: "1-3 standout metrics + icon", primary: "Icon and Number", fallback: "Scaled-up Number", motionPattern: "Damped spring counter count-up + badge lock" },
  { intent: "chronology", dataShape: "4-6 ordered video/lifecycle milestones", primary: "Timeline", fallback: "Bubble Timeline", motionPattern: "Playhead sweeps left to right illuminating milestone nodes" },
  { intent: "layered_architecture", dataShape: "3-5 stacked system/plugin/skill layers", primary: "Exploded View Drawing", fallback: "Illustration Diagram", motionPattern: "Isometric architecture planes separate cleanly with callout badges" },
  { intent: "problem_vs_solution", dataShape: "Two-state contrast across dimensions", primary: "Comparison Chart", fallback: "Matrix Diagram", motionPattern: "Problem items pulse left -> solved pane snaps right" },
  { intent: "capability_radar", dataShape: "4-7 normalized multi-axis capability scores", primary: "Radar Diagram", fallback: "Grouped Bar Chart", motionPattern: "Polygon morphs outward from baseline to verified perimeter" },
  { intent: "cli_steps", dataShape: "3-6 ordered workflow stages", primary: "Step by Step Illustration", fallback: "Linear Process Diagram", motionPattern: "Sequential highlight synced to live terminal output" },
  { intent: "volume_split", dataShape: "1 input pool splitting into categorized streams", primary: "Sankey Diagram", fallback: "Alluvial Diagram", motionPattern: "Cubic Bezier ribbons stroke left-to-right with moving data packets" },
  { intent: "repo_composition", dataShape: "4-8 weighted asset categories", primary: "Treemap", fallback: "Stacked Bar Chart", motionPattern: "Proportional area tiles spring outward by category weight" },
  { intent: "state_machine", dataShape: "Ordered state transitions and validation gates", primary: "Flow Chart", fallback: "Swimlane Flow Chart", motionPattern: "Active state node illuminates progressively across rail" },
  { intent: "ast_topology", dataShape: "Codebase modules/agents and directed import edges", primary: "Network Visualisation", fallback: "Organisational Chart", motionPattern: "Edge pulses travel along real import paths from core to leaf" },
  { intent: "before_after_lift", dataShape: "Baseline vs improved metrics", primary: "Dumbbell Plot", fallback: "Slope Chart", motionPattern: "Baseline anchor dot locks, span bar stretches to green V2 dot" },
  { intent: "pass_rate_ring", dataShape: "Bounded completion or pass ratio (0..100%)", primary: "Donut Chart", fallback: "Progress Bar", motionPattern: "Circular arc stroke fills cleanly around center score" },
  { intent: "size_waterfall", dataShape: "Starting load minus staged optimizations -> final output", primary: "Waterfall Chart", fallback: "Funnel Chart", motionPattern: "Staged delta bars cascade smoothly down to final target" },
  { intent: "safety_threshold", dataShape: "Bounded security audit score (0..100 / PASS)", primary: "Solid Gauge Chart", fallback: "Angular Gauge", motionPattern: "Semicircular arc sweeps into emerald zone with needle dot" },
  { intent: "os_ide_matrix", dataShape: "Two categorical dimensions (IDE/OS x Scope/Platform)", primary: "Matrix Diagram", fallback: "Table Chart", motionPattern: "Diagonal wave checkmarks illuminate supported intersections" }
] as const;

export function recommendDiagram(intent: string): DecisionRule {
  return DECISION_MATRIX.find((r) => r.intent === intent) ?? DECISION_MATRIX[0];
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function validateStoryboardDiagrams(storyboard: StoryboardDoc): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!storyboard.heroTitle || countWords(storyboard.heroTitle) < 1 || countWords(storyboard.heroTitle) > 4) {
    errors.push(`heroTitle '${storyboard.heroTitle ?? ""}' must be 1-4 words max for enterprise stakeholders.`);
  }
  if (!Array.isArray(storyboard.beats) || storyboard.beats.length === 0) {
    errors.push("Storyboard must contain at least one beat.");
    return { ok: false, errors };
  }
  for (const beat of storyboard.beats) {
    const hWords = countWords(beat.headline ?? "");
    if (!beat.headline || hWords < 1 || hWords > 4) {
      errors.push(`Beat '${beat.id}' headline '${beat.headline ?? ""}' has ${hWords} words; every heading MUST be 3-4 words max.`);
    }
    const charts = beat.dataviz ?? [];
    if (charts.length > 3) {
      errors.push(`Beat '${beat.id}' lists ${charts.length} diagrams (max 3 paired infographics per beat).`);
    }
    for (const chart of charts) {
      if (!CATALOG_SET.has(chart)) {
        errors.push(`Beat '${beat.id}' uses non-catalog chart '${chart}'. Must match datavizproject.com exact name.`);
      }
    }
  }
  return { ok: errors.length === 0, errors };
}

function main(): void {
  const args = process.argv.slice(2);
  const idxStory = args.indexOf("--storyboard");
  const idxIntent = args.indexOf("--intent");

  if (idxIntent !== -1 && args[idxIntent + 1]) {
    console.log(JSON.stringify(recommendDiagram(args[idxIntent + 1]), null, 2));
    return;
  }

  if (idxStory !== -1 && args[idxStory + 1]) {
    const resolved = path.resolve(args[idxStory + 1]);
    const raw = JSON.parse(fs.readFileSync(resolved, "utf-8")) as StoryboardDoc;
    const result = validateStoryboardDiagrams(raw);
    console.log(JSON.stringify(result, null, 2));
    process.exit(result.ok ? 0 : 1);
  }

  console.log(JSON.stringify({ catalogCount: DATAVIZ_CATALOG.length, decisionRules: DECISION_MATRIX }, null, 2));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
