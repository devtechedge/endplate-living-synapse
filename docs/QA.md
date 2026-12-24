# ENDPLATE - QA evidence

Every number in this file was measured on the machine described below during the release pass on
2026-12-24. Nothing here is estimated unless it is labelled as such. Commands are listed with their
working directory (`endplate-living-synapse/`) and can be re-run from a clean checkout.

## 1. Environment

| Component | Version / value |
| --- | --- |
| OS | Windows 11 (win32), Git Bash + PowerShell 7 |
| CPU | 8 logical cores |
| RAM | 15.6 GB |
| GPU | Hardware WebGL via ANGLE/D3D11 in headless Chromium (`--use-angle=d3d11 --ignore-gpu-blocklist --enable-gpu`) |
| Blender | 5.3.1 (hash `6dba84d904e6`), headless `-b --factory-startup` |
| FFmpeg | 8.1.1-full_build (gyan.dev) |
| Bun / Node | 1.4.4 / 24.22.1 (GitHub Actions workflow uses Node 22) |
| Vite / React / TypeScript | 7.x / 19.3.1 / 5.9.3 |
| Three.js / R3F / Drei | 0.187 / 9.8.2 / 10.7.9 |
| Vitest / Playwright | 4.1.12 / 1.66.1 |
| Vercel CLI | 60.0.1 (remote builder: Vercel CLI 69.8.0, 2 cores, 8 GB, iad1) |

## 2. Commands and results

| Command | Result | Duration |
| --- | --- | --- |
| `bun install --frozen-lockfile` | lockfile up to date, 0 changes | - (also runs on Vercel) |
| `bun run typecheck` (`tsc --noEmit`) | clean, 0 errors | 6.64 s |
| `bun run test` (`vitest run`) | **34 passed / 34** in 3 files (`timeline.test.ts` 19, `store.test.ts` 9, `theme.test.ts` 6) | 0.60 s |
| `bun run build` (`tsc --noEmit && vite build`) | success, 4 chunks + 8 font files | 6.18 s |
| `bun audit --production` / `bun audit` | No vulnerabilities found (68 production packages / 213 total) | < 0.3 s |
| `node scripts/run-blender.mjs --tasks export --out public/specimen` | GLB + 4 JSON + manifest | 2.7 s (scene build, no renders) |
| `node scripts/finalize-film.mjs public/specimen/film/endplate-loop.mp4` | see §5 | 2.8 s |
| `bun run test:e2e` (builds, then Playwright against local `vite preview`) | 9 passed, 9 skipped (18 tests), exit 0 | 49.0 s (tests), 63.8 s with prebuild |
| `E2E_LOW_QUALITY=1 E2E_SOFTWARE_GL=1 bun run test:e2e` (CI-equivalent software WebGL) | 9 passed, 9 skipped (18 tests), exit 0 | 242.5 s including prebuild; 3.8 min reported by Playwright |
| `E2E_BASE_URL=https://endplate-living-synapse.vercel.app bunx playwright test` | 9 passed, 9 skipped (18 tests), exit 0 | 53.2 s |
| `bunx vercel deploy --prod --yes` | Ready, aliased to production | 21.5 s including build |

### Production bundle (`bun run build`)

| Chunk | Raw | Gzip |
| --- | --- | --- |
| `assets/index-*.js` (app shell) | 68.91 kB | 23.39 kB |
| `assets/react-vendor-*.js` (react, react-dom, scheduler, zustand) | 224.66 kB | 70.20 kB |
| `assets/three-vendor-*.js` (three, three-stdlib, R3F, postprocessing, troika, maath) | 1,247.13 kB | 377.08 kB |
| `assets/index-*.css` | 32.92 kB | 7.28 kB |

Fonts are self-hosted `@fontsource` WOFF2/WOFF files (Instrument Serif 400 + italic, IBM Plex Mono
400/500, 13–22 kB each). `chunkSizeWarningLimit` is raised to 1400 kB because the Three.js vendor chunk is
intentionally isolated; the shell paints before it arrives.

## 3. Renders and film

All renders come from `blender/build.py` (seed 17). Cycles CPU with OpenImageDenoise; the film is EEVEE
Next at 12 TAA samples, 1920×1080, 24 fps.

| Output | Engine / samples | Resolution | Wall time | File bytes |
| --- | --- | --- | --- | --- |
| `hero.png` → `plates/hero.webp` (q90) | Cycles 96 spp | 1920×1080 | 87.6 s | 166,634 |
| `axon.png` → `plates/axon.webp` | Cycles 64 spp | 1600×1200 | 66.8 s (re-render after pulse fix) | 41,542 |
| `bouton.png` → `plates/bouton.webp` | Cycles 64 spp | 1600×1200 | 180.4 s | 81,360 |
| `cleft.png` → `plates/cleft.webp` | Cycles 64 spp | 1600×1200 | 133.0 s (re-render after pulse fix) | 134,260 |
| `folds.png` → `plates/folds.webp` | Cycles 64 spp | 1600×1200 | 127.7 s | 128,626 |
| `sarcomere.png` → `plates/sarcomere.webp` | Cycles 64 spp | 1600×1200 | 91.5 s | 179,304 |
| `film/poster.webp` (from `hero.png`, q88) | - | 1920×1080 | - | 143,202 |
| `film/endplate-loop.mp4` | EEVEE 12 spp, 288 PNG frames, two-pass H.264 encode | 1920×1080 | see §5 | 5,789,533 |

Look-dev changes made after inspecting renders:

- `MAT_Pulse` emission 14 → 5.5 and `MAT_PulseJade` 10 → 4.5, pulse icospheres subdivided to
  `subdiv=3` with radii 0.22 (axon) / 0.18 (T-tubule): the action-potential glow was blowing out to a
  white blob on the Axon and Cleft plates.
- Bloom `luminanceThreshold` 0.72 and `intensity` 0.42: the bright close-up presets showed orange
  bokeh "sparkles" across the cleft.
- Cleft camera `receptor` label moved inboard (`dx: -108, dy: -22`) because it was hidden behind the
  control dock.
- `.btn:hover` no longer translates; the transform made Playwright clicks non-actionable in headless mode.

### Asset integrity

| Asset | Check | Result |
| --- | --- | --- |
| `public/specimen/endplate.glb` | ≤ 3 MB, ≤ 120k triangles | 1,781,188 bytes (1.7 MB), 98,976 triangles, 44 meshes, 47 nodes, 15 materials - pass |
| `public/specimen/{cameras,anchors,receptors,dynamics,manifest}.json` | valid JSON | 1,657 / 6,066 / 73,031 / 19,232 / 962 bytes - all parse |
| `public/specimen/plates/*.webp` | decodes at full resolution | hero 1920×1080, five plates 1600×1200 (asserted in E2E) |
| `public/specimen/film/endplate-loop.mp4` | H.264, 1920×1080, 24 fps, 288 frames, 12.0 s, faststart, ≤ 6 MB | 5,789,533 bytes (5.52 MiB), pass - see §5 |
| `blender/out/endplate.blend` | committed, ≤ 50 MB | 2,307,925 bytes (2.3 MB) |
| `public/specimen/manifest.json` | records render facts | engines, samples, resolutions, fps, frames, 12 s |

Byte-identical copies of the six final plates are in [`docs/qa/plates/`](qa/plates/) so the QA folder is
self-contained. The 12 s loop and the contact sheet are described in §5.

## 4. Automated tests

### Unit (`src/test/`, Vitest, 34 tests)

- `timeline.test.ts` (19): stage boundaries at 1.0 / 3.0 / 4.5 / 6.0 / 7.0 s, loop continuity
  (`t = 12` ≡ `t = 0`), `pulseTimes` train spacing, single-twitch vs fused-tetanus classification,
  myasthenia scaling (0.55 peak tension, 0.35 receptor availability, unchanged presynaptic Ca²⁺ tail),
  receptor activation window, endplate potential, three trace arrays (length, range, tension peak ≥ 1).
- `store.test.ts` (9): play / pause / restart / fire, speed presets, stage jump, scrub clamping,
  stimulus rate and condition switching, cutaway / labels toggles, tour stepping, `tickTimeline`
  dt clamping (0.1 s) and wrap at 12 s, no advance while paused or not ready.
- `theme.test.ts` (6): `resolveTheme` accepts dark/light and falls back to dark, `nextTheme`,
  `themeLabel`, `readStoredTheme` (stored value, invalid value, empty and throwing storage), `applyTheme`
  (root `data-theme`, `color-scheme`, theme-color meta and localStorage), and safe application when
  storage throws.

### End-to-end (`tests/e2e/endplate.spec.ts`, Playwright, 9 scenarios)

Desktop 1440×900 (8 scenarios, desktop project only) and mobile 390×844 Pixel 7 (1 scenario, mobile
project only):

1. clean load - title, brand, dark default theme, theme toggle label, favicon/canonical/OG/twitter meta,
   `theme-boot.js` is the first script, release assets return 200, canvas ≥ 1000×600, no horizontal
   overflow, first scene label visible, dependency-free PNG decoder (`tests/e2e/png.ts`) proves the canvas
   screenshot has stdDev > 8, ≥ 8 luminance buckets and range > 60 (i.e. the GLB really painted), zero
   console errors, zero responses ≥ 400, zero failed requests, zero external hosts;
2. theme toggle switches tokens (`--paper` `#f3e9d7` → `#e3e8ee`), updates `aria-label`, writes
   localStorage, persists across reload and toggles back;
3. Fire / Pause / Play / Restart, scrubber drag, speed 0.25×, stage rail jump;
4. camera presets (Overview, Axon, Bouton, Cleft, Sarcomere), Cutaway ↔ Intact, Labels, stimulus rate
   1 → 40 Hz (single twitch → fused tetanus), condition Healthy ↔ Myasthenia gravis;
5. keyboard shortcuts (Space, P, R, 1–5, 0, C, L, ←/→, Esc) and the guided tour, including "Take control";
6. Atlas - scroll pane scrollbar is transparent at rest and tinted on hover, six plates decode
   (`naturalWidth > 0`) at 1920×1080 + 5×1600×1200, 14 facts, 9 references, disclaimer text, native
   `<video data-testid="atlas-film">` with poster and MP4 source, download link, direct asset checks:
   film Range request 200/206 `video/mp4`, poster 200 `image/webp`, six plates 200 and > 10 kB each,
   Escape closes;
7. `prefers-reduced-motion: reduce` - specimen stays interactive, Atlas opens;
8. WebGL disabled via `getContext` override - `.scene-fallback` explains the failure, hero plate loads;
9. mobile 390×844 - no horizontal overflow in dark and light themes, Fire target ≥ 44 px, controls sheet
   expands, traces and stage tabs work, Atlas opens.

Local run against `bun run preview` (production build):

```text
$ bun run test:e2e
$ bun run build
...
Running 18 tests using 2 workers
...
  9 skipped
  9 passed (49.0s)
```

Exit code 0. The 18 tests are the 9 scenarios run against both projects; each scenario is skipped in the
project it does not target (8 desktop scenarios, 1 mobile scenario). `pretest:e2e` builds first so the
suite can never run against a stale `dist/`. Raw log of the run, including every test name and duration:
[`docs/qa/local-e2e.txt`](qa/local-e2e.txt).

For software-WebGL CI, `?quality=low` (`src/quality.ts`) skips the post-processing chain and caps the DPR
at 1; the scene still renders the GLB and runs every interaction. The same suite with
`E2E_LOW_QUALITY=1 E2E_SOFTWARE_GL=1` passed 9/9 (9 skipped) in 3.8 minutes on Windows SwiftShader; raw log:
[`docs/qa/software-gl-e2e.txt`](qa/software-gl-e2e.txt). The GitHub Actions workflow sets
`E2E_LOW_QUALITY=1` on `ubuntu-latest` (software WebGL) and raises the per-test timeout to 180 s.

## 5. Film verification

Final MP4: `public/specimen/film/endplate-loop.mp4`

How the frames were produced:

- The loop is 288 frames of the `overview` camera at 1920×1080, 24 fps, EEVEE with 12 TAA samples.
- Blender 5.3.1's EEVEE output on this Windows ARM64 laptop intermittently corrupted frames (red speckle,
  lighting blackouts, large tiles, one washed-out frame). The first 144 frames (`--film-mode movie`) were
  clean and passed a per-frame luminance continuity check.
- Frames 144-287 were rendered through the still path (`--film-mode stills`, `write_still=True`) in fresh
  Blender processes over short frame ranges. Frames 185, 209, 223, 224 and 225 showed a one-frame brightness
  discontinuity in the first pass and were re-rendered alone. The final PNG sequence has no frame-to-frame
  discontinuity (at 160×90, max mean absolute difference from the previous frame: 0.467 for frames 0-143 and
  0.354 for frames 144-287).
- A CRF 10 H.264 master was encoded from the 288 PNGs (`22,286,899` bytes), then the shipping film was made
  with the repository's two-pass 3800 kbps encoder:

```text
$ node scripts/encode-film.mjs blender/out/film_seg/master288.mp4 public/specimen/film/endplate-loop.mp4
[encode-film] encoded 5,789,533 bytes (5.52 MiB)
[encode-film] wrote <repo>\public\specimen\film\endplate-loop.mp4
```

Verification with `node scripts/finalize-film.mjs public/specimen/film/endplate-loop.mp4` (exit 0, 2.8 s):

```json
{
  "codec": "h264",
  "width": 1920,
  "height": 1080,
  "fps": "24/1",
  "frames": 288,
  "duration": 12,
  "bytes": 5789533,
  "mb": 5.52,
  "faststart": true,
  "seamMeanAbsDiff": 1.04,
  "contactSheet": "<repo>\\docs\\qa\\loop-contact-sheet.jpg",
  "contactFrames": [0, 41, 82, 123, 164, 205, 246, 287],
  "contactSheetBytes": 236027
}
```

The CLI and JSON print the absolute path of the checkout; it is shortened to `<repo>` here so the tracked
document contains no local machine path.

`ffprobe` on the final file: H.264 High, yuv420p, 1920×1080, 24/1 fps, 288 decoded frames, 12.000000 s,
5,789,533 bytes, 3,859,688 bit/s. The average bitrate is under the 6 MB budget. The contact sheet
(`docs/qa/loop-contact-sheet.jpg`, 8 frames: 0, 41, 82, 123, 164, 205, 246, 287) was inspected visually and
shows the full signalling arc without corrupted frames. Frame 288 is the same pose as frame 0 by
construction; the last encoded frame is 287 and its mean absolute luma difference from frame 0 is 1.04 /
255.

## 6. Live deployment

- Production URL: <https://endplate-living-synapse.vercel.app>
- Vercel project: `endplate-living-synapse` (scope `devtechedge` / team `devtechedge1`), production
  deployment aliased to the URL above.
- Latest production deployment: `https://endplate-living-synapse-63kdx8a7y-devtechedge1.vercel.app`
  (`dpl_6PqHBgNfwAtuwziAKaKubhoW6pU6`, auto-deployed from `main` at c524373), alias
  `https://endplate-living-synapse.vercel.app`. The final commit after it changed only tests and docs.
- Vercel project settings checked through `vercel api`: framework `vite`, install `bun install
  --frozen-lockfile`, build `bun run build`, output `dist`, `rootDirectory` null,
  `gitProviderOptions.createDeployments = "enabled"`, `disableRepositoryDispatchEvents = false`,
  `ssoProtection = null`.
- Build on Vercel: `bun install --frozen-lockfile`, `bun run build` (tsc + vite build), output `dist`.

### HTTP checks (2026-12-24, `curl.exe -sSI`)

| Path | Status | Content-Type | Cache-Control | Content-Length |
| --- | --- | --- | --- | --- |
| `/` | 200 | `text/html; charset=utf-8` | `public, max-age=0, must-revalidate` | 2,319 |
| `/assets/index-BPi8vux_.js` | 200 | `application/javascript; charset=utf-8` | `public, max-age=31536000, immutable` | 68,912 |
| `/assets/index-BnPm_E1K.css` | 200 | `text/css; charset=utf-8` | `public, max-age=31536000, immutable` | 32,924 |
| `/specimen/endplate.glb` | 200 | `model/gltf-binary` | `public, max-age=600, stale-while-revalidate=86400` | 1,781,188 |
| `/specimen/film/endplate-loop.mp4` | 200 (Range: 206, 1,024 bytes) | `video/mp4` | `public, max-age=600, stale-while-revalidate=86400` | 5,789,533 |
| `/specimen/film/poster.webp` | 200 | `image/webp` | `public, max-age=600, stale-while-revalidate=86400` | 143,202 |
| `/specimen/plates/hero.webp` | 200 | `image/webp` | `public, max-age=600, stale-while-revalidate=86400` | 166,634 |
| `/specimen/manifest.json` | 200 | `application/json; charset=utf-8` | `public, max-age=600, stale-while-revalidate=86400` | 962 |
| `/favicon.svg` | 200 | `image/svg+xml` | `public, max-age=0, must-revalidate` | 792 |
| `/theme-boot.js` | 200 | `application/javascript; charset=utf-8` | `public, max-age=0, must-revalidate` | 541 |
| `/social-preview.png` | 200 | `image/png` | `public, max-age=0, must-revalidate` | 488,118 |
| `/robots.txt` | 200 | `text/plain; charset=utf-8` | `public, max-age=0, must-revalidate` | 87 |
| `/sitemap.xml` | 200 | `application/xml` | `public, max-age=0, must-revalidate` | 286 |
| `/deep/link/route` (SPA fallback) | 200 | `text/html; charset=utf-8` | `public, max-age=0, must-revalidate` | 2,319 |
| `/specimen/missing.webp` | 404 | `text/plain; charset=utf-8` | `public, max-age=600, stale-while-revalidate=86400` | 79 |

Every response carried the CSP, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
`Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy:
same-origin`, and `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`.

The live CSP is:

```text
default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; connect-src 'self' blob: data:; worker-src 'self' blob:; child-src 'self' blob:; frame-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests
```

`'wasm-unsafe-eval'` is required because the bundled `three-stdlib` Meshopt decoder instantiates a tiny
WebAssembly module at load time. The first live run failed 4 tests with
`pageerror: WebAssembly.instantiate(): ... violates ... Content Security Policy ... 'unsafe-eval' is not an allowed source`.
Adding `'wasm-unsafe-eval'` to `script-src` in `vercel.json` and redeploying fixed it; it does not enable
JavaScript `eval`.

### Live Playwright run

```text
$ $env:E2E_BASE_URL='https://endplate-living-synapse.vercel.app'; $env:QA_SHOT_PREFIX='live-'; bunx playwright test
Running 18 tests using 2 workers
...
  9 skipped
  9 passed (53.2s)
```

Exit code 0. Raw log: [`docs/qa/live-e2e.txt`](qa/live-e2e.txt). Live captures from this run include
[`docs/qa/live-desktop.png`](qa/live-desktop.png), [`docs/qa/live-mobile.png`](qa/live-mobile.png),
[`docs/qa/live-desktop-light.png`](qa/live-desktop-light.png),
[`docs/qa/live-mobile-light.png`](qa/live-mobile-light.png),
[`docs/qa/live-desktop-atlas-film.png`](qa/live-desktop-atlas-film.png),
[`docs/qa/live-desktop-labels.png`](qa/live-desktop-labels.png) and the other `live-*.png` files in `docs/qa/`.
The Atlas test also verified that the film responds with `video/mp4` on a Range request against the live
deployment.

Extra live playback check (not part of the Playwright suite): opened the live Atlas, called
`video.play()`, waited 3 s and read `readyState` 4, `duration` 12, `currentTime` 3.0248, `paused` false,
`videoWidth` 1920, `videoHeight` 1080, no media error, no console or page errors.

## 7. Verified versus unverified

| Claim | Status | Evidence |
| --- | --- | --- |
| Blender scene rebuilds procedurally from code | verified | `blender/build.py`, `blender/out/endplate.blend`, `PROVENANCE.md` |
| Hero + five plates rendered with Cycles at stated samples | verified | render log timings in §3, WebP dimensions asserted in E2E |
| 12 s film is 288 frames, 24 fps, 1920×1080, H.264, faststart | verified | `finalize-film.mjs` output in §5 |
| Loop is seamless | verified by luma seam metric | frame 287 vs frame 0 mean abs diff 1.04 / 255 in §5; contact sheet reviewed visually |
| GLB within 3 MB / 120k triangles | verified | 1.7 MB, 98,976 triangles |
| Web app paints the GLB (not a blank canvas) | verified | pixel-variance probe in E2E scenario 1 |
| Zero console errors, failed requests, external hosts | verified | clean-load and Atlas E2E scenarios assert empty arrays |
| Atlas plates and film load | verified | Atlas scenario direct requests + `naturalWidth` + film Range request |
| Film plays inside the `<video>` element | verified | extra live playback check in §6 (readyState 4, currentTime 3.0248 after 3 s, 1920×1080, no errors) plus poster/source/Range assertions in E2E |
| Light/dark theme and overlay scrollbars | verified | 6 theme unit tests, E2E scenarios 2 and 6, `docs/screenshots/04-light-theme.png` |
| Favicon, canonical, OG/Twitter metadata and preview files | verified | E2E scenario 1, live `/favicon.svg`, `/social-preview.png` 200; custom GitHub social preview upload is manual if no authenticated browser session |
| Unit tests cover the pure timeline, store and theme | verified | 34 passing in §2 |
| Live deployment serves app, GLB, plates, film with security headers | verified | §6 curl table + live E2E log `docs/qa/live-e2e.txt` |
| GitHub About description is 330-340 characters | verified | API reports 339 characters plus homepage and 10 topics |
| GitHub Actions CI green, including Playwright | verified | [run 51623565655](https://github.com/devtechedge/endplate-living-synapse/actions/runs/51623565655), 6m39s, all steps green |
| First meaningful frame ≤ 3 s on broadband | **unverified** | not measured on a throttled connection; only local headless load time observed |
| 60 fps interaction on mid-range hardware | **unverified** | headless Chromium is not a valid FPS benchmark; not claimed |
| Long tasks > 200 ms after load | **unverified** | no PerformanceObserver capture was recorded |
| Screen-reader traversal | **partially verified** | roles, `aria-pressed`, `aria-expanded`, focus rings and Escape handling are implemented and exercised by role-based locators; no NVDA/VoiceOver session was run |
| Cross-browser (Firefox, Safari) | **unverified** | only Chromium 1440×900 and Pixel 7 emulation were run |
| Real mobile device GPU | **unverified** | mobile is Playwright device emulation with desktop GPU |
| Accessibility audit (axe / Lighthouse) | **unverified** | manual checks only |

## 8. Known limitations

- **Scale and time are exaggerated for legibility.** Synaptic cleft 20 nm shown far wider, vesicles
  40–50 nm shown as millimetre-scale spheres, 154 vesicles and 300 receptor rosettes instead of
  thousands, 12 s loop compressing millisecond physiology. Documented in `docs/SCIENCE.md`.
- **Physiology is a deterministic teaching model**, not a solver: tension is a pulse kernel with
  `TENSION_K = 1.8`, myasthenia is two multipliers (0.35 receptor availability, 0.55 peak tension),
  presynaptic Ca²⁺ is deliberately unchanged in myasthenia.
- **Film rendering on this Windows ARM64 laptop was unreliable inside one long EEVEE process.** Both
  `animation=True` and long `write_still=True` runs intermittently produced corrupted frames (red speckle,
  lighting blackouts, large tiles, one washed-out frame), and two concurrent film jobs thrashed the 15.6 GB
  of RAM. The delivered loop was assembled from PNG frames rendered in short fresh-process ranges, suspect
  frames were re-rendered individually, every frame was checked for temporal continuity, and the final
  MP4 was encoded in two passes. A reproducibility run should render short ranges, inspect the frames,
  then encode; `bun run blender:build -- --tasks all` is the pipeline entry point but is not guaranteed
  to avoid this Blender bug.
- **No backend, no persistence.** State is in memory; a reload resets the specimen. No analytics, no
  cookies, no external requests.
- **Light theme themes the chrome, not the specimen.** Paper panels switch to cool titanium silver and ink;
  the WebGL stage stays dark so the oxblood specimen keeps its contrast. The default dark theme keeps the
  original warm ivory panels.
- **Atlas labels are hand-placed per camera** (`labels_by_camera` in `blender/export.py`), not computed
  for collision; they were tuned against the 1440×900 and 390×844 layouts.
- **`public/specimen/*` caches for 10 minutes** on Vercel (`max-age=600, stale-while-revalidate=86400`)
  because filenames are not content-hashed; hashed `/assets/*` are immutable.
- **Blender 4.5 vs 5.x:** video output uses `image_settings.media_type = "VIDEO"` when present and falls
  back to `file_format = "FFMPEG"`; only Blender 5.3.1 was exercised here.
- **CI does not run Blender** (no GPU, long render); it runs typecheck, unit tests, the production build
  and the Playwright E2E suite on `ubuntu-latest`. CI Playwright uses software WebGL; Blender renders are
  reproducible locally with the commands above.
- **GitHub social preview is a manual upload.** `docs/screenshots/social-preview.png` (1280×640,
  488,118 bytes) is committed and mirrored to `public/social-preview.png`; GitHub's social card upload has
  no API and is done from repository Settings when an authenticated browser session is available.

## 9. Reproduce from a clean checkout

```bash
git clone https://github.com/devtechedge/endplate-living-synapse.git
cd endplate-living-synapse
bun install --frozen-lockfile
bun run typecheck
bun run test
bun run build
bun run test:e2e              # builds, then starts vite preview on 127.0.0.1:4173
```

Regenerate every generated asset (requires Blender 5.x and FFmpeg on PATH):

```bash
# stills and data, no long film process
bun run blender:build -- --tasks preview,hero,plates,export --seed 17

# film frames in short fresh Blender processes (example: frames 0-15),
# writing into one shared PNG folder
node scripts/run-blender.mjs --tasks film --film-start 0 --film-end 15 --film-mode stills \
  --film-frames-dir blender/out/film_seg/frames_all --film-out blender/out/film_seg/chunk.mp4 \
  --film-res 1920x1080 --film-samples 12 --out public/specimen

# encode the 288-frame master from the PNG sequence, then the shipping film
ffmpeg -y -framerate 24 -start_number 0 -i blender/out/film_seg/frames_all/frame_%04d.png \
  -frames:v 288 -an -c:v libx264 -preset slow -crf 10 -pix_fmt yuv420p -movflags +faststart \
  blender/out/film_seg/master288.mp4
node scripts/encode-film.mjs blender/out/film_seg/master288.mp4 public/specimen/film/endplate-loop.mp4
node scripts/finalize-film.mjs public/specimen/film/endplate-loop.mp4
```

## 10. CI and release

The GitHub Actions workflow `CI` runs install, typecheck, unit tests, production build, Playwright
Chromium install and the full E2E suite on every push to `main` (Node 22, `ubuntu-latest`, software WebGL
with `E2E_LOW_QUALITY=1`).

- **Software-WebGL CI history:** [run 51617079957](https://github.com/devtechedge/endplate-living-synapse/actions/runs/51617079957)
  on `87b8ff0` failed because the unmodified suite timed out under SwiftShader;
  [run 51619825681](https://github.com/devtechedge/endplate-living-synapse/actions/runs/51619825681) on
  `c524373` failed only the stage-jump timing assertion (3.2 s measured against 3.0 s expected). Fixed by
  the `?quality=low` software-WebGL mode in `c524373` and pausing before the stage jump in `7c323cb`.
- **Green CI run for the release code:** [run 51621197080](https://github.com/devtechedge/endplate-living-synapse/actions/runs/51621197080)
  on `main` at `7c323cb` - conclusion `success`; Typecheck, Unit tests, Production build, Install
  Playwright Chromium and End-to-end tests all green in 5m34s.
- **Green CI run for the v1.0.1 release commit:** [run 51623565655](https://github.com/devtechedge/endplate-living-synapse/actions/runs/51623565655)
  on `main` at `7c615b0` - conclusion `success`, all steps green in 6m39s.
- **Earlier green CI runs:** [run 51601061965](https://github.com/devtechedge/endplate-living-synapse/actions/runs/51601061965)
  on `90fbf79` and [run 51601251515](https://github.com/devtechedge/endplate-living-synapse/actions/runs/51601251515)
  on `f7d9341`.
- **GitHub releases:** [v1.0.0](https://github.com/devtechedge/endplate-living-synapse/releases/tag/v1.0.0)
  at `f7d9341` (first complete shipped loop), and
  [v1.0.1](https://github.com/devtechedge/endplate-living-synapse/releases/tag/v1.0.1) for the Phase A/B
  presentation, theme, security, CI and documentation pass.
- **Repository metadata:** public `devtechedge/endplate-living-synapse`; About description 339
  characters; homepage <https://endplate-living-synapse.vercel.app>; topics: `biology`, `blender`,
  `neuromuscular-junction`, `neuroscience`, `procedural-3d`, `react-three-fiber`, `threejs`,
  `typescript`, `vite`, `webgl`.
- **Dependabot:** weekly `bun` and `github-actions` patch/minor groups, major updates ignored, no
  auto-merge. `three` and `@types/three` minor/patch updates are also ignored because Three.js uses 0.x
  minor releases for API changes; the first generated PR (#1, three 0.188.0) was closed.
