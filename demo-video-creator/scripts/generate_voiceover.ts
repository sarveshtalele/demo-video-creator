#!/usr/bin/env node
/**
 * Executive storytelling voiceover synthesizer & studio audio mixer.
 * Uses neural edge-tts when available (fallback: macOS say / Windows SAPI5), auto-fits each line
 * inside its beat window, applies studio broadcast EQ + -16 LUFS loudnorm, and mixes an optional
 * subtle warm ambient pad via FFmpeg.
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
  ambientPad?: boolean;
  segments: NarrationSegment[];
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

function synthSegment(text: string, outFile: string, voice: string): void {
  if (hasBinary("edge-tts")) {
    execFileSync("edge-tts", ["--voice", voice, "--text", text, "--write-media", outFile], { stdio: "pipe" });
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
  const voice = plan.voice ?? "en-US-AndrewMultilingualNeural";
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "dvc-vo-"));

  try {
    const fittedFiles: Array<{ file: string; startMs: number }> = [];
    for (const seg of plan.segments) {
      const rawFile = path.join(tempDir, `${seg.id}.raw.mp3`);
      const fitFile = path.join(tempDir, `${seg.id}.fit.wav`);
      synthSegment(seg.text, rawFile, voice);
      const actualDur = getDuration(rawFile);
      const targetWindow = Math.max(1.0, seg.maxDurationSec - 0.35);
      const tempo = actualDur > targetWindow ? Math.min(1.22, Number((actualDur / targetWindow).toFixed(3))) : 1.0;

      const af = [
        tempo > 1.0 ? `atempo=${tempo}` : null,
        "highpass=f=85",
        "equalizer=f=220:t=q:w=1.2:g=2.5",
        "acompressor=threshold=-16dB:ratio=3:attack=10:release=120",
        "loudnorm=I=-16:TP=-1.5"
      ].filter(Boolean).join(",");

      execFileSync(
        "ffmpeg",
        ["-y", "-v", "error", "-i", rawFile, "-ar", "48000", "-ac", "2", "-af", af, fitFile],
        { stdio: "pipe" }
      );
      fittedFiles.push({ file: fitFile, startMs: Math.round(seg.startSec * 1000) });
    }

    const inputs: string[] = [];
    const filterParts: string[] = [];
    const mixLabels: string[] = [];

    // Subtle studio harmonic pad under voiceover (-30 dB warm ambient bed)
    const usePad = plan.ambientPad !== false;
    if (usePad) {
      const padExpr = "0.020*sin(2*PI*130.81*t)+0.014*sin(2*PI*196.00*t)+0.010*sin(2*PI*246.94*t)";
      filterParts.push(
        `aevalsrc=${padExpr}:s=48000:c=stereo:d=${plan.durationSec},lowpass=f=520,afade=t=in:st=0:d=1.2,afade=t=out:st=${Math.max(0, plan.durationSec - 1.5)}:d=1.5,volume=0.35[pad]`
      );
      mixLabels.push("[pad]");
    }

    fittedFiles.forEach((item, idx) => {
      inputs.push("-i", item.file);
      filterParts.push(`[${idx}:a]adelay=${item.startMs}|${item.startMs},apad=whole_dur=${plan.durationSec}[v${idx}]`);
      mixLabels.push(`[v${idx}]`);
    });

    const amixInputs = mixLabels.length;
    filterParts.push(
      `${mixLabels.join("")}amix=inputs=${amixInputs}:duration=first:normalize=0,atrim=0:${plan.durationSec},loudnorm=I=-16:TP=-1.5[out]`
    );

    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    execFileSync(
      "ffmpeg",
      ["-y", "-v", "error", ...inputs, "-filter_complex", filterParts.join(";"), "-map", "[out]", "-c:a", "aac", "-b:a", "192k", outPath],
      { stdio: "pipe" }
    );
    console.log(`Generated executive voiceover (${plan.segments.length} segments, ${plan.durationSec}s) -> ${outPath}`);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
