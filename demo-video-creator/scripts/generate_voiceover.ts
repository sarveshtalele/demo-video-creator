#!/usr/bin/env node
/**
 * Executive storytelling voiceover synthesizer & clean studio audio mixer.
 * Features phonetic code-term normalization, natural 1.0x beat-fit timing audit,
 * single-pass -16 LUFS broadcast loudness normalization, and cross-platform TTS backends.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export interface NarrationSegment {
  id: string;
  startSec: number;
  maxDurationSec: number;
  text: string;
}

export interface NarrationPlan {
  durationSec: number;
  voice?: string;
  rate?: string;
  segments: NarrationSegment[];
}

export interface SegmentTiming {
  id: string;
  startSec: number;
  actualDurationSec: number;
  budgetSec: number;
  headroomSec: number;
  speedRatio: number;
  spokenText: string;
}

const PRONUNCIATION_MAP: ReadonlyArray<[RegExp, string]> = [
  [/\bskill2doc\b/gi, "skill to doc"],
  [/\bdocx2skill\b/gi, "doc X to skill"],
  [/\.docx\b/gi, " Word document"],
  [/\.pptx\b/gi, " PowerPoint deck"],
  [/\bSKILL\.md\b/g, "skill markdown"],
  [/\bevals\.json\b/g, "evals json"],
  [/\bREADME\.md\b/g, "readme"],
  [/\.skill\b/gi, " dot skill archive"],
  [/\b60\/40\b/g, "sixty forty"],
  [/\bQ&A\b/g, "Q and A"],
  [/\bSDLC\b/g, "S D L C"],
  [/\bF1\b/g, "F one"],
  [/\bmacOS\b/g, "Mac O S"],
  [/\bGitHub\b/gi, "Git Hub"],
  [/\bSkillSpector\b/gi, "Skill Spector"],
  [/\bAST\b/g, "A S T"],
  [/\bCLI\b/g, "C L I"],
  [/\bAPI\b/g, "A P I"],
  [/\bIDE\b/g, "I D E"],
  [/\bDAG\b/g, "dependency graph"],
  [/\bFSM\b/g, "state machine"],
  [/\b0\s*\/\s*100\b/g, "zero out of one hundred"],
  [/\b19\s*\/\s*19\b/g, "nineteen of nineteen"],
  [/—/g, ", "]
];

export function normalizeSpeechText(raw: string): string {
  let out = raw.trim();
  for (const [pattern, replacement] of PRONUNCIATION_MAP) {
    out = out.replace(pattern, replacement);
  }
  return out.replace(/\s+/g, " ").trim();
}

function hasBinary(cmd: string): boolean {
  try {
    execFileSync(process.platform === "win32" ? "where" : "which", [cmd], { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

function getDuration(audioFile: string): number {
  const out = execFileSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", audioFile],
    { encoding: "utf-8" }
  ).trim();
  return Number(out) || 0;
}

function trimSilenceAndConvert(inputFile: string, wavOut: string, atempoRatio: number): void {
  const afParts = [
    "silenceremove=start_periods=1:start_duration=0:start_threshold=-45dB",
    "areverse",
    "silenceremove=start_periods=1:start_duration=0:start_threshold=-45dB",
    "areverse",
    atempoRatio > 1.005 ? `atempo=${atempoRatio.toFixed(3)}` : null,
    "highpass=f=80",
    "equalizer=f=220:t=q:w=1.2:g=2.0",
    "equalizer=f=3200:t=q:w=1.4:g=1.5"
  ].filter(Boolean);

  execFileSync(
    "ffmpeg",
    ["-y", "-v", "error", "-i", inputFile, "-ar", "48000", "-ac", "2", "-af", afParts.join(","), wavOut],
    { stdio: "pipe" }
  );
}

function synthSegment(text: string, outFile: string, voice: string, rate: string): void {
  if (hasBinary("edge-tts")) {
    execFileSync("edge-tts", ["--voice", voice, `--rate=${rate}`, "--text", text, "--write-media", outFile], { stdio: "pipe" });
    return;
  }
  if (process.platform === "darwin" && hasBinary("say")) {
    const aiff = `${outFile}.aiff`;
    execFileSync("say", ["-v", "Daniel", "-o", aiff, text], { stdio: "pipe" });
    execFileSync("ffmpeg", ["-y", "-v", "error", "-i", aiff, outFile], { stdio: "pipe" });
    fs.rmSync(aiff, { force: true });
    return;
  }
  if (process.platform === "win32") {
    const wav = `${outFile}.wav`;
    const ps = `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SetOutputToWaveFile('${wav.replace(/'/g, "''")}'); $s.Speak('${text.replace(/'/g, "''")}'); $s.Dispose()`;
    execFileSync("powershell", ["-NoProfile", "-Command", ps], { stdio: "pipe" });
    execFileSync("ffmpeg", ["-y", "-v", "error", "-i", wav, outFile], { stdio: "pipe" });
    fs.rmSync(wav, { force: true });
    return;
  }
  throw new Error("No TTS backend available (install edge-tts, macOS say, or Windows System.Speech).");
}

function main(): void {
  const args = process.argv.slice(2);
  const get = (flag: string, fallback?: string): string => {
    const idx = args.indexOf(flag);
    if (idx !== -1 && args[idx + 1]) return args[idx + 1];
    if (fallback !== undefined) return fallback;
    throw new Error(`Missing flag ${flag}`);
  };

  const planPath = path.resolve(get("--narration"));
  const outPath = path.resolve(get("--out"));
  const plan = JSON.parse(fs.readFileSync(planPath, "utf-8")) as NarrationPlan;
  const voice = plan.voice ?? "en-US-AndrewNeural";
  const rate = plan.rate ?? "-2%";
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "dvc-vo-"));

  try {
    const timings: SegmentTiming[] = [];
    const prepared: Array<{ file: string; startMs: number }> = [];

    for (const seg of plan.segments) {
      const spokenText = normalizeSpeechText(seg.text);
      const rawFile = path.join(tempDir, `${seg.id}.raw.mp3`);
      const trimmedProbeFile = path.join(tempDir, `${seg.id}.probe.wav`);
      const finalFile = path.join(tempDir, `${seg.id}.final.wav`);

      synthSegment(spokenText, rawFile, voice, rate);
      trimSilenceAndConvert(rawFile, trimmedProbeFile, 1.0);
      const rawDur = getDuration(trimmedProbeFile);
      const budget = Math.max(1.0, seg.maxDurationSec - 0.35);

      let ratio = 1.0;
      if (rawDur > budget) {
        ratio = rawDur / budget;
        if (ratio > 1.08) {
          throw new Error(
            `Narration segment '${seg.id}' is too long (${rawDur.toFixed(2)}s vs ${budget.toFixed(2)}s budget, ${ratio.toFixed(2)}x needed). Shorten script so speech sounds natural at 1.0x.`
          );
        }
        trimSilenceAndConvert(rawFile, finalFile, ratio);
      } else {
        fs.copyFileSync(trimmedProbeFile, finalFile);
      }

      const finalDur = getDuration(finalFile);
      timings.push({
        id: seg.id,
        startSec: seg.startSec,
        actualDurationSec: Number(finalDur.toFixed(2)),
        budgetSec: Number(budget.toFixed(2)),
        headroomSec: Number((budget - finalDur).toFixed(2)),
        speedRatio: Number(ratio.toFixed(3)),
        spokenText
      });
      prepared.push({ file: finalFile, startMs: Math.round(seg.startSec * 1000) });
    }

    // Generate clean silence canvas + overlay each segment at exact startMs with a single loudnorm pass
    const inputs: string[] = ["-f", "lavfi", "-t", String(plan.durationSec), "-i", "anullsrc=r=48000:cl=stereo"];
    const filterParts: string[] = [];
    const mixLabels: string[] = ["[0:a]"];

    prepared.forEach((item, i) => {
      const idx = i + 1;
      inputs.push("-i", item.file);
      filterParts.push(`[${idx}:a]adelay=${item.startMs}|${item.startMs}[s${idx}]`);
      mixLabels.push(`[s${idx}]`);
    });

    filterParts.push(
      `${mixLabels.join("")}amix=inputs=${mixLabels.length}:duration=first:normalize=0,atrim=0:${plan.durationSec},acompressor=threshold=-16dB:ratio=2.5:attack=10:release=140,loudnorm=I=-16:TP=-1.5:LRA=7[out]`
    );

    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    execFileSync(
      "ffmpeg",
      ["-y", "-v", "error", ...inputs, "-filter_complex", filterParts.join(";"), "-map", "[out]", "-c:a", "aac", "-b:a", "192k", outPath],
      { stdio: "pipe" }
    );

    console.log(JSON.stringify({ ok: true, voice, outPath, timings }, null, 2));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
