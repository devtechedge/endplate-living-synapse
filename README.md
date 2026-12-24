# ENDPLATE - The Living Synapse

**A procedural Blender macro scene and interactive 3D web specimen of a human neuromuscular junction: one motor neuron, one muscle fibre, one signal.**

[![CI](https://github.com/devtechedge/endplate-living-synapse/actions/workflows/ci.yml/badge.svg)](https://github.com/devtechedge/endplate-living-synapse/actions/workflows/ci.yml)
[![Live](https://img.shields.io/badge/live-endplate--living--synapse.vercel.app-5A1420)](https://endplate-living-synapse.vercel.app)
[![License: MIT](https://img.shields.io/badge/license-MIT-E8A33A.svg)](LICENSE)

**Live specimen:** https://endplate-living-synapse.vercel.app

![ENDPLATE hero plate - a myelinated motor axon branches into synaptic boutons above the folded motor endplate of a striated muscle fibre](public/specimen/plates/hero.webp)

> **Educational model.** ENDPLATE is a simplified mechanistic teaching model, not medical advice, a diagnostic
> device or a validated clinical simulation. Geometry, time and colour are deliberately exaggerated for
> legibility. See [`docs/SCIENCE.md`](docs/SCIENCE.md).

---

## What this is

Every mesh, material, light, animation keyframe, render, film frame and anchor in this repository was
generated procedurally with Python inside Blender (seed 17) - no downloaded models, textures, HDRIs, audio
or AI generators. The browser loads that generated GLB and animates a simplified, deterministic model of
neuromuscular transmission on top of it.

The 12-second loop follows a single signal through six stages:

| # | Stage | Window | What happens |
| --- | --- | --- | --- |
| 1 | **Rest** | 0.0–1.0 s | Vesicles wait in the amber pool above the folds; receptors idle on the crests. |
| 2 | **Depolarisation** | 1.0–3.0 s | An action potential sweeps down the myelinated axon to the terminal. |
| 3 | **Ca²⁺ Influx** | 3.0–4.5 s | Calcium enters the bouton and primes docked vesicles for release. |
| 4 | **Vesicle Fusion** | 4.5–6.0 s | Vesicles fuse and acetylcholine spills into the ~20 nm cleft (widened here for legibility). |
| 5 | **ACh Binding** | 6.0–7.0 s | ACh opens nicotinic receptors; the endplate depolarises and T-tubules fire. |
| 6 | **Contraction & Clearance** | 7.0–12.0 s | Sarcomeres shorten; AChE clears ACh and the fibre relaxes. |

The full science notes - 14 numbered facts mapped to scene objects, nine references and every deliberate
simplification - are in [`docs/SCIENCE.md`](docs/SCIENCE.md).

## Controls

| Control | What it does |
| --- | --- |
| **Fire action potential** (`Space`) | Restarts the loop from rest and plays immediately. |
| **Play / Pause** (`P`) · **Restart** (`R`) | Transport for the 12 s loop. |
| **Speed** 1× · 0.5× · 0.25× · 0.1× | Slow-motion playback of the same deterministic timeline. |
| **Stimulus rate** 1–40 Hz | Drives a pulse train in the contraction window: discrete **single twitches** at low rates, **wave summation** from 5 Hz, **fused tetanus** from 16 Hz. |
| **Condition** Healthy · Myasthenia gravis | Simplified postsynaptic model: 35 % receptor availability, 55 % peak tension, lower endplate potential, dimmer receptors. |
| **Cutaway / Intact** (`C`) | Swaps the quarter-cut bouton for its translucent full membrane. |
| **Labels** (`L`) | Up to five anatomical labels per camera, projected from Blender anchors. |
| **Camera presets** (`1`–`5`, `0` resets) | Overview, Axon, Bouton, Cleft, Sarcomere. Drag to orbit freely. |
| **Stage rail** (`←` / `→`) | Jump to any of the six stages with a caption. |
| **Guided tour** | Six-step, ~90 s tour that advances camera, stage, caption and traces; any input pauses it. |
| **Atlas** (`Esc` closes) | Six Cycles plates, the 12 s motion study film, 14 science notes, nine references, shortcuts and disclaimer. |

On mobile (≤ 820 px) the specimen becomes a bottom sheet: a compact Fire / Play / Controls header, stage
tabs, collapsible traces and 44 px touch targets.

## The specimen

- **Live WebGL 2 scene** (React Three Fiber + Three.js) - the GLB is rendered live, never a video standing in
  for the 3D view. Custom materials add wet Fresnel rims, procedural grain, striated muscle, emissive
  vesicles, receptor glow, axon and T-tubule pulses. Post: selective bloom, vignette, desktop-only depth of
  field, ACES tone mapping.
- **One pure model drives everything.** `src/state/timeline.ts` computes tension, calcium, endplate
  potential, receptor activation, contraction and the three SVG traces from `(t, stimulusHz, condition)`.
  The 3D scene, the traces, the scrubber and the pills all read the same deterministic functions.
- **Synced signal strip** - membrane potential, cytosolic Ca²⁺ and tension traces with a draggable playhead.
- **Motion study** - the 12 s film (`public/specimen/film/endplate-loop.mp4`, 1920×1080, 24 fps, 288 frames)
  is surfaced inside the Atlas with a native player and download link.
- **Graceful degradation** - without WebGL 2 the app shows a plate and an explanation; failed JSON shows a
  reload card; `prefers-reduced-motion` disables camera fly-throughs, depth of field and bloom.
- **No external requests at runtime** - fonts are self-hosted (`@fontsource`), the CSP allows only `self`
  plus `data:`/`blob:`, with `'wasm-unsafe-eval'` in `script-src` for the bundled decoder's WebAssembly.

## The Blender pipeline

```
blender/config.py      palette, 6 cameras, stage markers, layout constants, seed 17
blender/materials.py   procedural Principled BSDF node graphs
blender/geometry.py    axon, 9 myelin internodes, 4 boutons, 154 vesicles, 300 receptor rosettes,
                       18 ACh clusters, 7 junctional folds, striated muscle, Z-discs, T-tubules, SR, mitochondria
blender/cameras.py     world shader, 6 cameras with depth of field, key/rim/fill/bounce lights, practicals
blender/animation.py   288 keyframes @ 24 fps: docking, fusion, release, clearance, compression, pulses
blender/export.py      endplate.glb + cameras.json, anchors.json, receptors.json, dynamics.json
blender/build.py       single headless entry point (preview, hero, plates, film, export)
```

Rebuild everything from an empty scene (built and tested with **Blender 5.3**, seed 17; the scripts keep
fallback paths for Blender 4.5 LTS but that version was not exercised):

```bash
bun install
bun run blender:build -- --tasks all --seed 17
```

Blender writes a high-quality H.264 master that is larger than the 6 MB browser budget. After a film
render, rewrite the MP4 in place at 3.8 Mbps and verify it:

```bash
node scripts/encode-film.mjs public/specimen/film/endplate-loop.mp4
node scripts/finalize-film.mjs public/specimen/film/endplate-loop.mp4
```

`bun run blender:build` defaults to `--film-mode stills`. Blender 5.3's EEVEE `animation=True` path
intermittently produced corrupted frames on this Windows ARM64 laptop (red speckle, blacked-out lighting,
large tiles), while the same frames rendered with `write_still=True` were clean. The stills mode renders
each frame to PNG and encodes the sequence; `--film-mode movie` remains available but was not reliable here.

Useful partial runs:

```bash
node scripts/run-blender.mjs --tasks hero,plates --hero-samples 96 --plate-samples 64
node scripts/run-blender.mjs --tasks plates --only axon,cleft --plate-samples 64
node scripts/run-blender.mjs --tasks film --film-res 1920x1080 --film-samples 12 --out public/specimen
node scripts/run-blender.mjs --tasks export
```

Blender is resolved from `BLENDER_PATH`, the default Windows install locations, or `blender` on `PATH`.
FFmpeg is required for WebP/MP4 encoding. The generated `blender/out/endplate.blend` (2.3 MB) is committed;
PNG masters and `.blend1` backups are reproducible and ignored.

## Assets and budgets

| Asset | Dimensions / format | Size | Budget |
| --- | --- | --- | --- |
| `public/specimen/endplate.glb` | 44 meshes, 47 nodes, 15 materials, 98,976 triangles | 1.7 MB | ≤ 3 MB, ≤ 120k tris |
| `public/specimen/plates/hero.webp` | 1920×1080, Cycles 96 spp, denoised | 163 KB | - |
| `public/specimen/plates/{axon,bouton,cleft,folds,sarcomere}.webp` | 1600×1200, Cycles 64 spp, denoised | 41–176 KB each | - |
| `public/specimen/film/endplate-loop.mp4` | 1920×1080, 24 fps, 288 frames, 12.0 s, H.264 High + faststart, EEVEE frames | 5.52 MiB (5,789,533 bytes) | ≤ 6 MB |
| `public/specimen/film/poster.webp` | 1920×1080 | 140 KB | - |
| `blender/out/endplate.blend` | Blender 5.3 scene, seed 17 | 2.3 MB | ≤ 50 MB |

`public/specimen/manifest.json` records the GLB statistics and render facts (engine, samples, resolution,
fps, frames).

## Web stack and architecture

**Vite 7 · React 19 · TypeScript strict · React Three Fiber 9 · Three.js 0.187 · Drei 10 · postprocessing 6 ·
Zustand 5 · custom GLSL · Vitest 4 · Playwright 1.66 · Bun**

```
blender/ ──► public/specimen/ (GLB + JSON + plates + film) ──► src/data/static.ts ──► App.tsx
                                                                                        │
                          state/timeline.ts (pure physiology) ──► state/store.ts (Zustand)
                                                                                        │
   scene/Scene.tsx ──► GLB + shader materials + Receptors + DynamicPhenomena + CameraRig + Labels + Effects
   ui/            ──► TopBar · CameraChips · StageRail · SignalStrip · ControlDock · AtlasDrawer · overlays
                                                                                        │
                                                                                   dist/ ──► Vercel
```

Build output is split into `three-vendor` (1,247 KB / 377 KB gzip), `react-vendor` (225 KB / 70 KB gzip) and
the app shell (67 KB / 23 KB gzip), so the interface can paint while the 3D runtime downloads. The app
fetches `/specimen/*` at runtime; hashed `/assets/*` are immutable, `/specimen/*` revalidates.

Deeper detail: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

### Run locally

```bash
bun install
bun run dev          # http://127.0.0.1:5173
bun run build        # typecheck + production build
bun run preview      # serve dist on http://127.0.0.1:4173
bun run test         # Vitest unit tests
bun run test:e2e     # Playwright desktop 1440×900 + mobile 390×844
```

## QA evidence

- **Unit tests - 28 passing** (`src/test/`): stage boundaries, 12 s loop seam (t = 12 ≡ t = 0), stimulus pulse
  train, twitch vs tetanus, myasthenia scaling, receptor activation window, trace generation, store actions,
  guided tour stepping and clock behaviour.
- **End-to-end - 8 scenarios** (`tests/e2e/endplate.spec.ts`) run on desktop 1440×900 and mobile 390×844:
  1. clean load: zero console errors, zero responses ≥ 400, zero failed requests, zero external hosts, no
     horizontal overflow, and a PNG pixel-variance probe proving the canvas painted the GLB;
  2. Fire / pause / play / speed / stage jump / restart;
  3. camera presets, cutaway ↔ intact, labels, stimulus rate (1 → 40 Hz), condition (healthy ↔ myasthenia);
  4. keyboard shortcuts and guided tour;
  5. Atlas: six plates decoded at 1920×1080 + 5×1600×1200, 14 facts, 9 references, native film element with
     poster and MP4 source, direct 206/200 asset checks;
  6. `prefers-reduced-motion` keeps the specimen interactive;
  7. forced WebGL failure shows the plate fallback;
  8. mobile: 390 px fit, 44 px Fire target, controls sheet, traces, stage tabs, Atlas.
- **Live URL verification** - the same suite run against the production deployment with the log saved to
  [`docs/qa/live-e2e.txt`](docs/qa/live-e2e.txt). Results and measured numbers: [`docs/QA.md`](docs/QA.md).
- **CI** - GitHub Actions runs typecheck, unit tests and production build on every push
  ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)).

### Screenshots (`docs/qa/`)

| | |
| --- | --- |
| ![Desktop overview](docs/qa/desktop-overview.png) Desktop overview | ![Atlas](docs/qa/desktop-atlas.png) Atlas drawer |
| ![Intact membrane](docs/qa/desktop-intact.png) Intact membrane | ![Myasthenia](docs/qa/desktop-myasthenia.png) Myasthenia gravis |
| ![Fused tetanus](docs/qa/desktop-tetanus.png) 40 Hz fused tetanus | ![Cleft camera](docs/qa/desktop-cleft.png) Cleft camera |
| ![Sarcomere camera](docs/qa/desktop-sarcomere.png) Sarcomere camera | ![WebGL fallback](docs/qa/desktop-webgl-fallback.png) WebGL fallback |
| ![Mobile collapsed](docs/qa/mobile-collapsed.png) Mobile | ![Mobile controls](docs/qa/mobile-expanded.png) Mobile controls |
| ![Desktop labels](docs/qa/desktop-labels.png) Anatomical labels | ![Atlas film](docs/qa/desktop-atlas-film.png) Motion study film |
| ![Mobile Atlas](docs/qa/mobile-atlas.png) Mobile Atlas | ![Live mobile](docs/qa/live-mobile.png) Live mobile |
| ![Loop contact sheet](docs/qa/loop-contact-sheet.jpg) Loop contact sheet | ![Live desktop](docs/qa/live-desktop.png) Live desktop |

## Provenance

All geometry, materials, renders, film frames and runtime data are generated by the code in this repository.
See [`PROVENANCE.md`](PROVENANCE.md) for the exact tools, versions, seed, fonts (Instrument Serif and IBM Plex
Mono via `@fontsource`, SIL OFL 1.1) and what is deliberately not used. No AI model names appear in the
product UI or metadata.

## Licence

[MIT](LICENSE) © 2026 Devayan Mandal.
