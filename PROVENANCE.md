# Provenance

ENDPLATE - The Living Synapse is an original, procedurally generated project. Nothing in the 3D scene,
the renders, the film or the web specimen was downloaded, traced, scanned or bought.

## What is generated, and how

| Layer | Source of truth | Notes |
| --- | --- | --- |
| Geometry | `blender/geometry.py` | Meshes are built vertex-by-vertex from parametric curves, icospheres and tori with `bpy` / `bmesh`. No imported models, sculpts or scans. |
| Materials | `blender/materials.py` | Principled BSDF node graphs built in code: noise/voronoi membrane grain, wave-based sarcomere striations, subsurface scattering, glass and emission for vesicles and pulses. |
| Lighting & cameras | `blender/cameras.py` | Area key/rim/fill lights, amber practicals and a cool cleft kicker; six cameras defined in `blender/config.py`. |
| Animation | `blender/animation.py` | 288 keyframed frames at 24 fps (12 s loop): vesicle docking/fusion/recycling, ACh release and clearance, receptor glow, T-tubule/SR pulse, Z-disc and endplate compression, subtle hero-camera drift that returns to frame 0. |
| Renders | `blender/build.py` | Cycles stills (hero 96 spp, five plates 64 spp, denoised, AgX) and an EEVEE 1920×1080 H.264 film loop. |
| Runtime data | `blender/export.py` | `endplate.glb` plus `cameras.json`, `anchors.json`, `receptors.json`, `dynamics.json`, `manifest.json` exported from the same scene. |
| Web specimen | `src/` | React 19 + TypeScript + React Three Fiber + Three.js + Zustand + custom GLSL; the physiology model in `src/state/timeline.ts` is pure TypeScript. |

Deterministic seed: **17** (`blender/config.py`). Rebuilding with the same Blender version and seed
reproduces the same scene; Cycles denoising and GPU/CPU scheduling can cause sub-pixel differences between
runs and machines.

## Tools and versions used for the committed artefacts

- **Blender 5.3** (Python 3.13, `bpy`), headless on Windows 11, 8 logical CPU cores, Cycles CPU with
  OpenImageDenoise, EEVEE for the film.
- **FFmpeg 8.1** (webp conversion, faststart remux, contact-sheet tiling, verification).
- **Bun 1.4** (dependency install and scripts), **Node 22.23** (Playwright runner).
- **Vite 7.3**, **React 19.3**, **TypeScript 5.9**, **Three.js 0.187**, **@react-three/fiber 9.8**,
  **@react-three/drei 10.7**, **@react-three/postprocessing 3.2**, **Zustand 5.1**, **Vitest 4.1**,
  **Playwright 1.66** (Chromium).
- Fonts: **Instrument Serif** and **IBM Plex Mono**, self-hosted through the `@fontsource` npm packages
  (SIL Open Font License 1.1). No font CDN is contacted at runtime.

## What is not used

- No downloaded 3D models, textures, HDRIs, brushes, sound effects or stock footage.
- No external APIs, analytics, telemetry, cookies or third-party scripts at runtime.
- No AI image, video or 3D generators: every pixel comes from Blender or from code in this repository.

## Scientific provenance

The scene is a simplified mechanistic teaching model, not a clinical or diagnostic tool. Scale, timing and
colour are deliberately exaggerated for legibility. The facts, numbers and simplifications are documented
in [`docs/SCIENCE.md`](docs/SCIENCE.md) with references. It is not medical advice.

## Licence

Code, shaders, renders and documentation: **MIT** (see [`LICENSE`](LICENSE)).
