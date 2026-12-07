> Current startup/source/port instructions: [Canonical local development](LOCAL-DEVELOPMENT.md). Use `npm run dev` and localhost:3000; older port-3182 startup sections below are historical.

# Local CricBuddy SSO checkpoint — verified 6 December 2026

> **Latest model update:** Owner switched speech to `inworld-tts-2-flash` with Aarav. It is active; 65 native tests, 21 database guards and six real Flash streaming checks passed. Budget history/caps/expiry were retained. Current reservation total is $0.96 with $0.04 daily headroom, so additional paid requests wait for the UTC daily reset. See [the active provider runbook](CRICBUDDY-PROVIDERS-LOCAL.md); the TTS-2 measurements below predate this switch.

> **Latest checkpoint:** Approved React v2 SSO and the approved OpenRouter/Inworld AI architecture are working and verified. Both keys are configured in the owner's `C:\Users\theay\crckclub.local\private\cricbuddy-providers.local.env`; Aarav is available. Passed: 65 native tests, 45 real SSO checks, 19 installed-database guard checks and 24 live provider checks, including the complete microphone conversation and Hindi/Hinglish. Actual HTTP diagnostics prove only approved endpoints. Caps remain $2 lifetime/$1 daily/$0.50 per user daily; $0.86 is reserved ($0.14 daily headroom), and expiry remains December 7, 07:00 UTC. Resume from [the current provider runbook](CRICBUDDY-PROVIDERS-LOCAL.md). No production changes, push or deployment.

> **Superseded checkpoint:** the owner approved the React CricBuddy v2 at `34f2917`, and it now runs on port 4173. [Use the active v2 runbook](CRICBUDDY-V2-LOCAL.md). The older Next.js tests, source-selection pause and instructions below are retained history; the older app is preserved but is not the active integration.

> **Source correction: integration development is paused for owner confirmation.** The app at port 4173 is the older Next.js version, not the latest approved CricBuddy. The tests below prove its SSO connection only. See [the source and screenshot review](CRICBUDDY-SOURCE-REVIEW.md) before any replacement. Existing work and both applications are preserved.

**Working and verified against the real local applications and two Docker Supabase stacks.** Atkind email login → Home → CricBuddy opens the original Next.js dashboard at `http://localhost:4173/home`, without a separate native login, welcome, registration or onboarding screen. Both applications and both databases are running locally. Paid AI remains disabled.

## Resolved Windows prerequisite

WSL 3.0.5 and Docker Desktop 4.101.0 were installed locally. The WSL installer completed successfully with automatic restart disabled. Windows reports `VirtualMachinePlatform` enabled, `HypervisorPresent=true`, and `Component Based Servicing\RebootPending=true`.

Docker's actual backend log reports:

```text
engine linux/wsl failed to start: checking preconditions: Virtual Machine Platform not enabled
No virtualization available
dockerAPI: stopped
```

After the user restarted Windows, Docker Engine 29.10.1 responded successfully. The two stacks started, all migrations applied, and their actual Auth/database health checks passed. The earlier error above is historical; there is no remaining restart blocker.

## Verified original application

The original source is `D:\cricbuddy\cricbuddy` (Next.js 16.4.6). Its configured URL, anon JWT project reference, four public tables and five wallet RPCs match **`gkbguppnmdeyrwvdchuv` / `cricbuddy-prod`**. The old `mkbqymmyhjfeyhjymfoj` reference belongs to a different application's notes.

The development snapshot is `.local/cricbuddy-next`, with its own `.git` directory. It contains the original working-tree functionality, not just its boilerplate Git HEAD. Production `.env` files, dependencies and build output were excluded. `D:\cricbuddy\cricbuddy` remains unchanged.

## Running independent local services

| Service | Atkind Play | Original CricBuddy development |
| --- | --- | --- |
| App | `http://localhost:3182` | `http://localhost:4173` |
| Stack project | `atkind-play-local` | `cricbuddy-next-local` |
| API/Auth | `127.0.0.1:54321` | `127.0.0.1:54421` |
| PostgreSQL | `127.0.0.1:54322` | `127.0.0.1:54422` |
| Studio | `127.0.0.1:54323` | `127.0.0.1:54423` |
| Mailpit | `127.0.0.1:54324` | `127.0.0.1:54424` |
| SMTP / POP3 | `54325` / `54326` | `54425` / `54426` |
| Shadow / optional pooler | `54320` / `54329` | `54420` / `54429` |
| Stack directory | `.local/stacks/atkind` | `.local/stacks/cricbuddy` |

Each stack has separate ES256 signing keys, JWT secret, API credentials, project name, database volume and loopback Docker network. All 18 containers are healthy/running, and every published service port binds explicitly to `127.0.0.1`. Analytics and Edge Runtime are disabled. The pinned CLI is 3.5.0 at `.local/tooling/node_modules/@supabase/cli-windows-x64/bin/supabase.exe`.

Docker Desktop ignored the network's default host-binding option. `scripts/local-docker-loopback.mjs` now uses a temporary private named-pipe relay during CLI startup to set an explicit loopback `HostIp` on container-create requests for these two exact development project names. The relay exits after startup; it is not a deployed service and does not expose the Docker API over a TCP port. Actual Docker bindings, not just configuration intent, were verified.

Only CricBuddy schema metadata was read from production: tables, constraints, indexes, functions, RLS and grants. No Auth users, sessions, passwords, player rows, coaching history or storage objects were exported. The baseline orders primary keys before foreign keys and terminates exported function definitions. It has no embedded credentials.

The forward development migration permits an unknown age rather than inventing one. It does not change any existing values. **This is a local-only provisioning choice, not an approved production migration.** New SSO players receive no plan, no expiry, zero wallet credits and no automatic trial. Existing local mapped profiles are preserved by insert-only upserts. Other required preferences use editable defaults.

## Credentials and activation

Private generated files are ignored under `.local/`:

- Each stack's `supabase/config.jsonc` and `signing_keys.json` contain only independently generated local credentials.
- `.local/private/sso-secrets.json` stores the shared SSO secret and independent encryption/identity keys. Preserve the identity key across restarts.
- `.local/private/atkind.local.env` is also active as Atkind's `.env.local`, using only the Atkind-local stack. The previous environment was backed up privately to `.local/private/atkind.before-local.env`.
- `.local/cricbuddy-next/.env.local` contains only CricBuddy-local credentials, exact origins, SSO keys, its distinct cookie name, and `CRICBUDDY_PAID_AI_ENABLED=false`.

No external Supabase credentials, SMTP credentials or AI keys are needed for these local stacks. The launcher reads each stack's own configured keys, checks both local Auth services and required tables, and only then backs up the previous Atkind environment privately and activates the local environment. It refuses hosted project IDs/ports and does not stop unknown processes.

For later restarts, open Docker Desktop, then run from the workspace root:

```powershell
node scripts/start-cricbuddy-development.mjs
```

The images are already downloaded. Private CLI logs, which can contain generated local credentials, stay in `.local/logs`; do not publish them. The script starts the independent stacks with their migrations and explicit loopback port bindings, checks Auth/database health, and starts each Next.js app on its specified port. It checks `localhost` rather than IPv4 alone because Next binds localhost to IPv6 on this machine. If a port is occupied, identify/restart its owning development app so it reads the intended environment; the script deliberately does not kill it.

To sign in locally, open `http://localhost:3182`, choose **Continue with Email**, enter an address, and open its sign-in email in Atkind's local Mailpit at `http://127.0.0.1:54324`. Mailpit captures development mail locally; it does not send it to the real inbox. Open the confirmation link in the same browser that requested it, so the PKCE verifier cookie is available. No production accounts were imported. Local Google OAuth is not configured; it would require separate development OAuth credentials and was not needed for this integration.

For code review/recovery, see `integrations/cricbuddy-next/original-next-development.patch`, its source hash manifest and local-only schema migrations. The patch targets the actual current working tree and must be applied only to a disposable development copy. The older `integrations/cricbuddy/cricbuddy-sso.patch` targets the wrong PWA and must not be used here.

## Implemented native SSO path

Atkind Home → `/tools/cricbuddy` → native `/api/atkind/start` → Atkind authorization → native `/api/atkind/callback` → original `/home`.

The server verifies the Atkind session, short-lived state, S256 PKCE and single-use code. The backchannel exchanges it for a capability tied to the source `auth.sessions` row. Only its hash is stored in Atkind. Native identity mapping uses an HMAC address and server-controlled issuer/subject metadata; accounts are not linked by email. A native Supabase magic-link token is generated and verified internally without emailing it or exposing it to the browser. Native Auth remains in its own database.

The native session cookie and encrypted bridge cookie are HttpOnly. Each app uses a distinct cookie name to avoid the default cookie collision caused by two `127.0.0.1` Supabase hosts with different ports. Protected native pages/APIs recheck the source Atkind capability. Removing the bridge cookie cannot convert a mapped account into a standalone account. Expired bridges return through Atkind for a fresh handoff. Expiry validation explicitly waits for a request with `connection()` so Next's authenticated partial prefetch cannot prerender `Date.now()`. A small Home link is the only added navigation element. The Atkind launch component renders no intermediate status screen.

Atkind membership tables and native wallet/expiry RPCs remain authoritative and unchanged. SSO cannot activate the standalone trial or use its MVP top-up endpoint. All native tutor actions, including start, transcription and speech are paused before provider calls or wallet mutations. SSO AI stays denied even if the native environment switch is accidentally enabled; cross-app cost accounting is still required. Atkind AI/payments switches remain false in the active local environment.

## Completed checks and real integration evidence

Completed locally:

- Atkind and native CricBuddy production builds passed.
- Both TypeScript/lint checks passed (final checks recorded in the session).
- Atkind's 58 tests passed, covering source-session/code/PKCE and membership/credit protections.
- An isolated schema parser/security check applied the native schema and forward migration; confirmed four RLS tables and five RPCs executable only by the server role. This is not a Docker migration or real SSO test.

Verified against the running apps, real Supabase Auth and real PostgreSQL:

1. All 12 Atkind migrations and both native migrations are applied. Eighteen containers are healthy/running with independent volumes, signing keys, API credentials and localhost-only ports.
2. Both fresh databases had zero Auth users; CricBuddy had zero player rows before the first test login. Only fresh synthetic local test accounts were created during verification.
3. Actual Atkind email/PKCE login via Mailpit → Home card → original `/home` succeeded. No native welcome, login, registration or onboarding navigation occurred.
4. Return Home, reopen, reload, stable mapped native identity, HttpOnly cookie isolation and original preference save/reload all passed. Mobile and desktop screenshots were reviewed; mobile has no horizontal overflow.
5. Actual DB-backed PKCE mismatch/replay, unbound state, missing bridge, native sign-out and Atkind source-session logout checks passed. After Atkind logout, the still-present native cookie could not authorize a profile update. Guests cannot enter the native dashboard or protected APIs.
6. No trial or wallet credits were granted, no plan/expiry was created, and Atkind pass/credit tables were unchanged. Tutor, dictation and speech requests returned the intentional AI pause before any coaching sessions/turns were created. No provider credentials are configured, and browser requests used local endpoints only. Actual database RLS and server-only wallet RPC grants were checked.

Re-run the live checks without fixtures:

```powershell
node scripts/check-cricbuddy-local.mjs
node scripts/check-cricbuddy-local-state.mjs
```

The browser script creates a fresh synthetic local test identity on the first run and requests a fresh email/PKCE login for that same test identity on subsequent runs. It signs out at the end. These checks target the dedicated local verification stacks and expect one mapped test account. Do not reset databases containing local work merely to rerun verification.

Evidence is saved under `evidence/cricbuddy-next-sso/`: `result.json`, `local-services.json`, `initial-empty-databases.json`, and reviewed mobile/desktop screenshots. The earlier PWA fixture evidence in `evidence/cricbuddy-sso/` is historical and is not used as proof of this integration.

No pushes, deployments, production migrations or production user-data changes have occurred.
