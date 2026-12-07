# Approved OpenRouter and Inworld provider correction

**Latest owner-approved speech model: `inworld-tts-2-flash`, Aarav.** The switch is active and verified with real English/Hindi streaming playback through authenticated SSO. Passed: 65 native tests, 21 installed-database guards and six focused live Flash checks. Brain and transcription remain on their approved OpenRouter models. The earlier full-journey measurements below used the previous TTS-2 model and remain historical evidence.

Flash's current on-demand estimate is $15/million characters. It has no steering support, so unsupported delivery fields and bracketed spoken directions were removed; Hindi pronunciation handling and the original MP3 streaming player remain. See [Inworld model capabilities](https://docs.inworld.ai/tts/tts-models.md) and [pricing](https://inworld.ai/pricing).

The two real Flash samples processed 100 English and 80 Hindi UTF-16 characters: first provider audio 1,662 ms / 359 ms; full streams 2,111 ms / 642 ms; estimated costs $0.001500 / $0.001200. Both actually played through the original streaming helper. Total estimated Flash test cost was $0.002700; conservative reservations added $0.10. Historical usage/costs were not rewritten. Cumulative/today reserved is now **$0.96**, leaving **$0.04** of today's $1 reservation cap, below the $0.05 needed for another attempt. Caps and the December 7, 07:00 UTC expiry remain unchanged. Daily reset remains 00:00 UTC (05:30 IST).

Flash evidence: `evidence/cricbuddy-inworld-flash/result.json`. Additive local migration: `20261206090619_cricbuddy_inworld_flash.sql`; the database rejects the superseded TTS-2 model for new calls. No production migration, push or deployment.

The approved React CricBuddy v2 source remains `Ayushant/cricket` at `34f2917362dd29895ac6e127c1063523739bd03b`. Atkind Welcome/Home, CricBuddy artwork/styles, the coaching prompt, original conversation memory, pronunciation directions and streaming player are preserved. Both Supabase databases and Auth services remain independent and local.

## Activation status

**Working and verified locally on December 6, 2026.** Both supplied credentials were validated, Aarav was confirmed available, and the original microphone → OpenRouter transcription → OpenRouter GPT-4.1 coaching → Inworld Aarav speech flow passed. Roman Hinglish coaching and Hindi speech also passed. Node's actual outgoing HTTP diagnostics confirmed only the approved OpenRouter and Inworld endpoints for all eight provider attempts.

The OpenRouter key was recovered from `C:\Users\theay\CRIC-NOVA\.env.local` and copied alone to the owner's requested `C:\Users\theay\crckclub.local\private\cricbuddy-providers.local.env`; the source and other settings were preserved. The owner then supplied the Inworld credential there. No key was printed, committed or included in the evidence.

The old Gemini test policy was disabled before editing. The local launcher uses the owner's requested `C:\Users\theay\crckclub.local\private\cricbuddy-providers.local.env`, outside both repositories. `scripts/cricbuddy-provider-file.mjs` selects that path when it exists and otherwise retains the older ignored `.local/private` template as a fallback file location. It does not load the old Gemini credential file. Existing Gemini accounting remains historical evidence, not verification of the corrected providers. Do not interpret the older `evidence/cricbuddy-local-ai/` results as OpenRouter/Inworld results.

Both keys are configured in the requested private file. This is the variable template for reference; the real values remain private:

```dotenv
CRICBUDDY_LOCAL_AI_ENABLED=true
OPENROUTER_API_KEY=
INWORLD_API_KEY=
INWORLD_VOICE_ID=Aarav
```

For future credential rotation, use [OpenRouter Keys](https://openrouter.ai/keys) and the workspace API Keys area at [Inworld Platform](https://platform.inworld.ai). Inworld expects the complete copied Base64 Basic credential as-is, without encoding it again. The configuration command validates the approved model prices and selected voice through non-generation endpoints and activates only within the existing expiry. No new provider/model or substitute voice is selected automatically.

## Exact routes and current pricing

Verified against the providers' public catalogs/documentation on December 6, 2026:

| Service | API/model | Endpoint | Accounting rate |
| --- | --- | --- | --- |
| Brain | OpenRouter `openai/gpt-4.1` | `POST https://openrouter.ai/api/v1/chat/completions` | $2 input / $8 output per million tokens; cached input $0.50/million |
| Transcription | OpenRouter `google/gemini-3.5-transcribe` | `POST https://openrouter.ai/api/v1/audio/transcriptions` | $2 input / $12 output per million tokens; `usage.cost` retained when supplied |
| Speech | Inworld `inworld-tts-2-flash`, approved Aarav voice | `POST https://api.inworld.ai/tts/v1/voice:stream` | Conservative on-demand $15/million UTF-16 characters |

Sources: [OpenRouter model catalog](https://openrouter.ai/api/v1/models), [separate transcription catalog](https://openrouter.ai/api/v1/models?output_modalities=transcription), [transcription contract](https://openrouter.ai/blog/tutorials/transcription-on-openrouter/), [Inworld streaming contract](https://docs.inworld.ai/api-reference/ttsAPI/texttospeech/synthesize-speech-stream.md), [Inworld pricing](https://inworld.ai/pricing).

OpenRouter transcription takes JSON `input_audio: { data, format }`; the original browser already converts recorded audio to 16 kHz mono PCM WAV. The server now validates the actual WAV format and duration locally rather than calling Gemini for token preflight. Recordings are bounded to the original 20-second capture with 0.5-second encoding tolerance. The STT endpoint does not expose an output-token ceiling; duration, upload limits, conservative reservations and its reported charge provide the safeguards.

Hindi transcripts requiring Roman transliteration continue through the **same approved GPT-4.1 model on OpenRouter**, with a separate reservation and audit record. Coaching rewrites and repeated-answer retries also remain on GPT-4.1; at most two provider attempts are allowed in one request. No GPT-mini, direct Google, direct OpenAI, OpenRouter speech or alternate Inworld model is used.

Inworld Flash keeps Aarav and English/Hindi locale handling. It uses provider-default delivery without unsupported steering tags. The adapter uses the current documented camelCase API fields and decodes NDJSON incrementally into the original MP3 streaming player. Character usage is accumulated across stream messages because later messages can report zero. Stream interruption is recorded as failure; delivered audio and charged text are not refunded. Authenticated browser speech recognition is disabled so it cannot silently route transcription outside the approved server path. Prerecorded original greetings remain unchanged. Reopen CricBuddy after the model switch to clear the previous page's in-memory speech replay cache.

## Preserved controls and accounting

The database migration `20261206073511_cricbuddy_approved_providers.sql` is additive and was applied only to local CricBuddy PostgreSQL on port 54422. It preserves every existing call, reservation, native quota counter, test grant, policy expiry and spending cap. Historical Gemini rows are labelled as historical Gemini traffic. The old six-argument reservation RPC was replaced with a service-only RPC that validates the approved provider/model/endpoint tuple.

- Caps remain **$2 lifetime, $1/global UTC day, $0.50/user UTC day**. Restarts, activation and model correction do not reset them.
- Each actual provider attempt reserves **$0.05** before dispatch. This covers GPT-4.1's bounded context/output and keeps transcription/voice conservative. Rewrites and transliterations reserve separately. Denied requests make no provider call; failures retain reservations.
- Original local daily ceilings remain 20 brain, 10 transcription and 20 speech attempts, additionally constrained by the original native 50/60/100 limits and the smaller financial allowance.
- Six attempts/minute/user, one active request/user, two globally; five-minute crash leases; one retry/normalization maximum.
- Exact-origin checks, current verified source/native SSO identities, finite explicit local grants, expiry and immediate database kill switch remain required.
- Usage storage failure denies dispatch. Unexpected recorded cost above the reservation disables the policy.
- Every request records provider, requested model, actual response model where supplied, endpoint, provider request receipt, input/output/cache tokens or submitted speech characters, latency, first-audio latency, estimate and reported OpenRouter charge. No keys, prompts or transcripts enter the usage ledger.

`[ai-network]` diagnostics observe actual Node/Undici outgoing HTTP requests and record only method, endpoint and reservation ID. `[ai-provider]` records the corresponding redacted receipt and timing. Headers, query strings and request bodies are never logged. The live verification correlates actual outgoing requests to the per-user ledger and rejects any non-approved endpoint.

## Verification and operations

Passed: **65 native tests, 45 real SSO/database checks, 19 installed PostgreSQL guard checks, and 24 live OpenRouter/Inworld integration checks**. The live run used real local email/PKCE sign-in, actual independent native Auth/user data and real paid provider responses. An offline Windows speech fixture went through the original browser microphone recorder; the user's microphone was not used. No provider response was mocked in the live check.

Measured successful interactions (provider processing times exclude local SSO/database overhead and the deliberate rate-limit waits):

| Interaction | Provider attempts | Processing total | Inworld first audio | Estimated cost |
| --- | --- | --- | --- | --- |
| English typed coaching + speech, including one GPT-4.1 format rewrite | 3 | 5.709 s | 418 ms | $0.011070 |
| English microphone → transcription → coaching → speech | 3 | 9.575 s | 453 ms | $0.011079 |
| Roman Hinglish coaching + Hindi speech | 2 | 5.277 s | 405 ms | $0.011171 |

The microphone interaction used 4.2 seconds of audio: STT 106 input/12 output tokens in 4.292 s ($0.000356 reported by OpenRouter); coaching 1,350 input/56 output tokens in 2.306 s ($0.003148 reported); Inworld 303 submitted characters, first audio 453 ms/full stream 2.977 s ($0.007575 estimated at on-demand pricing). The original renderer, avatar animation, microphone, automatic playback and replay remained intact.

All eight provider attempts succeeded. OpenRouter reported $0.010620 combined cost; Inworld's conservative character estimate was $0.022700, for **$0.033320 estimated total**. The test reserved $0.40, added to the existing $0.46: **$0.86 remains reserved cumulatively and for today's UTC budget**. No reservation was reset or refunded. Only $0.14 of today's $1 reservation allowance remains; a complete new voice turn requires at least three $0.05 reservations and may be denied until the next UTC day. The global policy still expires December 7 at 07:00 UTC (12:30 IST); the daily reset is 00:00 UTC (05:30 IST). Caps were not increased.

After a later restart, start Docker Desktop and use the launcher. For future credential rotation, validate the new keys and reload only the verified native process:

```powershell
node scripts/configure-cricbuddy-local-ai.mjs enable
node scripts/start-cricbuddy-development.mjs
node scripts/verify-cricbuddy-local-ai.mjs
```

The launcher does not kill an occupied port; restart only the verified owning native process so new credentials are loaded. `enable` validates credentials/model prices and voice availability, preserves the existing expiry and all spending, and refuses expired policy activation.

The successful live report is `evidence/cricbuddy-provider-correction/result.json`, including actual outgoing endpoint evidence and latency/usage/estimated cost by conversation turn, ordered by the database's creation timestamp. Screenshots and real generated English/Hinglish speech are in the same evidence folder. Re-running the live check consumes the same remaining budget; the independent guard suite rolls all synthetic attempts back.

Additional checks:

```powershell
node scripts/verify-cricbuddy-provider-guards.mjs
node scripts/check-cricbuddy-local-state.mjs
node scripts/configure-cricbuddy-local-ai.mjs status
```

Emergency disable:

```powershell
node scripts/configure-cricbuddy-local-ai.mjs disable
```

All financial guard tests use rolled-back local transactions; no synthetic spending is committed. Provider estimates are not invoices. These application caps cannot govern unrelated software using the same provider key. No production database, hosted environment variable, deployment or provider billing setting was changed. Nothing was pushed or deployed.
