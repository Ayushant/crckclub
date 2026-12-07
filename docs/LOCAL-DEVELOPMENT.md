# Canonical local development

Start the complete platform from **`C:\Users\theay\crckclub`**:

```powershell
npm.cmd run dev
```

`npm run dev:platform` is the same command. The launcher is idempotent, uses fixed ports, refuses unknown port owners and prevents concurrent startup. Services run in the background; rerunning the command adopts healthy existing services. Logs and process metadata are in ignored `.local/logs/` and `.local/platform-development.json`. Start Docker Desktop first. No reset, seed, migration, new keys, AI grants, push or deployment is performed.

## Actual sources and routes

| Service | Actual source | Entry / behaviour |
| --- | --- | --- |
| Atkind Play | `C:\Users\theay\crckclub`, active branch `ui-refinement` | **http://localhost:3000**, Home `/play`; Next development Fast Refresh |
| FitCoach | Same checkout: `src/app/tools/fitcoach/fitcoach-v2-client.tsx`, `fitcoach-unified-home.tsx`, scoped CSS and `public/fitcoach/` | `/tools/fitcoach` redirects to **http://fitcoach.localhost:3184/**; Home links directly to this isolated origin |
| CricBuddy v2 | `.local/cricbuddy-v2`, independent repository, branch `atkind-sso-local`, approved base `34f2917362dd29895ac6e127c1063523739bd03b` | **http://localhost:4173**, secure SSO from Atkind `/tools/cricbuddy`; original React UI; watched source/assets |
| Atkind Supabase | `.local/stacks/atkind` | API/Auth `54321`, DB `54322`, Mailpit `54324` |
| CricBuddy Supabase | `.local/stacks/cricbuddy` | API/Auth `54421`, DB `54422` |

There is one Atkind worktree. `main` and `ui-refinement` currently point to the same base commit; current approved work is uncommitted in this shared worktree. Do not copy the app or create another server to apply UI patches. Candidate discovery folders and `D:\cricbuddy\cricbuddy` are historical sources, not active development entries. Verified obsolete CricBuddy candidate previews on 4184/4185 were stopped; their files were retained. No Atkind instance is needed on 3182.

## Why edits previously stayed invisible

Next dev on 3000 read current source, but isolated FitCoach served a manually built HTML snapshot. Its image adapter also required explicit embedded asset support. Old launchers could rewrite SSO origins to 3182. The canonical launcher replaces those conflicting startup paths and keeps all network origins aligned to 3000.

FitCoach now watches its TSX/TS/CSS, artwork, fonts, global style input, selector and builder files. It debounces/serializes builds, keeps the last successful bundle during errors, atomically swaps the in-memory HTML/CSP pair and notifies open browsers. Changes appear automatically without a manual build or restart. Persisted assessments, workout timers, history and feedback survive reload. A build error appears in `.local/logs/fitcoach-dev-error.log` and `/__dev/status`; fixing the source triggers the next build.

Its local-only `/__dev/events` stream carries a global build revision, with no fitness preferences, user/session IDs, cookies set by this service or access logs. Development CSP permits same-origin reload traffic only. Non-watch builds retain `connect-src 'none'`; `--static` explicitly requests static mode. The service remains bound to loopback and its exact isolated Host. Account permissions, consent, medical holds, review requirements and paid-AI controls are unchanged.

CricBuddy edits belong in `src/main.jsx`, its imported `public/app.js`/Auth modules, `public/style.css` and original artwork. `public/main.js` is generated. The local launcher enables its esbuild watcher plus same-origin browser reload. Pending authenticated player-state saves finish before reload. The development client is injected only by the local watch build; normal production builds and provider/usage controls are unchanged. Both isolated tools expose non-secret `/__dev/status` diagnostics locally.

Welcome Home UI, Dashboard artwork and **Unified Home V2** are installed in the active shared components. Unified Home contains the real plan, current workout, recovery, calendar, schedule and full-program disclosure; Home/Progress/Profile are the three tabs. The welcome still auto-advances after two seconds.

## Authentication and existing identities

The launcher updates only local public origins, retaining every credential and other environment setting, with private backups before changes. Atkind Auth callbacks use `http://localhost:3000/auth/callback`. If an existing local stack needs the redirect change, the CLI performs a project-scoped stop/start with data backup retained; it never uses `--all`, `--no-backup`, reset or seed.

CricBuddy's **network** SSO origin is 3000. `ATKIND_SSO_IDENTITY_ISSUER` retains the original identity namespace (`http://localhost:3182`) solely for immutable native identity derivation and metadata validation. It is not a running server or redirect destination. This prevents a port change from creating new native users or orphaning existing preferences, history, grants or spending. Identity keys and all spending controls remain unchanged.

The older `start-fitcoach-preview.mjs` and `start-cricbuddy-development.mjs` commands delegate to the canonical launcher. Independent FitCoach startup defaults to watch mode. Do not use old candidate preview commands.

## Essential verification

```powershell
node scripts/verify-platform-development.mjs
```

Evidence is in `evidence/platform-development/`: actual mobile/tablet/desktop Unified Home screenshots, real source-edit reload checks in all three services, preserved paused workout/player state, real local email/PKCE login, real CricBuddy SSO/stable native identity and return to Home. Temporary nonvisual source probes are restored and only test-created synthetic accounts are cleaned up. No API routes are mocked and no paid AI is called.
