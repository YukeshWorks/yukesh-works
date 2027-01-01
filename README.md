# Yukeshworks

A personal portfolio and interactive playground for Yukesh Kumar.

## Application

- Framework: Vite + React + TypeScript
- Build command: `npm run build`
- Output directory: `dist`
- Home: personal introduction, social links and cinematic visual treatment
- Vault: Snake, Chrome Dino, Rainbow Scratch, Memory Match and Island Creator
- Chrome Dino is self-hosted under `public/dino-game/`; its original MIT license and attribution are included beside the game.
- Shattered Crowns: strategy game in `games/shattered-crowns/`. Only GitHub Pages serves it (about 215 MB); the Vercel address `/shattered-crowns` redirects there
- Ideas: projects in progress, starting with the Instagram Auto-Poster (`src/components/IdeasPage.tsx`; add an idea by adding an entry to `IDEAS`)
- About: personal profile and information
- Secret terminal: visual Easter egg only; it is not a security boundary

## Projects by category

| Category | Project | Code |
| --- | --- | --- |
| Phone and PC apps | BL1NK | `mindful-life-hub-62` (private), branch `blink-island` |
| Phone and PC apps | PulseDeck, PulseDeck AOD | `android-pulsedeck-widget/`, `android-aod/`, `public/aod/`, `public/extension/` |
| Phone and PC apps | RingShift | `shuffle-`, branch `ringshift` |
| Phone and PC apps | Dayshift | APK in `public/downloads/dayshift`; source saved in Notion |
| Phone and PC apps | DocuFlow | APK in `app-files/` |
| Phone and PC apps | My Gallery | APK in `app-files/` |
| Phone and PC apps | NOVA | `nova` (private); APK in `app-files/` |
| Phone and PC apps | My Cloud PC | `mycloudpc` (private), folder `app/`; APK in `app-files/`; setup files in `public/downloads/mycloudpc/` |
| Phone and PC apps | Needle Pocket | `oombu`, folder `needle-pocket/` |
| Tools | Inkdex | `web-tools/inkdex/`; Android project in `oombu` |
| Tools | Pixelforge | `web-tools/pixelforge/` |
| Science | BioPulse | `bio-pulse` |
| Games | Shattered Crowns | `games/shattered-crowns/` |
| Games | Orbit Forge, The 9:17, Umbra Duel, Wallop Grumbo, Chrome Dino | `public/` |

## Hosting

Big app files (APK, EXE, ZIP) go in `app-files/`, not `public/` or `web-tools/`: GitHub Pages limits the whole site to about 1 GB. Buttons link to the copy on GitHub through `src/lib/downloads.ts`. For a new version, replace the file, update its name there, and add the old name to `OLDER`. Each file must be under 100 MB.

The independent hosting target is Vercel, connected to this GitHub repository. `vercel.json` defines the Vite static build and SPA fallback. GitLab Pages configuration is included as an additional option after the repo has been imported into GitLab.

- **Production website:** https://your-profile-showcase.vercel.app
- Legacy rollback copy (Lovable-hosted): https://yukeshworks.lovable.app
- Source repository: https://github.com/YukeshWorks/yukesh-works
- Development branch for migration work: `migration/gitlab-pages`

The existing Lovable deployment should be retained as a rollback until the new host has been verified and the final domain choice is configured. The independent host will not include the hosting-injected Lovable edit badge.

## Local development

Requirements: Node.js 22+ and npm.

```sh
npm install
npm run dev
```

Checks:

```sh
npm ci            # exact install from package-lock.json (npm is the only package manager)
npm run lint
npm run typecheck
npm test
npm run build
```

## Production hardening

| Area | What is in place |
| --- | --- |
| Security headers | `vercel.json`: HSTS, `nosniff`, `X-Frame-Options`/`frame-ancestors`, Referrer-Policy, Permissions-Policy |
| XSS / CSP | Build-time `Content-Security-Policy` meta tag (see `buildCsp` in `vite.config.ts`); works on GitHub Pages too. Update it when adding a new external host |
| Untrusted input | Online chess messages are shape-checked (`parseNetMsg`) and rate-limited per sender before reaching the game |
| Database | RLS on `game_scores`, plus CHECK constraints and an `UPDATE ... WITH CHECK` policy (migration `20261128000000`) |
| Caching | Hashed `/assets/*` served `immutable` for a year; `index.html` always revalidated; stale chunks after a deploy trigger one reload |
| Failure isolation | Error boundaries around the app and each section, so one broken game doesn't blank the site |
| Dependencies | One lockfile; CI uses `npm ci` and fails on high-severity production advisories |
| Health check | The GitHub Pages workflow smoke-tests the live site after each deploy, retrying with backoff |

Known follow-ups: Vite 5/Vitest 3 have dev-server-only advisories fixed in their next majors.

## Environment and Supabase

The browser app uses Supabase URL and publishable key configuration. `.env.production` contains only those public client values for the current project. For local development, copy `.env.example` to `.env.local`.

Google sign-in now uses Supabase Auth directly rather than Lovable's auth broker. It requires Google OAuth to be enabled in the Supabase project and the independent site's origin to be allowed in Supabase Auth URL configuration. A browser publishable key is public by design; privileged service-role keys and OAuth client secrets must never be placed in `VITE_` variables.

The repository contains a `game_scores` SQL migration, but live migration state and RLS policies must be verified in the Supabase project before claiming database features are production-ready. The frontend does not currently persist mini-game scores to that table.

## CI and deployment

- GitHub Actions runs install, lint, unit tests and a production build for pushes and pull requests.
- Vercel's Git integration provides PR previews and deploys the configured production branch.
- GitLab Pages can build the static `dist` folder once the source repository has been imported and Pages access is configured.

## Development workflow

- ChatGPT: implementation planning, code review and debugging support.
- GitHub: source control and pull-request review.
- Codespaces: browser-based editor and development environment.
- Vercel: independent hosting and deployments.
- GitLab: secondary repository and static-hosting fallback.
- Notion: durable decisions, release notes, audit findings and verification records.
