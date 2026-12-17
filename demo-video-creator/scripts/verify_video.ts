#!/usr/bin/env node
/**
 * Independent AV MP4 + Executive Title + DataViz whitelist verifier for demo-video-creator.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { validateStoryboardDiagrams, type StoryboardDoc } from "./select_dataviz.ts";

interface VerifyResult {
  ok: boolean;
  video: {
    path: string;
    codec: string;
    width: number;
    height: number;
    fps: number;
    durationSec: number;
    nbFrames: number;
    bytes: number;
    audioCodec: string | null;
  };
  datavizCheck: { ok: boolean; errors: string[] };
  decodedFrames: string[];
}

function main(): void {
  const args = process.argv.slice(2);
  const get = (flag: string, fallback?: string): string => {
    const idx = args.indexOf(flag);
    if (idx !== -1 && args[idx + 1]) return args[idx + 1];
    if (fallback !== undefined) return fallback;
    throw new Error(`Missing flag ${flag}`);
  };
  const requireAudio = args.includes("--require-audio");

  const videoPath = path.resolve(get("--video"));
  const storyboardPath = path.resolve(get("--storyboard"));
  const framesDir = path.resolve(get("--frames-dir", "/tmp/dvc-verify"));

  const probeRaw = execFileSync(
    "ffprobe",
    [
      "-v", "error", "-show_entries", "format=size,duration",
      "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames",
      "-of", "json", videoPath
    ],
    { encoding: "utf-8" }
  );
  const probe = JSON.parse(probeRaw) as {
    format: { size: string; duration: string };
    streams: Array<{ codec_type: string; codec_name: string; width?: number; height?: number; r_frame_rate?: string; nb_frames?: string }>;
  };

  const vStream = probe.streams.find((s) => s.codec_type === "video");
  const aStream = probe.streams.find((s) => s.codec_type === "audio");
  if (!vStream || !vStream.r_frame_rate) throw new Error("No video stream found in MP4");

  const [num, den] = vStream.r_frame_rate.split("/").map(Number);
  const fps = den ? num / den : num;
  const durationSec = Number(probe.format.duration);
  const bytes = Number(probe.format.size);

  const storyboard = JSON.parse(fs.readFileSync(storyboardPath, "utf-8")) as StoryboardDoc;
  const datavizCheck = validateStoryboardDiagrams(storyboard);

  fs.mkdirSync(framesDir, { recursive: true });
  const sampleTimes = storyboard.beats.map((b) => Math.min(durationSec - 0.1, Number((b.startSec + b.durationSec * 0.58).toFixed(2))));
  const decodedFrames: string[] = [];

  sampleTimes.forEach((sec, idx) => {
    const outPng = path.join(framesDir, `beat-${String(idx + 1).padStart(2, "0")}-t${sec}s.png`);
    execFileSync("ffmpeg", ["-y", "-v", "error", "-ss", String(sec), "-i", videoPath, "-frames:v", "1", outPng], { stdio: "pipe" });
    decodedFrames.push(outPng);
  });

  const ok =
    datavizCheck.ok &&
    bytes > 0 &&
    vStream.width === storyboard.width &&
    vStream.height === storyboard.height &&
    Math.abs(fps - storyboard.fps) < 0.1 &&
    (!requireAudio || Boolean(aStream));

  const result: VerifyResult = {
    ok,
    video: {
      path: videoPath,
      codec: vStream.codec_name,
      width: vStream.width ?? 0,
      height: vStream.height ?? 0,
      fps,
      durationSec,
      nbFrames: Number(vStream.nb_frames ?? 0),
      bytes,
      audioCodec: aStream?.codec_name ?? null
    },
    datavizCheck,
    decodedFrames
  };

  console.log(JSON.stringify(result, null, 2));
  process.exit(ok ? 0 : 1);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
