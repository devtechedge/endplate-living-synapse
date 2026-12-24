#!/usr/bin/env node
/**
 * Verifies the rendered loop and produces the QA contact sheet.
 *
 *   node scripts/finalize-film.mjs public/specimen/film/endplate-loop.mp4
 *
 * - probes codec, resolution, frame rate, frame count and duration
 * - ensures the MP4 is "faststart" (moov atom before mdat), remuxing if needed
 * - measures the loop seam (frame 287 vs frame 0)
 * - writes docs/qa/loop-contact-sheet.jpg from eight evenly spaced frames
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";

const film = resolve(process.argv[2] ?? "public/specimen/film/endplate-loop.mp4");
if (!existsSync(film)) {
  console.error(`[finalize-film] missing ${film}`);
  process.exit(1);
}

function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts });
}

function atoms(file) {
  const buf = readFileSync(file);
  const out = [];
  let pos = 0;
  while (pos + 8 <= buf.length) {
    let size = buf.readUInt32BE(pos);
    const type = buf.toString("ascii", pos + 4, pos + 8);
    if (size === 1) size = Number(buf.readBigUInt64BE(pos + 8));
    if (size < 8) break;
    out.push({ type, pos, size });
    pos += size;
  }
  return out;
}

function isFaststart(file) {
  const list = atoms(file);
  const moov = list.findIndex((a) => a.type === "moov");
  const mdat = list.findIndex((a) => a.type === "mdat");
  return moov !== -1 && mdat !== -1 && moov < mdat;
}

// 1. Faststart remux when needed.
if (!isFaststart(film)) {
  const tmp = film.replace(/\.mp4$/, ".faststart.mp4");
  run("ffmpeg", ["-y", "-loglevel", "error", "-i", film, "-c", "copy", "-movflags", "+faststart", tmp]);
  renameSync(tmp, film);
  console.log("[finalize-film] remuxed with +faststart");
}

// 2. Probe.
const probe = JSON.parse(
  run("ffprobe", [
    "-v", "error", "-select_streams", "v:0", "-count_frames",
    "-show_entries", "stream=codec_name,width,height,r_frame_rate,nb_read_frames,pix_fmt:format=duration,size,bit_rate",
    "-of", "json", film,
  ]),
);
const stream = probe.streams[0];
const format = probe.format;
const info = {
  codec: stream.codec_name,
  width: Number(stream.width),
  height: Number(stream.height),
  fps: stream.r_frame_rate,
  frames: Number(stream.nb_read_frames),
  duration: Number(Number(format.duration).toFixed(3)),
  bytes: Number(format.size),
  mb: Number((Number(format.size) / 1048576).toFixed(2)),
  faststart: isFaststart(film),
};

// 3. Loop seam: mean absolute luma difference between frame 0 and the last frame.
function grayFrame(index) {
  return execFileSync(
    "ffmpeg",
    ["-v", "error", "-i", film, "-vf", `select=eq(n\\,${index}),scale=160:90,format=gray`, "-frames:v", "1", "-f", "rawvideo", "-"],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
}
const first = grayFrame(0);
const last = grayFrame(info.frames - 1);
let diff = 0;
for (let i = 0; i < first.length; i++) diff += Math.abs(first[i] - last[i]);
info.seamMeanAbsDiff = Number((diff / first.length).toFixed(2));

// 4. Contact sheet from eight evenly spaced frames.
const sheet = resolve("docs/qa/loop-contact-sheet.jpg");
mkdirSync(dirname(sheet), { recursive: true });
const picks = [0, 41, 82, 123, 164, 205, 246, 287].filter((n) => n < info.frames);
const select = picks.map((n) => `eq(n\\,${n})`).join("+");
run("ffmpeg", [
  "-y", "-loglevel", "error", "-i", film,
  "-vf", `select='${select}',scale=640:360,tile=4x2:padding=6:margin=6:color=0x120709`,
  "-frames:v", "1", "-q:v", "3", sheet,
]);
info.contactSheet = sheet;
info.contactFrames = picks;
info.contactSheetBytes = statSync(sheet).size;

console.log(JSON.stringify(info, null, 2));
