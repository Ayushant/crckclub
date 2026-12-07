# Original CricBuddy integration

> **Active approved integration:** [CricBuddy v2 local SSO](CRICBUDDY-V2-LOCAL.md), based on owner-approved `Ayushant/cricket` commit `34f2917`, is running and verified against both real local databases. The older Next.js and PWA prototype notes below are retained historical records; do not use them as the active setup instructions.

> **Paused for source/UI confirmation.** The current port-4173 Next.js app is an older version. Do not treat the source selection below as approval of the latest product. [Review the identified newer source and actual screenshots](CRICBUDDY-SOURCE-REVIEW.md). No replacement has been made.

**Current working integration:** see [the verified Docker development checkpoint](CRICBUDDY-LOCAL-CHECKPOINT.md). The original Next.js receiver in `.local/cricbuddy-next` is connected to its own local Supabase stack. Real email login → Atkind Home → original CricBuddy dashboard, return Home, persistence, logout/revocation and AI-pause checks passed against both actual local databases. No native welcome/login/onboarding or intermediate launch screen is shown. Paid AI remains disabled. The historical PWA implementation below is not the current native integration.

## Corrected application identity — 5 December 2026

The actual original CricBuddy source is **`D:\cricbuddy\cricbuddy`**, a Next.js application with its dashboard at **`/home`**. Read-only inspection confirmed that its local configuration and anon-key project reference both use **`gkbguppnmdeyrwvdchuv` (`cricbuddy-prod`)**. Its tables and wallet RPCs match that recovered database.

Earlier work targeted a different React/esbuild application from `Ayushant/cricket`. The `mkbqymmyhjfeyhjymfoj` reference comes from that different application's deployment notes; it is not the verified database for the original Next.js application. The old deployed PWA's current runtime configuration was not independently verified.

**The prototype patch, environment helper, and mocked browser evidence below do not complete SSO for the original Next.js app. Do not apply that patch or point its server keys at `cricbuddy-prod`.** The existing original app, its production environment file, UI, and database were not modified during this verification.

Use [the verified development setup guide](CRICBUDDY-DEVELOPMENT.md) for the correct app, credential names, database isolation, and remaining SSO work. Production is a read-only reference; use independent development databases and development-only credentials for implementation/testing.

## Earlier prototype (historical only)

The earlier prototype targets `Ayushant/cricket`, inspected at commit `34f2917362dd29895ac6e127c1063523739bd03b`. That different application's independent local checkout is `.local/cricbuddy/`, with its own `.git` directory and dependencies. It remains outside Atkind's source, build, and repository. Its historical patch is at `integrations/cricbuddy/cricbuddy-sso.patch`.

CricBuddy uses React bundled by esbuild, its original `public/app.js` screens, and Node/Vercel API handlers. Its Supabase project authenticates AI calls and enforces 50 coach questions, 60 transcriptions, and 100 speech requests per player per UTC day. Player preferences, drills, notes, and progress are stored in the browser. Its coach retains the original conversation context, action cards, bilingual replies, speech, microphone, and provider code. The existing Atkind `adult-v1` adapter is a different API contract and is not substituted for this tutor.

## Historical prototype journey and authentication

1. An authenticated user clicks the existing CricBuddy card on Atkind Home (`/play`).
2. `/tools/cricbuddy` validates the Atkind session and mounts a small browser launcher. Prefetching the page cannot initiate SSO. Missing configuration displays an unavailable state with a Home link.
3. CricBuddy `/api/atkind/start` sets a short-lived encrypted, HttpOnly state/verifier cookie, then navigates to Atkind's fixed authorization route with state and an S256 PKCE challenge.
4. Atkind verifies the existing Supabase user and session claims. It stores only a SHA-256 hash of a random code, its PKCE challenge, the verified user/session IDs, a display name, and a 60-second expiry. The callback URL is fixed by server configuration.
5. CricBuddy validates its browser state and redeems the code through a server-only authenticated backchannel, supplying the PKCE verifier. A row lock makes redemption single-use. Atkind checks the original `auth.sessions` row and returns an opaque bridge capability valid for at most 30 minutes. Only its hash is stored by Atkind.
6. CricBuddy establishes a native session in its own Supabase project. A stable secret HMAC maps issuer/subject to a synthetic internal identity. Trusted `app_metadata` must match that issuer and subject; an existing unrelated or preclaimed password account is rejected. Accounts are never linked by email. No email is sent and no password is copied or created.
7. The bridge capability and native access token are encrypted together in a CricBuddy HttpOnly cookie. Production cookies use `Secure`, `SameSite=Lax`, `Path=/`, and the `__Host-` prefix. Neither token is returned to JavaScript, URLs, or localStorage. Callback and backchannel responses are not cacheable and suppress referrers.
8. CricBuddy opens its original dashboard directly. Defaults are editable preferences; the original welcome, trial, registration, and login screens are skipped. Browser progress is scoped by Atkind user ID, leaving standalone CricBuddy browser data intact. A visible link returns to Atkind Home.

The bridge rechecks its expiry and the source Atkind session on every config, quota, and AI request. Atkind logout/revocation removes access even when the native CricBuddy JWT has not expired. CricBuddy's own leave/sign-out control revokes only its bridge capability and clears its cookie; it does not sign the user out of Atkind.

## Historical prototype membership, credits, and AI limitation

Opening the dashboard does not grant a paid pass. Every SSO AI request checks the Atkind server environment switch, the database AI pause setting, the adult declaration, and a current non-revoked paid pass. Membership is read from Atkind's existing tables, never from browser claims or editable user metadata. Native CricBuddy daily quotas remain in its own database. The displayed coaching allowance is capped by both native daily quota and Atkind text credits.

A coaching attempt reserves one Atkind text credit through the existing `v1_ai_enqueue` transaction, including its concurrency and spend checks. It is immediately held as `unknown`, so the Atkind worker cannot make a duplicate provider call. Transcription and speech use the original daily limits and do not debit an additional text credit. The native daily slot is reserved atomically before the provider, and reused by the existing post-provider consume call. Because this crosses independent databases, a later failed check or provider failure can retain an attempted daily slot; ambiguous credit/cost reservations are never automatically refunded.

**Paid AI retains its existing disabled state.** The original provider responses do not supply the billable cost/idempotency metadata required to settle Atkind's existing ledger. This integration does not invent costs, mark unknown requests completed, increase credits, or bypass the budget cap. If AI is explicitly enabled, coaching reservations remain held for reconciliation and count against the existing in-flight/spend limits, including the global in-flight ceiling. Audited provider cost reporting and reconciliation are still necessary before a sustainable paid-AI rollout. Provider voice/transcription costs remain subject to CricBuddy's existing quotas and provider account controls.

## Historical prototype configuration — not the original Next.js app

Keep each application's own Supabase URL and keys. Never copy either application's Supabase secret into the other application.

Atkind `.env.local` needs its existing auth/database configuration plus:

```dotenv
NEXT_PUBLIC_SITE_URL=http://localhost:3182
CRICBUDDY_APP_ORIGIN=http://localhost:4173
CRICBUDDY_SSO_CLIENT_SECRET=<random shared server-only secret>
```

CricBuddy `.env.local` needs the values documented in its `.env.sso.example`:

```dotenv
SUPABASE_URL=<CricBuddy's own project URL>
SUPABASE_PUBLISHABLE_KEY=<CricBuddy's own publishable key>
SUPABASE_SECRET_KEY=<CricBuddy's own server-only secret>
ATKIND_PLAY_ORIGIN=http://localhost:3182
CRICBUDDY_APP_ORIGIN=http://localhost:4173
ATKIND_SSO_CLIENT_SECRET=<same shared secret as Atkind>
ATKIND_SSO_COOKIE_KEY=<independent random cookie encryption key>
ATKIND_SSO_IDENTITY_KEY=<independent stable random identity key>
REQUIRE_AUTH=true
```

Generate each secret with a cryptographic random generator, using at least 32 random bytes encoded as base64url. Preserve the identity key across cookie/client-secret rotations; changing it changes native identities and their quota ownership. Use exact HTTPS origins in hosted environments. HTTP is allowed only for localhost/127.0.0.1 development.

The additive Atkind migration is `supabase/migrations/20261205153944_cricbuddy_sso.sql`. It creates two RLS-protected, server-only bridge tables and restricted functions. Existing membership, ledger, and planner data are retained. The migration has only been exercised against disposable PGlite databases. Apply it to an approved independent nonproduction Atkind Supabase database before connecting real accounts. CricBuddy needs its existing quota schema; this integration introduces no shared tables or database-schema changes there. Deployment protection must permit the authenticated app-to-app backchannel when testing hosted previews.

After providing nonproduction configuration and applying the reviewed migration, run Atkind on port 3182 and CricBuddy on port 4173. The current local app environments were not overwritten with fixtures or production credentials.

## Historical prototype test evidence — not original-app SSO verification

- `npm test` in Atkind: 58 tests, including code expiry, PKCE mismatch/replay, source-session revocation, paid/adult checks, credit preservation, spend caps, and browser-role access denial.
- `npm run typecheck`, `npm run lint`, and `npm run build` in Atkind.
- `npm run build` and `npm test` in the independent CricBuddy checkout: 65 passing tests, including the original tests plus encrypted-cookie, account-preclaim, callback, quota, logout, and original-dashboard integration checks.
- `node scripts/check-cricbuddy-sso.mjs` runs real local copies of both apps with two isolated Auth fixtures and a disposable SQL database. It verifies login → Home → original dashboard, no second login/registration, return Home, reload, source-session revocation, guest denial, and absence of credentials in browser-readable state. It never uses real identity providers or AI accounts. Evidence is written under `.next/cricbuddy-sso-qa/`.

The final browser run passed every check with zero page errors. Reviewed mobile/desktop screenshots and the result are retained in `evidence/cricbuddy-sso/`.

The browser fixtures verify the integration contract, not hosted Supabase policy/configuration or a live AI provider. Those connected checks remain pending nonproduction configuration and approval for hosted changes.

## Reviewing the historical prototype changes

Review the original repository with `git -C .local/cricbuddy diff`. Its changes are local and uncommitted. The patch is based on the inspected commit above. In another clean checkout of that same repository, run `git apply --check <path-to-cricbuddy-sso.patch>` before applying it. Both repositories must be reviewed and approved independently before any push or deployment.
