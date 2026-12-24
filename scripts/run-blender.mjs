#!/usr/bin/env node
/**
 * Cross-platform helper that invokes Blender headlessly for the ENDPLATE build.
 * Usage: node scripts/run-blender.mjs --tasks preview --preview-cam overview
 */
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const candidates = [
  process.env.BLENDER_PATH,
  "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe",
  "C:/Program Files/Blender Foundation/Blender 4.5/blender.exe",
  "/Applications/Blender.app/Contents/MacOS/Blender",
  "/usr/bin/blender",
].filter(Boolean);

const blender = candidates.find((p) => existsSync(p)) || "blender";
const args = [
  "-b",
  "--factory-startup",
  "--python-exit-code",
  "1",
  "--python",
  resolve("blender/build.py"),
  "--",
  ...process.argv.slice(2),
];

console.log(`[run-blender] ${blender} ${args.join(" ")}`);
const result = spawnSync(blender, args, { stdio: "inherit" });
process.exit(result.status ?? 1);
