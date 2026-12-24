# ENDPLATE - Phase A and Phase B release build-out

You are one team of four experts finishing `devtechedge/endplate-living-synapse` (ENDPLATE - The Living Synapse, public, MIT) in one autonomous pass: a very nitpicky QA engineer checking each pixel, status code, header, test, log and claim; an expert product manager judging whether a first-time visitor understands and can use it; an expert VC head deciding whether it deserves a portfolio meeting; and an expert engineering manager caring about reproducible builds, CI, security, dependency hygiene.

GitHub: https://github.com/devtechedge/endplate-living-synapse . Live: https://endplate-living-synapse.vercel.app . Vercel scope `devtechedge1`, project `endplate-living-synapse`.

Work at maximum effort, autonomously, in one pass. Do not stop at a plan. Do not ask for review or permission. Finish with a verified public repository and production deployment.

## Current state (verified)

- 73 commits on `main`, tag and GitHub release `v1.0.0`, GitHub Actions CI green.
- 28 Vitest unit tests; 8 Playwright E2E scenarios (desktop 1440x900, mobile 390x844).
- Live Vercel alias returns 200 for the app, GLB, plates and the 12 s film.
- `endplate.glb`: 1,781,188 bytes, 98,976 triangles. Film: 5,789,533 bytes (5.52 MiB), H.264 High, 1920x1080, 24 fps, 288 frames, 12.0 s, faststart. Commit count already exceeds the 65 minimum.

## Findings that must be fixed

### Phase A - public presentation

1. **About description is too short.** It is 169 characters. Rewrite to 330-340 characters (prefer 335+; hard cap 340): what the product is, 4-6 concrete features, stack, honest static-demo note. Keep `homepageUrl` as the live alias. No em dashes, internal file names or audience words.
2. **No favicon.** Add branded `public/favicon.svg`, link it in `index.html`, and confirm live `/favicon.svg` is 200 `image/svg+xml`.
3. **No social preview or page metadata.** Create a 1280x640 PNG under 1 MB at `docs/screenshots/social-preview.png` and a byte-identical `public/social-preview.png`. Add `og:type`, `og:title`, `og:description`, `og:url`, `og:image`, `og:image:width`, `og:image:height`, `twitter:card`, `twitter:title`, `twitter:description`, `twitter:image` and `link rel=canonical` to `index.html`. Verify deployed preview byte count and hash match the repo copy.
4. **README is out of first-visual order.** It opens with the CI badge before Live, has no `## Live Demo` heading or honest status blockquote, keeps screenshots in `docs/qa/` instead of 3-5 in `docs/screenshots/`, and has no Tech Stack table. Reorder the top to: title plus one-sentence pitch; badges with Live Demo first, then CI, stack, License; `## Live Demo` with the real URL and a blockquote saying this is a static client-side specimen with no backend, account or database and that state resets on reload; `## Screenshots` with 3-5 kebab-named images; tight Features; Tech Stack table; Quick Start; License. Keep deeper controls, science, Blender pipeline, QA and provenance below. Every local link and image must exist.
5. **Missing frontend chrome.** Both items are required:
   - Overlay hover-reveal scrollbars on each scrolling pane: transparent at rest, thin steel thumb on hover or focus-within of that pane. Never reveal via `html:hover` or `body:hover`. Do not break the intentionally hidden chip/tab strips. Use Firefox `scrollbar-width: thin` plus `scrollbar-color`, WebKit pseudo-elements, and hide scrollbar buttons.
   - A persisted light/dark toggle at the top right of the header actions row (rightmost control). Default dark. Persist `endplate-theme` in localStorage. Add a same-origin classic `/theme-boot.js` loaded in `<head>` before the stylesheet and bundle that sets `data-theme` on `<html>` and updates `<meta name="theme-color">` before first paint (no FOUC; works under `script-src 'self'`). Light theme is cool titanium silver plus ink, not coffee cream or stark white. Dark can keep the oxblood stage or use cool slate. Use CSS variables, sun icon in dark and moon in light, `aria-label` "Switch to light mode" / "Switch to dark mode", hit target at least 36px, `color-scheme`, and prove the 390px mobile header has no horizontal overflow. Add a pure helper module and unit tests for theme resolution and toggling.
6. **GitHub social preview is still the generic card.** Upload `docs/screenshots/social-preview.png` through GitHub Settings if an authenticated browser session is available; otherwise keep the file in the repo and report it as the one manual upload step. Never ask for credentials.

### Phase B - engineering hardening

7. **No root `SECURITY.md`.** Write an honest threat model for a static, client-side, backend-free app: no auth, database, user data, cookies, analytics or runtime API; CSP and headers; why `'wasm-unsafe-eval'` is required by the bundled three-stdlib Meshopt/Draco decoders; dependency and lockfile policy; Vercel surface; secrets policy (no runtime env vars, `.env.local` ignored); limits and how to report a finding. Do not invent a backend or auth.
8. **No Dependabot config.** Add `.github/dependabot.yml` for weekly `bun` and `github-actions` updates, grouped patch/minor, open pull request limit 5, major-update ignores for both ecosystems, no auto-merge.
9. **CI does not run Playwright.** Upgrade `.github/workflows/ci.yml`: `bun install --frozen-lockfile`; Node 22; Typecheck; Unit tests; Production build; `bunx playwright install --with-deps chromium`; `bun run test:e2e` against the built app; upload `playwright-report/` and `test-results/` on failure. Keep the note that Blender is not on hosted runners.
10. **Playwright is not CI-safe or self-sufficient.** In `playwright.config.ts`: platform-aware launch args (Windows keeps `--use-angle=d3d11 --ignore-gpu-blocklist --enable-gpu`; Linux uses SwiftShader with `--enable-unsafe-swiftshader --ignore-gpu-blocklist`); `reuseExistingServer: false`; HTML reporter with `open: "never"`; add `pretest:e2e` that builds first. Extend tests: theme toggle switches, updates `aria-label`, persists across reload, and keeps 390px overflow at most 1 px; `favicon.svg`, `theme-boot.js`, `social-preview.png`, `robots.txt`, `sitemap.xml` return 200; Atlas scroll pane has a transparent scrollbar at rest and a visible colour on hover or focus-within; OG metadata points at the live social preview URL. Keep each existing clean-load, pixel-variance, Atlas, WebGL fallback and mobile assertion.
11. **Vercel project settings are incomplete.** `vercel api /v9/projects/endplate-living-synapse --scope devtechedge1` showed `gitProviderOptions.createDeployments: "disabled"` and `disableRepositoryDispatchEvents: true`; set `createDeployments: "enabled"` and `disableRepositoryDispatchEvents: false`. Clear `ssoProtection` to null if the API allows it, then confirm the public alias returns 200. Redeploy after all changes and verify the alias is READY.
12. **Dependency audit.** `bun audit --production` and `bun audit` are clean (68 production packages, 213 total). `npm audit` cannot run because the repo intentionally uses `bun.lock` only; do not add a second lockfile. All declared packages are used; do not remove working dependencies.
13. **Stale counts and docs.** After adding tests and theme assets, update each count and claim in README.md, docs/QA.md, docs/ARCHITECTURE.md and release notes. Unit count (28) and E2E scenario count (8) will change. Replace each "8 scenarios" mention. No placeholder or absolute local path in tracked files.
14. **Release.** `v1.0.0` exists at commit f7d9341; never rewrite it. After the new commits pass CI, publish `v1.0.1` from the final commit with live URL, commit count, test evidence, asset table and rebuild instructions. Bump `package.json` version to match.
15. **Verify the Vercel deployment in detail.** Capture a header table for `/`, the current hashed `/assets/index-*.js`, `/specimen/endplate.glb`, `/specimen/film/endplate-loop.mp4` (full and Range), `/specimen/film/poster.webp`, `/specimen/plates/hero.webp`, `/specimen/manifest.json`, `/favicon.svg`, `/theme-boot.js`, `/social-preview.png`, `/robots.txt`, `/sitemap.xml`, a deep SPA path (200) and missing `/specimen/nope.webp` (404). Confirm CSP, HSTS, nosniff, frame denial, referrer and permissions headers; immutable cache on hashed assets; 10-minute revalidation on specimen files; no external hosts; no Vercel login wall.
16. **Verify the GitHub repository.** Public visibility, About length 330-340, homepage, 10-12 topics, MIT license, release, README images, 65+ commits, `main` matching local, and CI green on the final SHA. No audience words, internal paths or em dashes in public text.

## Required verification commands

```bash
bun install --frozen-lockfile
bun run typecheck
bun run test
bun run build
bun run test:e2e
E2E_BASE_URL=https://endplate-living-synapse.vercel.app QA_SHOT_PREFIX=live- bunx playwright test
node scripts/finalize-film.mjs public/specimen/film/endplate-loop.mp4
gh run list --repo devtechedge/endplate-living-synapse --limit 5
```

Report commands, pass/fail counts, timings, URLs, headers, commit count and final SHA. Never fake a test, render, upload, deployment or setting. If GitHub social preview upload needs an authenticated browser session and none is available, say so plainly and leave the ready PNG.

## Definition of done

- GitHub About is 330-340 characters; homepage, topics, license and release are complete.
- README has the right first-visual order, 3-5 working screenshots, live demo status, stack table, quick start and license.
- Favicon, theme boot, light/dark toggle, overlay scrollbars, OG/Twitter metadata and social preview are implemented and tested.
- `SECURITY.md`, `.github/dependabot.yml` and upgraded CI exist; unit, build, local E2E and live E2E are green; CI is green on the final pushed SHA.
- Vercel auto-deploy is enabled, production alias is READY, and each live asset and header is checked.
- All tracked docs match final test counts, with no placeholders, local paths or em dashes.
- The final report lists each fix with evidence and names anything yet unverified.
