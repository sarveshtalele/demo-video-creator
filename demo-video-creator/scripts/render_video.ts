#!/usr/bin/env node
/**
 * Fast zero-HyperFrames deterministic TypeScript 60fps renderer.
 * Uses direct Chromium CDP screenshots across parallel CPU workers + static-frame buffer reuse
 * + libx264 veryfast piping and direct AAC voiceover muxing.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";

declare global {
  interface Window {
    __renderFrame?: (timeSec: number) => boolean | void;
  }
}

interface RenderConfig {
  entry: string;
  duration: number;
  fps: number;
  width: number;
  height: number;
  workers: number;
  out: string;
  crf: number;
  audio?: string;
  chromiumPath?: string;
}

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".json": "application/json; charset=utf-8"
};

function findChromiumExecutable(explicit?: string): string {
  if (explicit && fs.existsSync(explicit)) return explicit;
  const candidates = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  const cacheBase = path.join(os.homedir(), ".cache", "hyperframes", "chrome", "chrome-headless-shell");
  if (fs.existsSync(cacheBase)) {
    const entries = fs.readdirSync(cacheBase, { recursive: true, withFileTypes: true });
    for (const e of entries) {
      if (e.isFile() && e.name.startsWith("chrome-headless-shell")) {
        return path.join(e.parentPath, e.name);
      }
    }
  }
  throw new Error("No Chromium/Chrome executable found. Pass --chromium-path <path>.");
}

function startStaticServer(rootDir: string): Promise<{ server: http.Server; baseUrl: string }> {
  const safeRoot = path.resolve(rootDir);
  const server = http.createServer((req, res) => {
    const rawUrl = (req.url ?? "/").split("?")[0];
    const rel = rawUrl === "/" ? "/index.html" : rawUrl;
    const target = path.resolve(safeRoot, `.${path.normalize(rel)}`);
    if (!target.startsWith(safeRoot + path.sep) && target !== safeRoot) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      res.writeHead(404).end("Not found");
      return;
    }
    const ext = path.extname(target).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream" });
    fs.createReadStream(target).pipe(res);
  });

  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") throw new Error("Failed to bind server");
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function renderChunk(
  executablePath: string,
  pageUrl: string,
  startFrame: number,
  endFrame: number,
  cfg: RenderConfig,
  chunkOut: string
): Promise<number> {
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"]
  });
  const context = await browser.newContext({
    viewport: { width: cfg.width, height: cfg.height },
    deviceScaleFactor: 1
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  let reusedFrames = 0;

  try {
    await page.goto(pageUrl, { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });

    const ff = spawn(
      "ffmpeg",
      [
        "-y", "-f", "image2pipe", "-vcodec", "png", "-r", String(cfg.fps), "-i", "pipe:0",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", String(cfg.crf), "-preset", "veryfast", chunkOut
      ],
      { stdio: ["pipe", "ignore", "pipe"] }
    );

    let ffErr = "";
    ff.stderr.on("data", (chunk: Buffer) => {
      ffErr += chunk.toString();
    });

    const ffExit = new Promise<void>((resolve, reject) => {
      ff.on("close", (code) => {
        if (code === 0) resolve();
        else reject(new Error(`ffmpeg exited with ${code}: ${ffErr.slice(-500)}`));
      });
    });

    let lastBuf: Buffer | null = null;
    for (let f = startFrame; f < endFrame; f++) {
      const t = f / cfg.fps;
      const changed = await page.evaluate((timeSec: number) => {
        if (typeof window.__renderFrame === "function") {
          const res = window.__renderFrame(timeSec);
          return res !== false;
        }
        return true;
      }, t);

      let buf: Buffer;
      if (!changed && lastBuf) {
        buf = lastBuf;
        reusedFrames++;
      } else {
        const { data } = await cdp.send("Page.captureScreenshot", {
          format: "png",
          optimizeForSpeed: true
        });
        buf = Buffer.from(data, "base64");
        lastBuf = buf;
      }

      if (!ff.stdin.write(buf)) {
        await new Promise<void>((r) => ff.stdin.once("drain", r));
      }
    }
    ff.stdin.end();
    await ffExit;
    return reusedFrames;
  } finally {
    await browser.close();
  }
}

async function concatAndMux(chunks: string[], outPath: string, audioPath?: string): Promise<void> {
  const listFile = `${outPath}.concat.txt`;
  const lines = chunks.map((c) => `file '${c.replace(/'/g, "'\\''")}'`).join("\n");
  fs.writeFileSync(listFile, lines, "utf-8");

  const args = audioPath
    ? [
        "-y", "-f", "concat", "-safe", "0", "-i", listFile, "-i", audioPath,
        "-c:v", "copy", "-c:a", "aac", "-shortest", "-movflags", "+faststart", outPath
      ]
    : ["-y", "-f", "concat", "-safe", "0", "-i", listFile, "-c", "copy", "-movflags", "+faststart", outPath];

  await new Promise<void>((resolve, reject) => {
    const ff = spawn("ffmpeg", args, { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    ff.stderr.on("data", (d: Buffer) => (err += d.toString()));
    ff.on("close", (code) => {
      fs.rmSync(listFile, { force: true });
      if (code === 0) resolve();
      else reject(new Error(`concat failed: ${err.slice(-500)}`));
    });
  });
}

function parseArgs(): RenderConfig {
  const args = process.argv.slice(2);
  const get = (flag: string, fallback?: string): string => {
    const idx = args.indexOf(flag);
    if (idx !== -1 && args[idx + 1]) return args[idx + 1];
    if (fallback !== undefined) return fallback;
    throw new Error(`Missing required flag ${flag}`);
  };
  const defaultWorkers = String(Math.min(8, Math.max(2, os.cpus().length)));
  return {
    entry: path.resolve(get("--entry")),
    duration: Number(get("--duration")),
    fps: Number(get("--fps", "60")),
    width: Number(get("--width", "1920")),
    height: Number(get("--height", "1080")),
    workers: Math.max(1, Math.min(8, Number(get("--workers", defaultWorkers)))),
    out: path.resolve(get("--out")),
    crf: Number(get("--crf", "15")),
    audio: args.includes("--audio") ? path.resolve(get("--audio")) : undefined,
    chromiumPath: args.includes("--chromium-path") ? get("--chromium-path") : undefined
  };
}

async function main(): Promise<void> {
  const cfg = parseArgs();
  const rootDir = path.dirname(cfg.entry);
  const entryName = path.basename(cfg.entry);
  const executablePath = findChromiumExecutable(cfg.chromiumPath);
  const totalFrames = Math.round(cfg.duration * cfg.fps);

  fs.mkdirSync(path.dirname(cfg.out), { recursive: true });
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "dvc-render-"));
  const { server, baseUrl } = await startStaticServer(rootDir);
  const startTime = Date.now();

  try {
    const pageUrl = `${baseUrl}/${entryName}`;
    const workerCount = Math.min(cfg.workers, totalFrames);
    const framesPerWorker = Math.ceil(totalFrames / workerCount);
    const jobs: Array<Promise<{ chunkPath: string; reused: number }>> = [];

    console.log(
      `Rendering ${totalFrames} frames (${cfg.duration}s @ ${cfg.fps}fps, ${cfg.width}x${cfg.height}) across ${workerCount} CDP Chromium workers${cfg.audio ? " + voiceover" : ""}...`
    );

    for (let w = 0; w < workerCount; w++) {
      const startFrame = w * framesPerWorker;
      const endFrame = Math.min(totalFrames, (w + 1) * framesPerWorker);
      if (startFrame >= endFrame) break;
      const chunkPath = path.join(tempDir, `chunk-${String(w).padStart(2, "0")}.mp4`);
      jobs.push(renderChunk(executablePath, pageUrl, startFrame, endFrame, cfg, chunkPath).then((reused) => ({ chunkPath, reused })));
    }

    const done = await Promise.all(jobs);
    const totalReused = done.reduce((acc, d) => acc + d.reused, 0);
    await concatAndMux(done.map((d) => d.chunkPath), cfg.out, cfg.audio);
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    const bytes = fs.statSync(cfg.out).size;
    console.log(
      `Done: ${cfg.out} (${(bytes / (1024 * 1024)).toFixed(2)} MB, static-dedup ${totalReused} frames) in ${elapsed}s`
    );
  } finally {
    server.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
