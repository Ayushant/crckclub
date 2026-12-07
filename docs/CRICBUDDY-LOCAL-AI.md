# Controlled local CricBuddy AI testing

**Provider correction:** OpenRouter brain/transcription and Inworld Aarav speech are now working and verified. [Use the current provider runbook](CRICBUDDY-PROVIDERS-LOCAL.md) for live results, remaining budget and expiry. Direct Gemini is disabled. Gemini results and setup below are retained history.

The approved React app (`Ayushant/cricket`, `34f2917362dd29895ac6e127c1063523739bd03b`) retains its original coaching, microphone, speech playback, artwork and animations. Enter through Atkind Play Home at `http://localhost:3182`; CricBuddy runs on `http://localhost:4173`. Secure SSO and the independent local databases remain required.

## Enabled scope

Only explicitly enrolled **real local Atkind Auth users** may invoke AI. The two existing non-test development accounts were enrolled for 24 hours. An authenticated account without a grant can still use the dashboard, but cannot spend provider credits. Automated verification grants are removed afterward.

This is a distinct, finite **local testing allowance**, not a demo wallet, paid membership, checkout, or production AI enablement. Atkind's membership ledger, production AI flag and payment flags are unchanged. Browser player state cannot grant access. Every paid request verifies the current Atkind source session and the mapped native Supabase user; exact Origin is required. Atkind logout revokes access.

The existing server-side Gemini credential was reused from the older local CricBuddy configuration. It was validated with the model-list endpoint before generation. The private copy is `.local/private/cricbuddy-ai.local.env`, ignored by Git and loaded only by the native local Node process. No key is sent to the browser. No OpenRouter or Inworld credential was found; automatic provider fallback is disabled for controlled testing.

Original Gemini models/voice:

| Capability | Model | Voice |
| --- | --- | --- |
| Coaching | `gemini-3.5-flash-lite` | — |
| Transcription | `gemini-3.5-transcribe` | — |
| Speech | `gemini-3.8-flash-tts` | Original `Puck` speaker and pronunciation/style directions |

## Safeguards and accounting

- $2 **cumulative** reservation budget, $1 per UTC day globally, $0.50 per user per UTC day. The cumulative budget never resets on restart, re-enrollment or renewal.
- Atomic database reservation **before every provider attempt**, including coaching retries. Coaching/transcription reserve $0.01 each; speech reserves $0.05. Failed requests, timeouts and disconnected responses retain their reservation because a provider may have processed them.
- Per-user daily ceilings: 20 coaching attempts, 10 transcriptions, 20 speech attempts, also bounded by the approved app's existing 50/60/100 native daily quotas. Retries consume another attempt and another reservation.
- Six provider attempts per minute per user; one active request per user and two globally. Leases persist for five minutes after a process crash; associated reservations remain spent permanently. Coaching gets at most one retry.
- Server-selected models, bounded context and uploads, 350 coaching output tokens, 512 transcription output tokens, 2,048 speech output tokens, and provider timeouts. Audio token preflight rejects oversized-duration recordings before transcription generation; the original browser recorder stops at 20 seconds.
- Test policy and individual grants expire after 24 hours. The pricing policy additionally expires before January 1, 2027; a renewal cannot extend that date.
- Immediate database kill switch; unavailable usage storage fails closed. If measured token estimates exceed the conservative reservation, the policy disables itself.
- Runtime refuses this mode on Vercel, in production mode, on a public listen host, with hosted database URLs, or with an unapproved provider configured.

`public.cricbuddy_local_ai_calls` records the native user ID, verified source subject, capability/model, timestamps, outcome, provider status, input/output/thought tokens, conservative reservation and estimated cost. It stores no keys, prompts, transcripts or generated speech. Tables have RLS and no browser-role privileges. RPCs are security invoker and service-role-only; source/native identity validation remains in the SSO server. Existing native quota counters are updated atomically with reservations. The finish operation never refunds a reservation.

Reservations deliberately overestimate expected costs and are the enforcement measure, **not a provider invoice**. Estimated cost uses published paid-tier rates even if the key is on a free tier; speech uses the higher announced January rate. This application cannot constrain other software using the same existing key. For account-wide isolation, optionally create a dedicated Gemini project/key with provider-enforced spending limits/quotas and replace only `GEMINI_API_KEY` in the private file. Do not paste keys into chat. Provider budget alerts alone should not be treated as hard limits.

Pricing/reference verification: [Gemini pricing](https://aistudio.google.com/docs/pricing), [speech generation](https://aistudio.google.com/docs/speech-generation), [token counting](https://aistudio.google.com/docs/tokens). No provider account, billing configuration or production database was changed.

## Local operation

Start Docker Desktop, then:

```powershell
node scripts/start-cricbuddy-development.mjs
node scripts/configure-cricbuddy-local-ai.mjs status
```

Disable immediately, without restarting either app:

```powershell
node scripts/configure-cricbuddy-local-ai.mjs disable
```

Explicitly renew the 24-hour local policy (never resets accumulated spend), or enroll an additional real local user:

```powershell
node scripts/configure-cricbuddy-local-ai.mjs enable
node scripts/configure-cricbuddy-local-ai.mjs enroll <local-Atkind-Auth-user-UUID>
```

Enrollment checks that the UUID exists in the **local** Atkind Auth database. No registration or wallet changes are necessary in CricBuddy. Refresh the CricBuddy page after changing a grant. Local email links are captured in `http://127.0.0.1:54324`; follow the link in the same browser that requested it.

All CLI commands are pinned to the two local Docker database containers. No hosted project reference is accepted. Local database migrations `20261206065319_cricbuddy_controlled_ai.sql` and `20261206070328_cricbuddy_local_ai_service_scope.sql` are additive; older player data was preserved. `docs/CRICBUDDY-V2-LOCAL.md` documents the underlying SSO and ports.

## Verification

`node scripts/verify-cricbuddy-local-ai.mjs` exercises the actual original UI, actual email/PKCE/SSO, real Gemini coaching and speech, and microphone recording/transcription using a short offline Windows speech fixture rather than the user's microphone. It consumes the same finite budget and never skips the server controls. The fixture is `.local/ai-test/microphone.wav`; verification-only grants are removed at completion. Results and original UI screenshots are under `evidence/cricbuddy-local-ai/`.

Use `node scripts/check-cricbuddy-local-state.mjs` for container isolation, RLS/RPC permissions and budget checks. Original UI/provider tests remain available in the independent native checkout. No code was pushed or deployed.

Verified on December 6, 2026: **30 live AI/security checks, 45 real SSO/database checks and 58 native tests passed**. Real generated speech played through the original UI; an offline microphone fixture was recorded by the original browser controls, transcribed, answered and spoken back. The real per-call audit includes provider token usage. Local Supabase security advisors reported no issues. The preservation manifest still verifies 49 unchanged public assets and all four embedded artwork collections. No Atkind screen source was changed for AI enablement.
