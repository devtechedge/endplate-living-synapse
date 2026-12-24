# Security policy

ENDPLATE - The Living Synapse is a static, client-side educational web specimen with a procedural Blender
asset pipeline. It has no server, database, authentication, user accounts, uploads or runtime API.

## Supported versions

| Version | Supported |
| --- | --- |
| 1.x (current `main` and the live deployment) | Yes |

## Reporting a vulnerability

Please report suspected vulnerabilities privately by opening a GitHub security advisory on
[devtechedge/endplate-living-synapse](https://github.com/devtechedge/endplate-living-synapse/security/advisories/new)
or by emailing `devtechedge@gmail.com`. Include the affected URL, steps to reproduce, and any console,
network or screenshot evidence.

Please do not open a public issue with exploit details before a fix is available. You can expect an
acknowledgement within a few days.

## Security model and scope

- **No backend or credentials.** The production site is static HTML, JavaScript, CSS, WebGPU/WebGL assets
  and JSON served by Vercel. There are no environment variables used at runtime, no API keys, no payment
  code, no authentication and no personal data collected.
- **No tracking.** No analytics, telemetry, advertising, cookies or third-party scripts are loaded. Fonts
  are bundled with `@fontsource`; every request is same-origin.
- **Static data only.** The app fetches its own `/specimen/*.json`, `/specimen/endplate.glb`,
  `/specimen/plates/*.webp` and `/specimen/film/*` files. It does not accept or render user-supplied HTML
  or Markdown.
- **Content Security Policy.** Production sends CSP with `default-src 'self'`, `script-src 'self'
  'wasm-unsafe-eval'`, no `unsafe-eval`, `object-src 'none'`, `frame-ancestors 'none'`, plus
  `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`,
  `Permissions-Policy`, `Cross-Origin-Opener-Policy` and HSTS. `'wasm-unsafe-eval'` is required because
  the bundled `three-stdlib` Meshopt/Draco decoders instantiate a small WebAssembly module; it does not
  allow JavaScript `eval`.
- **Security headers and caching** live in `vercel.json`: hashed `/assets/*` are immutable, `/specimen/*`
  revalidates after 10 minutes, missing `/assets/*` and `/specimen/*` paths return 404, and other paths
  fall back to `index.html`.

## Dependency and supply-chain policy

- Installation is pinned by `bun.lock` and runs `bun install --frozen-lockfile` on Vercel and in CI.
- `bun audit --production` and `bun audit` were clean on 2026-12-24 (68 production packages, 213 total).
- `.github/dependabot.yml` requests weekly grouped patch/minor updates for Bun packages and GitHub Actions
  and ignores major updates; auto-merge is not enabled.
- GitHub Actions CI runs typecheck, unit tests, the production build and the Playwright E2E suite.

## Out of scope

- The scientific accuracy of the teaching model. It is a simplified schematic, not medical advice or a
  diagnostic tool; see `docs/SCIENCE.md`.
- Availability of the free Vercel hosting or GitHub services.
- Denial of service through large public traffic.

## Public demo data

There is no account data in this project. State (current stage, camera, toggles) lives in memory and resets
on reload; the only persisted setting is the optional `endplate-theme` preference in `localStorage`.
