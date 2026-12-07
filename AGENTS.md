<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Canonical local development

Use `npm run dev` from this checkout; see `docs/LOCAL-DEVELOPMENT.md`.
Atkind's only development entry is localhost:3000. FitCoach uses the shared
`src/app/tools/fitcoach` source and the isolated watch server at
fitcoach.localhost:3184; CricBuddy's independent checkout is `.local/cricbuddy-v2`
at localhost:4173. Do not start discovery/candidate apps or port-3182 previews.
FitCoach automatically rebuilds and reloads; edit the actual shared source,
including its scoped artwork adapters, rather than generated `.local` HTML.
Never reset/seed local databases or rotate SSO identity keys for a UI change.
