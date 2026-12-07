# Original Next.js CricBuddy — development integration

The actual independent development repository is `.local/cricbuddy-next`, copied from the current working tree at `D:\cricbuddy\cricbuddy`. This folder contains review/recovery artifacts, not an embedded Atkind application.

`original-next-development.patch` includes only the native SSO adapter, session guards, requested Home link, local unknown-age handling, local cookie isolation and paid-AI pause. `source-manifest.json` records the exact source hashes used. It intentionally excludes credentials, production data and original assets/source files that were not modified.

Apply only to a disposable development copy matching the manifest; never apply blindly to the production-configured original checkout. Its two SQL files are for an empty **local development** database. The schema-only baseline already includes the production phase changes; do not replay the original incremental phase migrations over it.

See [the verified checkpoint](../../docs/CRICBUDDY-LOCAL-CHECKPOINT.md) for start commands, ports, private credential locations, local email login and completed real browser/database verification. Both local stacks and applications are running. The older PWA patch in the sibling `cricbuddy` folder is unrelated to this original app.
