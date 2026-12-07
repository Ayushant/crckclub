> Current startup/source/port instructions: [Canonical local development](LOCAL-DEVELOPMENT.md). Use `npm run dev` and localhost:3000; older port-3182 startup sections below are historical.

# FitCoach v2 local implementation

## Normal local catalogue enabled (user approval)

FitCoach shows its existing welcome design for two seconds on entry, then automatically opens the assessment for new users, the saved dashboard, or the active workout/unfinished summary. No welcome-button click is required.

The latest local journey removes supervision/guardian verification messages and checkboxes from assessment, dashboard, workout start and resume. Assessment goes directly to the personalized dashboard; previously blocked saved assessments generate their plan on reload. No guardian/readiness verification is silently recorded as true. Age-specific activity filters, conditional under-5 play guidance, explicitly selected equipment/support, medical holds, mandatory recovery and real completion/history remain. Public/account consent and professional-review requirements are unchanged. This supersedes the local per-session setup confirmation described in older notes below.

The user approved the 78 exercises for local application testing. The ordinary Home/Welcome FitCoach destination, `http://fitcoach.localhost:3184/`, now generates a personalized workout immediately after assessment. The existing guided exercises, activity/recovery timers, pause/reload/resume, completion, feedback and progress work on this normal route, without draft-related banners or content-availability blocks. Required physical setup, age scope, equipment instruction and medical holds still apply.

Activation is recorded only in ignored `.local/fitcoach-device/local-approval.json`, tied to the SHA-256 of the exact approved catalogue. The builder requires the existing local Atkind environment, and the enabled bundle refuses to run outside `http://fitcoach.localhost:3184`. Removing that private approval and rebuilding restores the reviewed-only normal bundle. It is not a client query toggle or professional approval. No database records are marked reviewed/published; the authenticated/public planner and source/programme review gates are unchanged.

Assessment and actual completed workout history persist in the existing `atkind-fitcoach-device-v1` browser storage. Local test plans/progress are not transferred into real account records. Account-based processing still requires central permission. There is no new tool login, guardian identity screen or paid AI.

Essential checks: `node --test tests/fitcoach-exercise-library.test.mjs`, TypeScript, changed-file ESLint, and `node scripts/verify-fitcoach-exercises.mjs --normal-local`. Browser evidence is in `evidence/fitcoach-local-application/`; synthetic profiles exercise all five age groups, adult home/gym and teen cricket on the **normal route**, including full completion with explicitly advanced test clocks. Earlier review-gated behaviour below describes the default/public configuration, not this user-approved local activation. No unrelated tools, production databases, push or deployment changed.

## Imported exercise library (6 December 2026)

`Atkind_FitCoach_Exercise_Library.zip` from Downloads is preserved under `integrations/fitcoach-exercise-library/v1/`, including its README, original selector, tests and sources. All **78 records are drafts**, with null reviews and demonstration URLs. The package explicitly forbids presenting them as professionally reviewed training. The earlier approval to keep unreviewed training unavailable remains enforced.

Two additive migrations, `20261206121108_fitcoach_exercise_catalogue.sql` and `20261206122607_fitcoach_source_availability.sql`, were applied only to the Atkind Docker database. The transactional import is idempotent by exercise ID/catalogue version, preserves the original payload and narrow under-5 scope, and cannot overwrite published records. Drafts and import operations are inaccessible to anonymous/authenticated database roles. Referenced source exercises require their own published version and active reviewer in addition to independent programme/dosage approval. Source withdrawal or reviewer deactivation prevents account selection and further training. Reviewed source payloads are immutable.

The injected selector adapter feeds the existing device engine, not a new public planner. The labelled `/local-testing` bundle uses the supplied exercises for all age groups, four-week schedules, warm-up/main/cool-down, actual instructions, trial timing and mandatory recovery. Normal device/account training still accepts only reviewed programmes. Draft source records are absent from the normal browser bundle. Rebuild the offline reviewed bundle after any editorial approval or withdrawal; it contains a fixed reviewed catalogue snapshot and makes no network calls.

The assessment opens the personalized dashboard directly. Optional physical setup selects only confirmed supports, mats and specific machines; equipment instruction is explicit. Youth activity supervision and the narrower ages 3–4/independent-walking/caregiver pathway are confirmed as activity setup, without identity verification, legal-consent cards or guardian links. Selected setup must be ready before starting/resuming. No equipment is assumed when setup is unconfirmed. Missing matches and reported concerns fail closed. No draft alternative or video is represented as approved.

Guided activity, pause/reload/resume, recovery, explicit exercise completion, feedback and actual history use the existing persisted state. `hard` chooses the supplied lighter trial alternative for future unstarted sessions; `easy` never increases draft load. Pain/concern holds persist. The QA state is isolated under `atkind-fitcoach-library-test-v1` and has no account-transfer control.

Essential verification for this import:

```powershell
node integrations/fitcoach-exercise-library/v1/test-selector.mjs
$env:FITCOACH_REAL_DB='1'
node --test tests/fitcoach-device.test.mjs tests/fitcoach-exercise-library.test.mjs
Remove-Item Env:FITCOACH_REAL_DB
npm.cmd run build
node scripts/verify-fitcoach-exercises.mjs
```

The supplied selector passed 40,500 combinations and 75 additional no-setup cases. Fourteen integrated engine/database tests cover all age groups, the exact reported child profile, equipment, timing/recovery, history, feedback, holds, import idempotency, RLS, immutable source versions and source-reviewer withdrawal. Database approval fixtures exist only inside an always-rolled-back transaction. Real-browser evidence/screenshots are in `evidence/fitcoach-exercises/`; completion uses an explicitly advanced Playwright clock in isolated synthetic browser profiles, not fabricated account progress or reduced real training doses. No API requests are intercepted. The root build and changed-file lint/type checks pass. No paid AI, production data, deployments, pushes or changes to Welcome/Home/CricBuddy are involved.

## Current journey: device first, all ages

This section supersedes the account-only/guardian-gated journey described in the historical notes below. The user approved an anonymous device-only experience for all age groups, with legally necessary account-data permission handled centrally and synthetic profiles for local development.

**Welcome or Home → FitCoach → assessment → personalized dashboard.** There is no tool login, adult-only gate, guardian consent card, private guardian link, checkout or plan-reveal screen in this normal journey. Returning users with a saved local assessment or plan open their dashboard directly, including an honest reviewed-content availability state. Existing fitness goals, artwork, coaching cards, guided workout controls, timers, progress and navigation retain the approved design. Welcome/Home changed only their FitCoach link destination, referrer policy and prefetch behaviour.

### Running local services

| Service | Address |
| --- | --- |
| Atkind Play | http://localhost:3182/play |
| Normal device-only FitCoach | http://fitcoach.localhost:3184/ |
| Clearly labelled synthetic local test mode | http://fitcoach.localhost:3184/local-testing |
| Optional central account data settings | http://localhost:3182/account/data |
| Saved account FitCoach, after permission | http://localhost:3182/tools/fitcoach/account |
| Existing original CricBuddy v2 | http://localhost:4173 |

The existing `/tools/fitcoach` URL remains a generic redirect. It does not query a session/profile, and middleware skips Auth for that landing route. Welcome/Home link directly to the separate device origin with no referrer and no prefetch; they do not take the identifying account-cookie hop through an intermediate tool page.

`fitcoach.localhost` resolves to loopback in current Chromium browsers. The Node CLI HTTP client may not resolve this reserved hostname; use the browser for it. The device server binds only `127.0.0.1:3184` and accepts only the expected Host. It is not a hosted deployment or LAN service. The Atkind and CricBuddy Supabase stacks remain independent at API/DB ports 54321/54322 and 54421/54422 respectively.

```powershell
# Both existing local Supabase stacks must already be running.
npm.cmd run build
node scripts/start-fitcoach-preview.mjs
```

The npm `prebuild` step builds both device bundles. The preview starter starts the isolated device service if needed, then the compiled Atkind preview. It refuses to stop or overwrite an occupied Atkind process. Stop only the verified local Atkind process before rebuilding/restarting a preview. Device HTML is rebuilt with `node scripts/build-fitcoach-device.mjs`; the local device service reads the built files on requests. Logs/PIDs are in `.local/logs/fitcoach-preview*` and `.local/logs/fitcoach-device*`. The device service does not log requests, cookies, IP addresses or assessment bodies.

### Anonymous device data boundary

- `src/lib/fitcoach-device.ts` performs assessment validation, catalogue matching, scheduling, activity/recovery timers, completion, history, feedback and safety holds entirely in the browser. It has no HTTP, Supabase/Auth, AI, analytics, fingerprinting or geolocation dependencies.
- Artwork, approved fonts, CSS, JavaScript and the public reviewed catalogue are embedded in the device document. Its CSP uses a script hash and `connect-src 'none'`, blocks forms/workers/embedded objects, and permits only embedded images/fonts. Ordinary static document delivery still uses HTTP; no assessment or account identity is included in it. No request/access log is retained by this local service.
- The isolated hostname receives none of Atkind's host-only account cookies. It does not set cookies. The browser tests inspect actual request headers and verify that no cookies/referrer reach it, and that assessment and workout operations make no network requests after document delivery.
- No name, email, exact birth date, account ID, medical diagnosis, device ID or visitor ID is requested or retained by this planner. Coarse fitness preferences and actual local workout records stay in this browser. Local plan/session identifiers are object references, not cross-device/person identifiers, and are never uploaded as workout proof.
- Normal state uses `atkind-fitcoach-device-v1`; exercise-library QA uses the separate `atkind-fitcoach-library-test-v1`. Web Locks and fresh reads serialize tabs and preserve resumed timers/history. Synthetic state cannot populate the normal catalogue or history.
- Profile provides **Clear this device**. It clears only this planner's local state after confirmation; clearing data is explicitly not medical clearance. Browser-local records are controlled by the device user and are not server-authoritative records or proof for paid permissions/rewards.

### Age, content and medical safety

Every age band can complete the assessment without an identity check. Matching still requires age-specific reviewed programmes: goal, experience, sport, location, equipment, time and frequency are considered. No adult programme is substituted for a child. Under-5 content must be short caregiver-guided active play, without adult training goals or gym equipment. Physical setup/supervision confirmation is distinct from account identity or legal consent.

Warm-up, main activity, cool-down, minimum activity time, mandatory recovery, expiry, exercise order, explicit completion and recovery across replacement plans remain enforced. A pain/concern report stops training and remains held across reloads. Changing an assessment to “none” does not clear an existing safety hold. Failed storage writes cannot silently re-enable activity in the current app. Difficulty changes use only alternatives already approved within the same programme and assessment; no paid AI or invented doses are used.

**The normal reviewed catalogue is still empty.** It honestly reports unavailable content after saving non-identifying preferences locally. `/local-testing` now uses the downloaded draft exercise library, replacing the older wait-only fixtures. It contains no professional approval claims and never assigns drafts to real accounts. Source exercises and complete programme/dosage rules both need qualified review before publication; approving one exercise does not approve every generated combination.

### Optional central account saving

Anonymous planning does not require or silently initiate account registration. **Save to Atkind account** is an optional Profile action opening `/account/data`. Existing platform sessions are reused. A guest who explicitly requests account saving signs in at the platform; there is no tool-specific login. Fitness preferences remain on the isolated origin until the central settings page confirms an active permission for the exact same age band.

`platform_fitness_permissions`, owner RLS and service-only RPCs manage this account-data purpose. Adults explicitly enable saving once. Children require a current, child-specific verified guardian consent before their fitness assessment is accepted by account APIs. Guardian management lives only at `/account/data/guardian` and `/api/platform/fitness-consent`; legacy tool guardian URLs redirect there and tool consent APIs return Gone. No link or guardian verification is part of the device assessment/workout flow.

The optional transfer uses exact-origin/source/nonce-checked `postMessage`, initiated by the user's Save action. A mismatched adult account cannot receive a local child's profile. Permission is checked again immediately before upload and by the API before reading the assessment body. Only assessment preferences are transferred; device workout history/identifiers are not imported as authenticated completion records. A local medical hold is carried as a concern when saving, rather than silently converted to “no concerns”. The saved account view then opens directly using the existing session.

The existing authenticated SQL workout engine continues to own actual account records, clocks and completion. Account access requires fresh central permission on every request, alongside the existing age/safety/review guards. The `platform_fitness_operation` wrapper checks permission under the same database lock used for withdrawal, closing the request check/use race. Legacy FitCoach APIs also require central permission; their RPC signatures are retained with permission-first lock ordering. Consent expiry/withdrawal removes access and returns the tool to device-only planning. A verified age correction renews the platform permission band, revokes old permission and preserves any medical hold. Account-data export includes fitness records and platform permission/audit records, excluding private link hashes and verification evidence.

This permission covers account-based fitness processing. Existing platform Auth/policy operations remain separate; this local engineering implementation is not a legal-compliance certification or a replacement for an approved identity-verification process. The browser QA uses only newly created `@example.test` accounts and clearly labelled synthetic verification references; temporary staff roles/checks are removed. No real identity check or professional review is fabricated for a real user.

Local-only migrations added for this change are `20261206104024_platform_fitness_consent.sql`, `20261206112442_platform_fitness_age_lifecycle.sql`, `20261206113655_platform_fitness_atomic_access.sql` and `20261206113943_platform_fitness_legacy_lock_order.sql`. They were applied only to the Atkind Docker stack. No CricBuddy repository/database, membership ledger, AI grant, spending cap or provider configuration changed.

### Current verification

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
node scripts/verify-fitcoach-simple.mjs
```

The full suite and new device/platform tests pass. Browser evidence is in `evidence/fitcoach-simple/`: actual local email/PKCE Auth, account APIs, database records, cookie/referrer inspection, all age groups, 360/390/1440px views, a complete timed guided workout with pause/reload/resume, enforced recovery, completion/history/feedback, synthetic/normal isolation, explicit saving, mismatched-age rejection, synthetic guardian approval/withdrawal, persistent medical holds and real CricBuddy SSO. No browser API routing was mocked and no paid AI calls were made. Welcome/Home markup/artwork and the CricBuddy integration were compared against the approved pre-change sources.

No push, deployment or production database change is authorised or performed.

<details>
<summary>Historical account-only implementation notes (superseded journey; editorial schema reference retained)</summary>

The downloaded `Atkind_FitCoach_V2_Frontend.zip` was extracted into `.local/fitcoach-v2-package`. Its README was followed. The approved illustration is byte-for-byte identical (SHA-256 `b773a3db4f1bab9903e62ad51c55d9fc38e4c014b614c6d91438b552aa48debf`). The original `fitcoach-client.tsx` and old APIs remain for rollback. The visible route now uses `FitCoachV2Client`, preserving the existing verified Atkind session and the package's own Home link/navigation.

The user explicitly approved: **build the review workflow and keep unreviewed training unavailable**. No exercise, programme, reviewer qualification, guardian verification or medical clearance has been invented. There is no published content in the local catalogue. An adult can save an assessment and see the truthful unavailable state; a minor can begin age/consent onboarding. This is not a claim that a professionally reviewed exercise library has already been supplied.

## Local services

| Service | Address |
| --- | --- |
| Atkind Play and FitCoach | http://localhost:3182/tools/fitcoach |
| Original CricBuddy v2 | http://localhost:4173 |
| Atkind local Supabase API / PostgreSQL | 127.0.0.1:54321 / 54322 |
| Atkind local Studio / Mailpit | 127.0.0.1:54323 / 54324 |
| Independent CricBuddy API / PostgreSQL | 127.0.0.1:54421 / 54422 |

Atkind is served as a compiled **local preview**, using `npm.cmd run build` followed by `node scripts/start-fitcoach-preview.mjs`. This avoids the Next development badge overlapping the approved mobile navigation. It is not a deployment. The starter refuses hosted database URLs, occupied ports and enabled Atkind paid AI. Logs/PID are in `.local/logs/fitcoach-preview*`. Stop only the verified process listening on 3182 before rebuilding/restarting. The earlier CricBuddy development starter will also recognise an existing listener; it does not need to be run again to test FitCoach.

Supabase migrations `20261206093431` through `20261206102440` are applied only to the Atkind local stack. Root migration files are copied to `.local/stacks/atkind/supabase/migrations/` before running the pinned CLI with `migration up --workdir .local/stacks/atkind`. Never add `--remote`, reset a database, or target either hosted project for this work. CricBuddy's repository, database, deployment configuration and AI spending ledger are unchanged.

## Data and authorization

- `/api/v1/fitcoach/personal` verifies Supabase Auth on the server, rejects anonymous accounts, accepts no client user ID and validates strict input schemas and same-origin mutations. Responses are private/no-store. No client secret or service key is introduced.
- All new tables use RLS. Users can only read their own profile, plans, workouts and sessions; client writes and all editorial/consent RPC execution are revoked. Mutations are server-only invoker functions using the service role. Private Auth table access is not granted: identity comes from `verifiedUser()` and existing FK constraints.
- Each account is serialized with a database advisory lock. Plans have immutable reviewed-library references and assessment snapshots; older plans and completed sessions remain stored. A replacement plan cannot reset recovery from a previous programme. Existing legacy FitCoach API writes cannot bypass youth or safety holds.
- Account age claims, if present in **server-controlled** `app_metadata.age_group`, take precedence. User-editable metadata is never authorization. The first saved FitCoach age band is bound to the account; subsequent corrections require verified staff evidence. This coarse age declaration is not itself legal identity verification. If an authoritative account age claim exists, correct that source through its approved process as well; the FitCoach correction does not override it.
- For youth, only the age band is stored before consent. No diagnosis or exact birthday is collected. The private guardian link uses a random 256-bit fragment token; only its hash is stored. Pending links expire after 24 hours; consent expires after 180 days or when its independently verified guardian check expires. A distinct signed-in adult needs a staff-verified **child-specific** identity/parental-authority reference and explicit consent. Guardian withdrawal stops active training. Youth starts/resumes also require a supervision confirmation. Under-5 published content must be short caregiver-guided play without gym equipment/adult training goals.
- Reporting a concern/uncertainty or pain holds training and stops active sessions. Selecting pain in feedback immediately records a concern, even before the difficulty feedback is saved. A self-reported “none” cannot clear a hold. An offline concern is queued locally under a per-account opaque key and retried before returning a fresh snapshot; failed reports disable training in that browser. Clearance requires appropriately qualified review evidence and a new assessment. Nothing claims emergency diagnosis or automated medical clearance.
- The existing private account data export includes the assessment, plans, sessions and scoped consent records, excluding token hashes and verification evidence references. Child data has FK deletion cascades; guardian deletion removes usable consent identity and event actor references. Account deletion still follows Atkind's existing operations workflow.

## Rules engine and reviewed exercise library

`src/lib/fitcoach-rules.ts` defines the accepted assessment and complete programme schema. The engine matches age, goal, experience, sport, equipment subset, location, time and frequency against **published, actively reviewed** programme versions. It never generates arbitrary exercise doses or substitutes adult content for children. The approved time/frequency can be shorter/lower than the available maximum; the returned plan shows the actual reviewed values.

A programme includes week phases, actual training offsets/recovery days, minimum recovery between workouts, warm-up/main/cool-down, technique, dosage, minimum activity time, mandatory and optional recovery, supervision and safety instructions. Difficulty alternatives must all be reviewed in advance and ordered from easiest to hardest. No demonstration URLs are accepted in this version: reviewed technique text is used until rights-cleared trusted media support is approved. No generic exercise prescription is seeded as a pretend professional review.

The initial difficulty is the easiest reviewed alternative. Two consecutive `easy` feedback records from the same reviewed programme and assessment can advance future, unstarted workouts by one reviewed alternative; `hard` reduces them by one where available; `right` preserves the reviewed programming. `pain` holds future training. It never changes completed/started workouts or invents a heavier dose. Real dates/statuses drive the schedule; elapsed weeks are labelled “Time elapsed”, not completed. A phase is completed only when its scheduled sessions were actually completed.

Session start is idempotent. Ownership, today's schedule, current plan, reviewer status, consent, safety, expiry, one-active-session constraints, exercise order, minimum durations and required recovery are checked on the server. Clocks are persisted; pauses do not consume activity/rest time. A skipped mandatory rest or premature completion is rejected. Each exercise requires explicit completion; a running timer never advances or completes a workout automatically. Unattended sessions expire after six hours; recorded running time is conservatively capped at twice the reviewed session length. Progress counts completed sessions and confirmed exercises only, without calories or inferred fitness scores. Completed feedback prompts survive reload.

## Editorial and guardian workflow

The local-only CLI requires an **existing authorised** `admin` or `coach` staff account and private JSON input. It never grants itself a role or pretends to be a fitness professional:

```powershell
node scripts/fitcoach-review.mts list --actor <staff-user-uuid>
node scripts/fitcoach-review.mts draft --actor <staff-user-uuid> --file <private-programme-json>
node scripts/fitcoach-review.mts reviewer --actor <staff-user-uuid> --file <private-reviewer-json>
node scripts/fitcoach-review.mts publish --actor <staff-user-uuid> --file <private-approval-json>
```

`draft` input is the exact `libraryEntry` schema in `src/lib/fitcoach-rules.ts`; no status/review fields are accepted. `reviewer` input is `{name, qualification, evidence}` from real qualification verification. `publish` input is `{libraryId, reviewerId, reviewReference, rightsReference, reviewedAt}` with actual completed review and content-use permission references. The CLI revalidates the full draft before publication. Published/retired versions cannot be edited; corrections require a new draft/version. A retired version is no longer eligible for starts or further exercise completion, while its history stays readable.

Other actions use the same command form:

| Action | Private JSON input | Effect |
| --- | --- | --- |
| `guardian-check` | `{userId, childId, evidence, expiresAt}` | Record a real, child-specific adult identity and parental-authority verification; expires within one year. No identity documents go into FitCoach. |
| `clearance` | `{userId, reviewerId, evidence}` | Record qualified clearance, remove the safety hold and require a new assessment; never substitutes for a clinician where clinical clearance is needed. |
| `age-correction` | `{userId, ageGroup, evidence}` | Audited correction; stops if there is an active session, invalidates the current assessment/plan/consent, preserves history and any safety hold. |
| `retire` | `{libraryId}` | Retire a programme while retaining its historical version. |

Human review must cover exact content, age-specific suitability, progression, recovery, supervision, contraindications, language and usage rights. Staff must verify qualifications and evidence; a filled metadata field alone is not proof. Production legal/safeguarding approval, a verified identity-provider process, and qualified professional content review remain separate from these local engineering checks.

Reference guidance consulted: [CDC age-group activity guidance](https://www.cdc.gov/physical-activity-basics/guidelines/index.html), [NHS under-5 activity guidance](https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-children-under-five-years/) and [India's DPDP Rules publication](https://www.meity.gov.in/). These sources were not labelled as review of a custom Atkind programme.

## Verification and its limits

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
$env:FITCOACH_REAL_DB='1'
node --test tests/fitcoach-v2.test.mjs
Remove-Item Env:FITCOACH_REAL_DB
node scripts/verify-fitcoach-v2.mjs
```

The real database tests execute as the API service role inside always-rolled-back Docker PostgreSQL transactions. Test-only content/reviewer fixtures are never committed or visible to the application. They cover matching, timing, ownership, sequence, mandatory recovery, pause/resume, completion, feedback adaptation, safety/pain, guardian consent/withdrawal, publication/version guards, RLS and staff-only corrections. PGlite repeats these invariants independently in a fresh schema.

Browser tests use real local email/PKCE Auth, Mailpit, the actual HTTP endpoints and database, without intercepted/mocked routes. Screenshots/report are in `evidence/fitcoach-v2/`. They cover 360/390/1440px, assessment controls/reload, accurate empty states/progress, account isolation, under-5 consent gates, unverified/self-consent rejection, persistent and offline safety holds, account export, Home navigation and a real regression through CricBuddy SSO. Baseline hashes prove the approved Welcome/Home/global shell/CricBuddy integration files were not changed. The original package artwork hash is also checked.

**No full user workout has been run in the real browser**, because publishing a test fixture as a professionally reviewed programme would violate the approved gate. Guided-workout timing/history/feedback are verified on real PostgreSQL; end-to-end exercise UI delivery with a genuine published programme must be repeated after a professional supplies and approves that content. No paid AI calls, pushes, deployments or production database changes are part of this work.

</details>
