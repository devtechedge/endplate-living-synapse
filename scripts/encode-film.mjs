#!/usr/bin/env node
/**
 * Encode the rendered loop to the shipping 1080p24 web master.
 *
 * Blender's direct H.264 output is roughly 11 Mbps, over the 6 MB budget for the
 * 12 s film. This deterministic two-pass pass targets 3.8 Mbps and adds
 * faststart, leaving the full render untouched as a master.
 *
 *   node scripts/encode-film.mjs blender/out/film_seg/combined.mp4
 *   node scripts/encode-film.mjs blender/out/film_seg/combined.mp4 public/specimen/film/endplate-loop.mp4
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const input = resolve(process.argv[2] ?? "blender/out/film_seg/combined.mp4");
const output = resolve(process.argv[3] ?? "public/specimen/film/endplate-loop.mp4");
if (!existsSync(input)) {
  console.error(`[encode-film] missing ${input}`);
  process.exit(1);
}

const work = mkdtempSync(join(tmpdir(), "endplate-encode-"));
const passlog = join(work, "x264");
const encoded = join(work, "endplate-loop.mp4");
const args = [
  "-y", "-loglevel", "error",
  "-i", input,
  "-an",
  "-c:v", "libx264", "-preset", "slow", "-profile:v", "high", "-level", "4.1",
  "-b:v", "3800k", "-maxrate", "6000k", "-bufsize", "12000k",
  "-pix_fmt", "yuv420p", "-r", "24", "-g", "48",
  "-passlogfile", passlog,
  "-metadata", "title=ENDPLATE - The Living Synapse",
];

try {
  execFileSync("ffmpeg", [...args, "-pass", "1", "-f", "null", "-"], { stdio: "inherit" });
  execFileSync("ffmpeg", [...args, "-pass", "2", "-movflags", "+faststart", encoded], { stdio: "inherit" });

  const bytes = statSync(encoded).size;
  const budget = 6_000_000;
  console.log(`[encode-film] encoded ${bytes.toLocaleString("en-US")} bytes (${(bytes / 1048576).toFixed(2)} MiB)`);
  if (bytes > budget) {
    console.error(`[encode-film] over the ${budget.toLocaleString("en-US")} byte budget`);
    process.exitCode = 1;
  } else {
    mkdirSync(dirname(output), { recursive: true });
    copyFileSync(encoded, output);
    console.log(`[encode-film] wrote ${output}`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
