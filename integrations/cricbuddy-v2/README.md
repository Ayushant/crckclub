# Approved CricBuddy v2 integration

Current speech model is the owner-approved **`inworld-tts-2-flash` with Aarav**. Real English/Hindi streaming playback passed, with no changes to the approved UI, OpenRouter brain/STT routes, SSO, historical usage, spending caps or expiry. See the [current provider runbook](../../docs/CRICBUDDY-PROVIDERS-LOCAL.md) for Flash evidence and the remaining daily allowance.

Base: `https://github.com/Ayushant/cricket`, exact commit `34f2917362dd29895ac6e127c1063523739bd03b`.

The independent active repository is `.local/cricbuddy-v2`, branch `atkind-sso-local`. `approved-v2-sso.patch` contains its local authentication/data changes, controlled local AI safeguards and additive development migrations. `source-manifest.json` verifies the approved base, 49 unchanged public assets and four unchanged embedded artwork collections. No credentials or user rows are included.

The patch preserves the existing app and adds real native Auth, owner-bound database persistence and finite server-governed local AI test grants. Production AI remains disabled. It does not authorize a production migration, push or deployment. Review/apply only against the exact approved source in an isolated development checkout.

See [the active local runbook](../../docs/CRICBUDDY-V2-LOCAL.md) for ports, login, restart commands, security/data boundaries and real integration evidence. The sibling `cricbuddy-next` artifacts describe the older app and are retained for history.

See [controlled local AI testing](../../docs/CRICBUDDY-LOCAL-AI.md) for provider setup, usage accounting, budgets, expiry and the immediate kill switch. Live verification passed 30 AI/security checks and 45 SSO/database checks; the original native suite plus safeguard regression passed all 58 tests.

**Approved provider correction:** [OpenRouter/Inworld runbook](../../docs/CRICBUDDY-PROVIDERS-LOCAL.md) supersedes the direct-Gemini test configuration. Passed: 65 native tests, 45 real SSO checks, 19 installed-database guard checks and 24 live OpenRouter/Inworld checks. The microphone conversation, Roman Hinglish/Hindi support and actual outgoing endpoints were verified. The earlier 30 live checks above describe the historical Gemini configuration only.
