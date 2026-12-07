> Current startup/source/port instructions: [Canonical local development](LOCAL-DEVELOPMENT.md). Use `npm run dev` and localhost:3000; older port-3182 startup sections below are historical.

# Approved CricBuddy v2 — working local SSO

**Current provider status:** [OpenRouter/Inworld correction](CRICBUDDY-PROVIDERS-LOCAL.md) is working and verified with real microphone, coaching and speech requests. Both credentials and Aarav are validated; direct Gemini is disabled. Original SSO, screens and the existing budget/expiry remain unchanged.

**AI testing update:** Owner-approved controlled local coaching, speech and transcription are now governed by [CRICBUDDY-LOCAL-AI.md](CRICBUDDY-LOCAL-AI.md). Its finite test grants and budget supersede the paused-only AI status below. Production AI/payments remain disabled. The SSO architecture, approved UI and independent databases are unchanged.

The active application is **`Ayushant/cricket` at `34f2917362dd29895ac6e127c1063523739bd03b`**, approved by the owner. Its independent development checkout is `.local/cricbuddy-v2`, branch `atkind-sso-local`. The older Next.js app is preserved in `.local/cricbuddy-next` and `D:\cricbuddy\cricbuddy`; it no longer serves port 4173.

## Working journey and local sign-in

Open `http://localhost:3182`, sign in, enter Home and click CricBuddy. The original approved React clubhouse opens at `http://localhost:4173/index.html?atkind=1`. There is no separate native login, guest registration, profile wizard, simulated trial or checkout. The small **Return to Atkind Play Home** link waits for pending player saves before returning.

Use **Continue with Email** for local authentication. Open the resulting sign-in email in **Atkind Mailpit: `http://127.0.0.1:54324`**, then follow its link in the same browser that requested it. Mail is captured locally. These stacks contain development Auth users, not imported production accounts. Google OAuth is not configured for local development; no production provider configuration was changed.

Both applications are running. After a later computer restart, open Docker Desktop and run:

```powershell
node scripts/start-cricbuddy-development.mjs
```

If an application already occupies its port, the launcher reports it rather than killing an unknown process. Restart the verified owning app when a configuration change requires it. Atkind's approved Welcome and Home source/designs were not changed for this v2 integration.

## Independent local services

| Service | Atkind Play | CricBuddy v2 |
| --- | --- | --- |
| Application | `http://localhost:3182` | `http://localhost:4173` |
| API / native Auth | `127.0.0.1:54321` | `127.0.0.1:54421` |
| PostgreSQL | `127.0.0.1:54322` | `127.0.0.1:54422` |
| Studio | `127.0.0.1:54323` | `127.0.0.1:54423` |
| Mailpit | `127.0.0.1:54324` | `127.0.0.1:54424` |
| SMTP / POP3 | `54325` / `54326` | `54425` / `54426` |
| Stack directory | `.local/stacks/atkind` | `.local/stacks/cricbuddy` |
| Docker project label | `atkind-play-local` | `cricbuddy-next-local` |

The last label is retained from the earlier local setup to preserve its data volume; it does not mean the Next.js app is active. There are two independent databases, Auth services, API credentials, signing keys and Docker networks. All published service ports bind to `127.0.0.1`. Existing older local tables/accounts were preserved; they are not used as v2 player records.

The launcher uses the pinned Supabase CLI 3.5.0. A temporary private named-pipe relay sets explicit loopback bindings during CLI container creation because Docker Desktop did not honor the network's default-binding option. It closes after startup and exposes no Docker TCP listener.

## Authentication and identity authority

The existing Atkind sender remains responsible for verified Auth, a 60-second single-use code, S256 PKCE, fixed callback and authenticated server backchannel. The native callback validates its encrypted browser state, redeems the code once and obtains a bridge capability tied to the original Atkind `auth.sessions` row. Atkind stores only capability/code hashes.

CricBuddy establishes a **real native Supabase Auth session** in its own database. A stable secret HMAC maps the exact Atkind issuer/subject to a synthetic internal address. Server-controlled `app_metadata` must match before an existing identity can be used. Accounts are not auto-linked by email or browser-supplied IDs. No registration email, password or production session is copied.

The native JWT, mapped user ID, source subject and bridge capability are encrypted together in the HttpOnly native session cookie. Neither JWT nor server credentials are given to JavaScript or browser storage. HTTPS uses Secure, SameSite=Lax and a `__Host-` cookie name; localhost development uses HttpOnly/SameSite=Lax. Protected requests validate the native user with Supabase Auth and recheck the current Atkind source session. A mapped native bearer token without its source bridge is rejected.

The original renderer loads only after the authenticated server configuration and database player state are available. An expired SSO entry cannot fall back to a guest/demo identity. Source logout removes server data access even while a native cookie remains. Native sign-out revokes its bridge, signs out its native session and returns to authenticated Atkind Home. A periodic session check also refreshes the authority check while the app remains open.

## Real player data and no demo entitlement

The approved app originally stored its profile, saved drills, sessions, progress and demo wallet in browser storage. SSO users now load and save player data through `/api/player-state` into **their native CricBuddy database**, in `public.cricbuddy_v2_player_state`.

The additive local migration is `20261206061315_cricbuddy_v2_authenticated_state.sql`. It includes the approved app's original quota schema and the owner-bound state table. It was applied only to `127.0.0.1:54422`. The state table has RLS, no anon/authenticated table privileges, and service-only access through the verified native/source identity. A browser cannot choose another `user_id`. Writes require the exact Origin, JSON, bounded/validated data and the expected revision; stale concurrent saves return 409.

Profiles, preferences, active sessions, saved drills and player-managed progress are real per-user database records. They never authorize access or billing. Browser demo data is ignored on the SSO path and is not silently imported. SSO player state has **zero demo credits, no demo purchases, no paid expiry and `trial=false`**; attempts to change these through the state endpoint are rejected. New players have truthful unknown age/gender plus editable coaching preferences, rather than a fabricated age/adult declaration.

Atkind's pass/credit ledger remains in Atkind's database. The approved app's original daily limits remain in CricBuddy: 50 coach questions, 60 transcriptions, 100 speech requests per UTC day. The displayed coaching allowance is capped by real Atkind credits and native usage. Authentication and entitlement never come from a guest flag, simulated checkout or browser wallet.

## Paid AI remains paused

Active native configuration has `CRICBUDDY_PAID_AI_ENABLED=false`, and Atkind retains `ATKIND_V1_AI_ENABLED=false` and disabled payments. No provider or payment credentials are configured in this local checkout. The native server rejects paid coaching, transcription and speech requests before provider calls/quota consumption. SSO paid execution stays denied even if the native environment flag is accidentally enabled; membership and AI-cost settlement are still prerequisites for enabling it.

The original coach, composer, microphone controls, replay controls and avatar interactions remain visible. The existing bundled greeting audio can play without a provider call. A paused request does not fabricate an AI answer or grant credits. Standalone demo/guest behavior remains separate from SSO and cannot access authenticated player data.

## UI/source preservation and review artifacts

The stylesheet, artwork, original lesson library, streaming/audio helpers and all 34 bundled voice clips are unchanged. The preservation manifest verifies **49 unchanged public assets and four unchanged embedded artwork collections**. Original screen markup and animation implementations remain in the approved app; changes are limited to authentication, data persistence, paid-execution guards and the requested Home link. Existing original interaction/provider/UI tests are retained; mock-provider tests explicitly enable only their mocked paths, and child test servers cannot inherit local credentials.

Review `integrations/cricbuddy-v2/approved-v2-sso.patch` against the exact approved commit. Its manifest records the base commit and unchanged assets. The checkout has local uncommitted changes; nothing has been pushed. Original source folders, the clean source-review previews and earlier prototype work remain preserved.

## Verification against the actual local integration

Run:

```powershell
node scripts/verify-approved-cricbuddy-v2.mjs
node scripts/check-cricbuddy-local-state.mjs
```

The browser check uses real local email/PKCE sign-in and two distinct actual Supabase Auth accounts. It verifies:

- Home card → approved clubhouse with no welcome, guest ribbon, wizard or checkout.
- Exact source baseline/assets, mobile/desktop views, original avatar controls, composer and preferences.
- Per-user native database identity and persistence after reload and in a separate browser-storage context.
- Forged demo state ignored; wallet grants, stale revisions, foreign origins and missing bridges rejected.
- Two-user isolation, native sign-out, return/reopen, source logout and continued access for the other user.
- Actual code replay/PKCE/state rejection, paused provider endpoints, unchanged membership ledger, zero native quota consumption and private table grants.
- No browser page errors and no production/provider browser requests.

Evidence is in `evidence/cricbuddy-v2-sso/`, including `result.json`, `local-services.json` and reviewed Home/Coach/Account screenshots. The original app's **57 tests** and Atkind's **13 targeted authentication/SSO tests** also pass. These unit/mock-provider checks are supplementary; the actual browser/database run establishes the working connection.

No production database was modified. No production credentials/data were imported, and no push, deployment or paid AI call occurred.
