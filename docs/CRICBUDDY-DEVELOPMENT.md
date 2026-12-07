# Verified CricBuddy database and safe SSO development

> **Active approved application:** the React CricBuddy v2 at `34f2917` now replaces the older Next.js app on port 4173. [Current setup and real verification](CRICBUDDY-V2-LOCAL.md). The production-project findings and earlier source-selection notes below are historical and were not reused as proof of the v2 database configuration.

> **Source correction:** the D: Next.js database finding is valid for that older application, but does not identify the latest approved CricBuddy. [The new source/screenshot review](CRICBUDDY-SOURCE-REVIEW.md) is awaiting owner confirmation. Integration development is stopped; no existing application has been replaced.

**Current status:** the two independent local Docker stacks and original Next.js SSO connection are running and verified end to end. [Read the verified checkpoint](CRICBUDDY-LOCAL-CHECKPOINT.md) for exact ports, private credential locations, startup command, local email login and real browser/database evidence. The sections below record the earlier investigation and design requirements.

Verified on 5 December 2026 using read-only local source/configuration inspection and read-only Supabase project/schema queries. No production schema, accounts, player records, application files, credentials, or deployments were changed. Secret values were not printed or saved in this document.

## The mismatch is resolved

| Item | Actual original CricBuddy | Earlier SSO prototype |
| --- | --- | --- |
| Source | `D:\cricbuddy\cricbuddy` | `C:\Users\theay\crckclub\.local\cricbuddy` (`Ayushant/cricket`) |
| Framework | Next.js 16.4.6, App Router, Supabase SSR | React/esbuild PWA, Node API handlers |
| Dashboard | `/home` | `/index.html?atkind=1` |
| Database evidence | Local Supabase URL and anon-key `ref` both equal `gkbguppnmdeyrwvdchuv` | Deployment notes mention `mkbqymmyhjfeyhjymfoj`; current deployed runtime not verified |
| Player data | Native database rows | Primarily browser storage |
| Native AI restrictions | Wallet balance, plan expiry, reply reservation/settlement | Daily coach/transcription/speech quotas |

The original source's `lib/supabase/config.ts` reads `NEXT_PUBLIC_SUPABASE_URL`, then prefers `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` over `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Its `.env.local` points at `https://gkbguppnmdeyrwvdchuv.supabase.co`, and the configured legacy anon key carries the same project reference. Only that reference and key-presence booleans were reported.

The recovered project is named `cricbuddy-prod` and is healthy. It contains RLS-enabled `players`, `player_memory`, `coaching_sessions`, and `session_turns` tables. Its RPC signatures match the original source: `activate_cricbuddy_trial`, `complete_cricbuddy_drill`, `credit_cricbuddy_pack`, `reserve_cricbuddy_reply`, and `finish_cricbuddy_reply`. These queries inspected schema metadata, not player records or coaching conversations.

This confirms the **local original app's database**, not a separately hosted deployment's current configuration. No deployment URL or remote Git repository is configured in the inspected original checkout. The previous PWA deployment belongs to a different Vercel scope, which the connected account cannot inspect.

## 1. Isolate both applications and databases

Keep the recovered production URL and credentials in the existing original environment file. Do not run SSO provisioning, onboarding, trial activation, top-ups, or tutor tests against that project: those flows write data, including Supabase Auth users.

Prepare two independent development copies of the **complete current working trees**, including the intended uncommitted application files:

- Atkind Play, based on `C:\Users\theay\crckclub`.
- Original Next.js CricBuddy, based on `D:\cricbuddy\cricbuddy`.

The original checkout contains substantial uncommitted/untracked functionality. A clone or worktree of its current Git HEAD alone would omit the actual app. Preserve the existing checkout; exclude `.env*`, build output, dependency folders, and other private files when making the development snapshot. Keep the two development repositories separate. Do not reuse the old PWA folder as the original app.

Use **two dedicated nonproduction Supabase projects**, such as `atkind-play-sso-dev` and `cricbuddy-sso-dev`, or two independent local Supabase stacks with distinct ports. Confirm any project/compute cost before provisioning. No new project or branch has been created by this verification.

For hosted development, open each development project's own **Settings → API Keys** and copy its project URL, publishable key, and server-only secret into that development app's ignored `.env.local`. Never copy a production key into a development app or share one app's database key with the other app. See [Supabase API-key guidance](https://supabase.com/docs/guides/getting-started/api-keys).

Supabase branches are an optional alternative, with separate instances/credentials and no data by default. They can incur costs. Dashboard branching can synthesize a schema baseline when the parent has no migration history; verify the resulting schema and leave **Include data** off. Do not merge or deploy branches. Independent development projects avoid changing production branching configuration at all. See [branching](https://supabase.com/docs/guides/deployment/branching) and [dashboard schema inheritance](https://supabase.com/docs/guides/deployment/branching/dashboard#where-a-dashboard-branch-gets-its-schema).

## 2. Establish a schema baseline without copying users

`cricbuddy-prod` currently has no recorded Supabase migrations, although its tables and functions exist. The original repository's three migration files assume that base tables already exist. Running those files on an empty project is insufficient.

Create a reviewed **schema-only** baseline using read-only schema export/metadata inspection. Include the four tables, constraints/defaults, indexes, RLS policies, grants, RPCs, and any relevant Auth triggers. Inspect function/configuration definitions for embedded secrets before storing the baseline. Do not export Auth users, passwords, session/refresh tokens, player rows, coaching conversations, payment records, or storage objects.

Apply the baseline **only to `cricbuddy-sso-dev`**. Reconcile the phase migrations against the baseline rather than rerunning `ADD COLUMN` and `CREATE FUNCTION` statements already represented there. Use synthetic development profiles and fresh development Auth accounts.

Bootstrap the Atkind development database separately from its reviewed migrations, including the membership and AI-ledger prerequisites before its SSO migration. Its development database must not be CricBuddy's database. The previously observed Atkind project `fkdevksiocbxxctzxtwb` lacked these tables; it is not automatically an approved migration target. Do not repair or backfill either existing project's migration history as part of this development setup.

## 3. Configure the correct environment names

These are templates, not active configuration. All URLs and keys below must come from the corresponding **development** projects.

Atkind development `.env.local`:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://<ATKIND_DEV_REF>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<ATKIND_DEV_PUBLISHABLE_KEY>
SUPABASE_SECRET_KEY=<ATKIND_DEV_SECRET_KEY>
NEXT_PUBLIC_SITE_URL=http://localhost:3182
CRICBUDDY_APP_ORIGIN=http://localhost:4173
CRICBUDDY_SSO_CLIENT_SECRET=<NEW_RANDOM_DEVELOPMENT_SSO_SECRET>
ATKIND_V1_AI_ENABLED=false
ATKIND_V1_PAYMENTS_ENABLED=false
PAYMENTS_ENABLED=false
```

Original Next.js CricBuddy development `.env.local`:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://<CRICBUDDY_DEV_REF>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<CRICBUDDY_DEV_PUBLISHABLE_KEY>
SUPABASE_SECRET_KEY=<CRICBUDDY_DEV_SECRET_KEY>
NEXT_PUBLIC_APP_URL=http://localhost:4173
```

The actual original code also supports `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` as legacy fallbacks. Prefer fresh development publishable/secret keys and omit unused production aliases. `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` from the old PWA instructions are **not** the names consumed by this Next.js app.

Store the matching development SSO client secret only on the two development servers once the Next.js SSO adapter is implemented. Use a cryptographically random secret; any cookie-encryption/identity-mapping secrets required by that adapter must also be development-only. Never prefix secrets with `NEXT_PUBLIC_`, paste them in chat, or commit environment files. Do not run the old PWA-specific `scripts/configure-cricbuddy-local.mjs` for this Next.js app.

## 4. Adapt SSO to the real Next.js application

The old portable patch is not an implementation for this app. Required development work is:

1. Preserve Atkind's verified-session, single-use code, PKCE/state, expiry, fixed callback, and backchannel checks.
2. Implement the receiving callback in the actual Next.js app. Establish its native Supabase SSR session through the existing cookie adapter. The old PWA's custom encrypted cookie is not recognized by this app's `requirePlayerSession()`.
3. Bind the verified Atkind issuer/subject to a native CricBuddy identity using server-controlled data. Do not link by browser-supplied IDs or email alone. Never treat an Atkind Supabase JWT as a CricBuddy JWT or share signing keys.
4. Resolve a valid native `players` row before redirecting to `/home`. The original guard redirects missing profiles to `/onboarding`; a redirect-only change cannot satisfy the requested direct-dashboard journey.
5. Keep profile provisioning separate from `activate_cricbuddy_trial`. That function grants trial credits and expiry and must not run merely because SSO succeeded. Preserve existing credit balances, trials, plans, and expiry. For new test identities, seed a complete fictional profile in development with zero paid entitlement.
6. Review the real-user profile contract before provisioning new users: `full_name`, `gender`, integer `age`, `ball_type`, and `skill_level` are required. The current Atkind profile does not supply all of them. Do not invent a user's age or silently relax production constraints. Existing users can use an explicitly verified account mapping; universal new-user SSO needs an approved truthful provisioning design.
7. Enforce current Atkind membership and the native wallet/expiry restrictions server-side on SSO AI operations. The original reserve/finish RPCs are part of the native credit contract; replacing them with the old PWA's daily counter would change behavior.
8. Add only the requested Atkind Home return link and the authentication plumbing. Keep the original dashboard, tutor, account, and other Atkind screens intact.

## 5. Keep paid AI and payments disabled

Atkind's `ATKIND_V1_AI_ENABLED=false` remains required. It does **not** automatically disable the original app's independent `/api/tutor`, `/api/dictate`, or `/api/tts` routes.

In the development copy, omit Gemini, Groq, Azure Speech, and other paid-provider/payment credentials. Add a server-enforced pause before paid AI calls and wallet mutations for SSO users. Cover tutor **start** as well as reply: the current start action can call the LLM before any reply debit. A successful SSO login must not activate a trial, perform a top-up, enable a provider, or reset limits. Cost accounting remains a prerequisite for enabling paid AI.

## 6. Verify with real development Auth and databases

Configure only development Auth callback allowlists:

- Atkind: `http://localhost:3182/auth/callback`.
- Original CricBuddy: `http://localhost:4173/auth/callback` for standalone development login, plus the adapter's exact SSO callback once implemented.

Use a development email sign-in or separately configured development OAuth provider. Do not alter production OAuth/SMTP configuration or reuse production sessions. Supabase projects have separate native user IDs; use the verified cross-application mapping.

After schema/configuration and the Next.js adapter are ready, start the development copies in separate terminals:

```powershell
# Atkind development copy
npm.cmd run dev -- --port 3182

# Original Next.js CricBuddy development copy, separate terminal
npm.cmd run dev -- --port 4173
```

The second command is for the real Next.js app, not the old `tools/serve.mjs` PWA. Ensure the processes on these ports belong to the isolated development copies; do not start the existing original checkout with its production environment.

Verify against actual development Supabase Auth and SQL:

- Development login → Atkind `/play` → CricBuddy → original `/home`, without welcome/login/trial/onboarding screens for a fully provisioned linked test player.
- Return to Atkind `/play`, then reopen CricBuddy and reload it.
- An unauthenticated visitor cannot enter `/home` or call protected APIs.
- Missing/expired/replayed codes, mismatched state/PKCE, and revoked source sessions fail closed.
- No automatic trial, credit grant, wallet reset, provider call, or payment occurs. Paid AI requests are paused; native and Atkind permission checks remain enforced.
- No production host appears in browser requests, server API calls, Auth issuer configuration, or development keys. Browser-readable state contains no server secrets.

No actual Next.js SSO connection or development migration has been completed by this read-only investigation. The earlier mocked PWA tests are not evidence for this application. Implementation and real development verification are the next steps after selecting the isolated environment and resolving the profile contract.
