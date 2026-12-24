# Architecture

ENDPLATE has two halves that meet at a folder of generated artefacts: a **procedural Blender pipeline**
that produces every mesh, material, still, film frame and anchor, and a **static React/WebGL specimen**
that loads those artefacts and animates the physiology in the browser. There is no backend, no database
and no runtime API.

```
blender/ (Python + bpy, seed 17)
  config.py ──► geometry.py ──► materials.py
     │              │
     │              ├──► cameras.py ──► animation.py ──► build.py
     │              │                                      │
     │              └──► export.py ◄──────────────────────┘
     ▼                                      │
  layout constants              ┌───────────┴────────────────────────────┐
                                ▼                                        ▼
                   public/specimen/ (runtime data)            blender/out/ (masters)
                   ├─ endplate.glb      (~99k tris, 1.7 MB)   ├─ endplate.blend
                   ├─ cameras.json      (6 presets)           └─ renders/*.png (ignored)
                   ├─ anchors.json      (labels per camera)
                   ├─ receptors.json    (300 rosette positions)
                   ├─ dynamics.json     (vesicle, ACh, path keyframes)
                   ├─ manifest.json     (stats + render facts)
                   ├─ plates/*.webp     (hero + 5 macro plates)
                   └─ film/poster.webp, film/endplate-loop.mp4 (12 s, 288 frames)
                                │
                                ▼
src/ (Vite 7 + React 19 + TypeScript strict)
  data/static.ts ──► fetch JSON + GLB ──► App.tsx
  state/timeline.ts (pure physiology model) ──► state/store.ts (Zustand)
  scene/Scene.tsx ──► useGLTF + material overrides + shaders + post
  ui/ (TopBar, CameraChips, StageRail, SignalStrip, ControlDock, AtlasDrawer, …)
                                │
                                ▼
                    dist/ (static) ──► Vercel / any static host
```

## 1. Blender pipeline (`blender/`)

| Module | Responsibility |
| --- | --- |
| `config.py` | Palette, six cameras (location, target, lens, f-stop, resolution), stage markers, layout constants for boutons, folds, axon and muscle, seed 17. |
| `materials.py` | Builds ~25 Principled BSDF materials purely in nodes: noise/voronoi membrane grain, wave-based sarcomere striations, subsurface scattering, glass vesicles, emission for pulses, receptors, ACh and bokeh. Version-tolerant socket lookup (`Coat Weight` / `Clearcoat`, `Subsurface Weight` / `Subsurface`). |
| `geometry.py` | Procedural builders: `MeshBuilder` (icospheres, tori, tubes, ico batches), Catmull–Rom tubes, lobed boutons with a cutaway, 300 receptor rosettes, 142 static vesicles + 12 hero vesicles, 18 ACh clusters, pleated endplate folds, striated muscle fibre, Z-discs, T-tubules, sarcoplasmic reticulum, mitochondria, collagen and bokeh. |
| `cameras.py` | World shader, six cameras with depth of field, key/rim/fill/bounce area lights, amber bouton practicals and a cool cleft kicker. |
| `animation.py` | 288 keyframed frames at 24 fps: hero vesicle docking/priming/fusion/recycling, ACh release/diffusion/clearance, receptor emission keys, Z-disc and endplate compression, axon and T-tubule pulses, practical-light energies, hero-camera drift returning to frame 0. |
| `export.py` | `endplate.glb` (materials kept, selection-based, normals + UVs), `cameras.json` (Blender Z-up → glTF/Three Y-up), `anchors.json` (label anchors + per-camera offsets), `receptors.json` (300 rosettes + 12 hot indices), `dynamics.json` (hero vesicle rest/dock keys, ACh starts/targets, axon and T-tubule paths, muscle pivot). |
| `build.py` | Single entry point. `--tasks preview,hero,plates,film,export,all`; `--only axon,cleft` filters plates; `--seed`, `--hero-samples`, `--plate-samples`, `--film-res`, `--film-samples`, `--out`. Saves `blender/out/endplate.blend`, converts PNGs to WebP with FFmpeg, writes `manifest.json`. |

**Version compatibility.** Tested on **Blender 5.3** (Python 3.13). Blender 5.x moved video output behind
`image_settings.media_type = "VIDEO"`; `build.py` detects the property and falls back to
`file_format = "FFMPEG"` on Blender 4.5 LTS. Material sockets are resolved by trying both the 4.x and 5.x
names. The pipeline is headless and deterministic for a given seed.

**Rebuild.**

```bash
# everything: preview, hero, 5 plates, 12 s film, GLB + JSON
bun run blender:build -- --tasks all --seed 17

# stills only (fast iteration)
node scripts/run-blender.mjs --tasks hero,plates --hero-samples 96 --plate-samples 64
node scripts/run-blender.mjs --tasks plates --only axon,cleft --plate-samples 64

# film only (EEVEE, 1920×1080, 24 fps, frames 0–287)
node scripts/run-blender.mjs --tasks film --film-res 1920x1080 --film-samples 12 --out public/specimen

# data only
node scripts/run-blender.mjs --tasks export
```

`scripts/run-blender.mjs` resolves Blender from `BLENDER_PATH`, the default Windows install paths, or
`blender` on `PATH`, and exits non-zero on any Python exception (`--python-exit-code 1`).

The shipping film is a two-pass H.264 encode of the rendered master (`scripts/encode-film.mjs`, about
3.8 Mbps, faststart) because the raw master is larger than the 6 MB browser budget. `scripts/finalize-film.mjs`
then checks codec, dimensions, frame rate, frame count, faststart and the loop seam, and writes the QA contact
sheet.

`blender/build.py` defaults to `--film-mode stills`: Blender 5.3's EEVEE `animation=True` path intermittently
corrupted frames on this Windows ARM64 laptop (red speckle, blacked-out lighting, large tiles), while the same
frames rendered through `write_still=True` were clean. Stills mode writes one PNG per frame as it goes, then
encodes the sequence with FFmpeg. `--film-mode movie` is available but was not reliable here.

## 2. Runtime data (`public/specimen/`)

Served as static files. The URL base is derived from `import.meta.env.BASE_URL`, so the app also works
under a sub-path. `src/data/static.ts` fetches the five JSON files in parallel and `App.tsx` starts loading
`endplate.glb` as soon as the data resolves. The film and plates are loaded lazily by the Atlas drawer; the
film is only shown when a `HEAD` request confirms it exists.

## 3. Web specimen (`src/`)

- **`state/timeline.ts` - pure model.** No React, no DOM, no timers. Exports the six stages, `clampTime`
  (wrap at 12 s), `stageIndexForTime`, `adjacentStageTime`, `pulseTimes`, `tensionAt` (twitch kernel +
  Hill saturation), `receptorActivationAt`, `endplatePotentialAt`, `computePhysiology`, `twitchLabel` and
  `buildTraces`. Every animated quantity in the scene and every trace pixel is a deterministic function of
  `(t, stimulusHz, condition)`.
- **`state/store.ts` - Zustand store.** UI state (`mode`, `t`, `stage`, `speed`, `stimulusHz`, `condition`,
  `cutaway`, `labels`, `camera`, `cameraNonce`, `atlasOpen`, `tour`, `tourStep`, `mobilePanel`, `tracesOpen`,
  `reducedMotion`, `ready`) plus actions. `tickTimeline(dt)` advances the clock only when `ready` and
  `playing`, clamps frame hitches to 0.1 s, multiplies by `speed` and wraps at 12 s.
- **`scene/Scene.tsx`.** Loads the GLB with `useGLTF`, clones it, swaps every glTF material for a custom
  shader material from `scene/materials.ts`, hides `MAT_Bouton_Shell` by default (shown when the user picks
  **Intact**), then mounts atmosphere, lights, receptors, dynamic phenomena, camera rig, label projection and
  post-processing. `ReadySignal` flips `ready` on the first rendered frame.
- **`scene/materials.ts`.** Builds the WebGL material set: wet Fresnel rim, procedural grain, striated
  muscle, translucent intact shell, emissive vesicles, jade AChE, SR and T-tubules. `onBeforeCompile`
  injects view-dependent rim light, noise and pulse terms; the same materials receive per-frame uniform
  updates for pulse and receptor glow.
- **`scene/DynamicPhenomena.tsx`.** Animates hero vesicles along exported dock paths, releases ACh clusters
  keyed to the fusion window, drives axon and T-tubule pulses, compresses Z-discs and the endplate group,
  and updates emissive/light uniforms from `computePhysiology`.
- **`scene/Receptors.tsx`.** InstancedMesh of 300 pentameric rosettes from `receptors.json`; 12 "hot"
  receptors glow with ACh proximity and dim to 35 % in myasthenia.
- **`scene/CameraRig.tsx`.** Perspective camera driven by `cameras.json`; preset transitions ease between
  targets, with aspect-aware framing for portrait/mobile, free orbit after pointer input (OrbitControls),
  and instant snaps when `prefers-reduced-motion` is set.
- **`scene/LabelProjector.tsx`.** Projects Blender anchor points to screen space each frame and renders
  HTML labels with leader lines. `getActiveLabels` picks ≤ 5 labels per camera, with a reduced set and
  smaller offsets on mobile. `LabelsLayer` is the DOM overlay.
- **`scene/Atmosphere.tsx` / `Lighting.tsx` / `Effects.tsx`.** Background gradient, instanced dust/bokeh
  points, the four-light rig matching the Cycles hero, and a post chain (selective bloom, vignette,
  desktop-only depth of field, ACES tone mapping, DPR cap 1.75 desktop / 1.5 mobile, disabled when reduced
  motion is requested).
- **`ui/`.** `TopBar`, `CameraChips`, `StageRail` + `MobileStageTabs`, `SignalStrip` (three SVG traces,
  scrubber, stage caption, status pills), `ControlDock` (Fire, play/pause, restart, speed, stimulus rate,
  condition, cutaway, labels, reset, tour), `AtlasDrawer` (six plates, motion study video, 14 facts, 9
  references, shortcuts, disclaimer), `ThemeToggle`, `LoadingOverlay`, `ErrorBoundary`, `SceneFallback`,
  `TourBadge`.
- **`theme.ts` and `public/theme-boot.js`.** The theme is persisted as `endplate-theme` in localStorage.
  `/theme-boot.js` is a classic same-origin script loaded in `<head>` before the stylesheet and bundle; it
  sets `data-theme` on `<html>` and updates `theme-color` before first paint, so there is no FOUC and the
  default stays dark even when storage is blocked. `src/theme.ts` holds the pure helpers (`resolveTheme`,
  `nextTheme`, `readStoredTheme`, `applyTheme`, `themeLabel`, `THEME_COLORS`) with unit tests. The default
  dark theme uses warm ivory paper over the oxblood stage; `html[data-theme="light"]` switches the chrome to
  cool titanium silver plus ink while keeping the specimen stage dark.
- **Overlay scrollbars.** Global CSS gives every inner scrolling pane (for example `.atlas__body`) a
  transparent `scrollbar-color` at rest and a thin steel thumb on `:hover` or `:focus-within` of that pane.
  `html` and `body` are excluded so the document bar is never always-on.
- **`quality.ts` and `?quality=low`.** Low-quality mode skips the post-processing chain in `Effects.tsx`
  and caps the Canvas DPR at 1. It exists for software-WebGL CI runners (and low-power devices), where
  the bloom/DoF chain is far too slow; the GLB still renders and every interaction still works. CI sets
  `E2E_LOW_QUALITY=1`, which makes the Playwright helper open `/?quality=low`.
- **`App.tsx`.** Owns data loading, the single `requestAnimationFrame` clock, reduced-motion media query,
  guided-tour timer and the global keyboard map (Space, P, R, ←/→, 1–5, 0, C, L, Esc). Falls back to
  `SceneFallback` if WebGL 2 cannot start and to a boot-error card if the JSON fails to load.

## 4. Build, budgets and deployment

- **Vite 7** with `manualChunks`: `three-vendor` (Three.js, R3F, Drei, postprocessing), `react-vendor`
  (React, scheduler, Zustand) and the small app chunk, so the shell paints while the 3D runtime downloads.
- **Runtime budgets:** GLB ≤ 3 MB and ≤ 120k triangles (actual ~1.7 MB / ~99k); film ≤ 6 MB, H.264 +
  faststart; plates are WebP (hero 1920×1080, plates 1600×1200).
- **Static deploy.** `vercel.json` sets the Vite framework preset, Bun frozen-lockfile install, `dist`
  output and an explicit `routes` table: cache and security headers are attached with `continue: true`,
  `handle: "filesystem"` serves real files, missing `/assets/*` and `/specimen/*` paths return a real 404,
  and everything else falls back to `/index.html` for deep links. Hashed `/assets/*` are immutable,
  `/specimen/*` revalidates after 10 minutes. Security headers: CSP restricted to self plus `data:`/`blob:`,
  with `'wasm-unsafe-eval'` in `script-src` because the bundled three-stdlib decoder instantiates a small
  WebAssembly module (without it, production logged a CSP `pageerror` even though the scene still painted),
  plus nosniff, frame denial, referrer policy, permissions policy, COOP, HSTS. No external host is allowed
  by the CSP, and the app makes none. (An earlier rewrite using a negative lookahead never matched on Vercel
  and was replaced.) `.vercelignore` keeps the upload to the web app instead of 39.8 MB.
- **No secrets, no backend.** Environment variables are not used at runtime.
- **Vercel project** `endplate-living-synapse` (scope `devtechedge1`) has `gitProviderOptions.createDeployments:
  "enabled"`, `disableRepositoryDispatchEvents: false`, `ssoProtection: null`, and the production alias
  `https://endplate-living-synapse.vercel.app`. `index.html` declares the canonical URL, favicon, Open
  Graph and Twitter metadata pointing to the live `/social-preview.png`.

## 5. Testing

- **Vitest** (`src/test/`): 34 tests covering stage boundaries, loop seam, stimulus train, twitch vs
  tetanus, myasthenia scaling, receptor activation window, trace generation, store actions, tour stepping,
  clock behaviour and theme resolution, persistence and application.
- **Playwright** (`tests/e2e/endplate.spec.ts`): 9 scenarios (8 desktop-only + 1 mobile-only) on desktop
  1440×900 and mobile 390×844 - clean
  load with zero console errors, zero failed responses and zero external requests; a dependency-free PNG
  decoder (`tests/e2e/png.ts`) proves the canvas contains real tonal variation; theme toggle persistence
  and token change; release metadata and asset 200 checks; firing, pausing, scrubbing, speed, stage jumps;
  camera presets, cutaway/intact, labels, stimulus rate, condition; keyboard shortcuts and tour; Atlas
  overlay scrollbar hover state, plates decoding at full resolution plus film/poster/MP4 responses;
  reduced-motion mode; a forced-WebGL-failure fallback; and the mobile bottom sheet, traces, tabs, Atlas
  and light-theme fit.
- **CI** (`.github/workflows/ci.yml`, Node 22) runs install, typecheck, unit tests, build, Playwright
  Chromium install and the E2E suite with `E2E_LOW_QUALITY=1` on software WebGL, uploading reports on
  failure. `.github/dependabot.yml` groups weekly patch/minor updates for Bun and GitHub Actions.
