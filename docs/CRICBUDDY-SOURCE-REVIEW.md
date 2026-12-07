# CricBuddy source selection — owner-approved

**Owner approval received:** integrate `Ayushant/cricket` at exact commit `34f2917362dd29895ac6e127c1063523739bd03b`. That approved React app is now active on port 4173 with real local SSO and authenticated database persistence. See [the active runbook and verification](CRICBUDDY-V2-LOCAL.md). The investigation below is retained as the evidence used for the approval; its former pause/confirmation statements are historical.

Reviewed 6 December 2026. Integration development is stopped. No application source, existing integration, Atkind Welcome/Home screen, database or deployment was replaced or changed during this investigation. Existing work remains available.

## Finding

The application currently at `http://localhost:4173/home` comes from the older Next.js working tree at `D:\cricbuddy\cricbuddy`. It is not the latest CricBuddy design. Successful SSO verification established the connection to that older application; it did not establish that it was the approved product version. Selecting it without comparing the other repositories was incorrect.

The strongest current candidate is **`Ayushant/cricket`, branch `main`, commit `34f2917362dd29895ac6e127c1063523739bd03b`** (2 December 2026, 23:42 IST). It incorporates the existing premium v2 design and later coaching/voice fixes. Its public dashboard JavaScript and stylesheet match the existing public CricBuddy deployment after normalizing Windows CRLF line endings.

**The owner must confirm the screenshots before any replacement or further SSO implementation.** Newer commit timestamps alone are not treated as approval.

## Source and branch inventory

Read-only inventory covered `C:\Users\theay`, `D:\`, and additional development roots `C:\Projects`, `C:\tmp`, `C:\xaction`, `C:\Data Science`, `C:\python1` and `C:\inetpub`. It visited 43,984 directories with no access-denied results. Dependency caches, Git object folders, generated Next output, system folders and directory links were excluded. This is an inventory of accessible development locations, not a claim to have examined every operating-system/cache file or inaccessible remote account.

| Existing location / repository | Version / branches | Assessment |
| --- | --- | --- |
| `D:\cricbuddy\cricbuddy` | `master`, `b09cb3f` initial Next scaffold; substantial uncommitted/untracked application files | Older dark stadium UI. Source used for the current port-4173 development copy. No remote configured. |
| `D:\cricbuddy` | No Git repo; package contains only the `msedge-tts` dependency; partial/empty source directories beside the nested app | Not a separate complete newer application. |
| `C:\Users\theay\Downloads\CricBuddy-Dev` | Clean `main` at `2d2d08d`; remote `Ayushant/cricket`; saved remote branches `main`, `atkbranch` | Earlier React/esbuild PWA before premium redesign. |
| `C:\Users\theay\Downloads\cricket` | Clean `redesign/screen-1` at `1ccec16`; local `main` at `2d2d08d`; remotes `origin/main`, `origin/atkbranch`, `newrepo/main` | Existing premium five-screen redesign. `newrepo` points to `atharvskk/cricbuddy-v2`. This is the local design source, not a recreation. |
| `C:\Users\theay\Downloads\cricket-main\cricket-main` and `cricket-main.zip` | Extracted/archive source without Git history | Earlier PWA source; predates the premium design. |
| `C:\Users\theay\crckclub\.local\cricbuddy` | `main` / `origin/main` at `34f2917`; `origin/atkbranch` at `f5bfbf9`; earlier local SSO edits present | Latest PWA lineage, but this particular working tree contains previous integration changes. Preserved, not used as the unchanged screenshot reference. |
| `C:\Users\theay\crckclub\.local\cricbuddy-next` | Independent development repo without a commit baseline | Older Next.js copy with working local SSO, currently running on port 4173. Preserved. |
| `C:\Users\theay\AppData\Local\Temp\cricbuddy-account-backup-gnxsjsy6` | Three-file account snapshot: `app.js`, `style.css`, interaction test, dated 2 December around 00:43 IST | Partial design backup, not a complete runnable repository. |
| `C:\Users\theay\AppData\Local\Temp\cricbuddy-phase2-db` | Development database artifact | Not a separate application source. |
| GitHub `atharvskk/cricbuddy-v2` | One current remote branch, `main` at `1ccec16` | Premium design baseline. |
| GitHub `Ayushant/cricket` | Current remote branches `main` at `34f2917` and `atkbranch` at `f5bfbf9` | Latest checked development line; includes the v2 design and later fixes. |

Other cricket applications were found at `C:\Users\theay\CRIC-NOVA`, `CRIC-NOVA-LAUNCH`, `CRIC-NOVA-TUTOR`, `C:\Projects\CRIC-NOVA`, plus downloaded CRIC-NOVA install/source packages. These have distinct CRIC-NOVA branding and older development histories; they are not silently substituted for CricBuddy. Related Git metadata was inventoried separately. Other unrelated Git repositories and editor snapshots were excluded from the CricBuddy selection.

The newly created investigation checkouts are `.local/cricbuddy-discovery/cricbuddy-v2` at `1ccec16` and `.local/cricbuddy-discovery/cricket-latest` at `34f2917`. Both have clean source working trees after building their generated bundles. Neither contains copied environment files or credentials.

## Development history linking the candidates

| Date (IST) | Commit | Existing development change |
| --- | --- | --- |
| 29 November | `b09cb3f` | Next.js scaffold in the older D: repository; later uncommitted native pages remain there. |
| 1 December, 12:25 | `2d2d08d` | Google sign-in provider discovery in the earlier PWA. |
| 2 December, 00:47 | `1ccec16` | “Complete premium CricBuddy redesign of all five screens” in `atharvskk/cricbuddy-v2` and local `redesign/screen-1`. |
| 2 December, 14:51 | `40a7caf` | “Merge CricBuddy v2 redesign and preserve sign-in access” in `Ayushant/cricket`. `docs/V2-MERGE.md` records the source commit, five screens, guest flow, account stats and preservation of email sign-in. |
| 2 December, 15:06–23:42 | `c8401a4` through `34f2917` | Live-coaching format/context fixes, provider-budget diagnostics, Inworld streaming, Hindi pronunciation and stable Aarav voice selection. |

The v2 artwork source explicitly identifies it as cropped from a user-approved concept. That is supporting provenance, not a substitute for confirmation in this conversation.

## Available deployment and limits of verification

The documented deployment **`https://cricbuddy-ayushants-projects.vercel.app`** is publicly reachable (HTTP 200). Its HTML reported Last-Modified 3 December 2026. The public `app.js` and `style.css` match the normalized source of `Ayushant/cricket` at `34f2917`:

- `app.js`: SHA-256 `f75eb555991b447c11c857d07ed638c8c03fcfa82175ad68092bd1be2acbc337`.
- `style.css`: SHA-256 `5abe13f3f2886014f057480f3fbcaa112540009db48187f73c11fb189b5470a2`.

The independently generated `main.js` bundle has a different hash. Therefore this review does not claim a byte-identical build or a verified backend deployment commit. No production API/provider behavior or database binding was tested. The earlier confirmation that `gkbguppnmdeyrwvdchuv` belongs to the D: Next.js app must not be treated as proof that it belongs to this newer PWA.

Connected Vercel tools and the installed CLI expose the `atkind` scope and CRIC-NOVA deployments. They do not expose the documented `ayushants-projects` scope, so private CricBuddy deployment history/backend configuration could not be inspected. GitHub reports no deployment records for `atharvskk/cricbuddy-v2`; there is no verified separate v2 deployment URL. No protection settings, accounts, links, environment variables or deployments were changed to gain access.

## Actual screenshots for confirmation

These are captures of the existing app, not new designs. The public deployment was opened in a fresh browser context. Only its existing temporary guest journey was used; all non-GET/HEAD network requests were blocked. The capture recorded zero mutating requests and zero page errors. The fictional profile “Aarav” exists only in that guest browser state. No production login, user creation, payment, database write or paid AI call occurred.

| Screen | Public deployment capture | Unchanged latest-source local capture |
| --- | --- | --- |
| Welcome | [Welcome](../evidence/cricbuddy-candidates/documented-deployment-welcome.png) | [Welcome](../evidence/cricbuddy-candidates/latest-main-welcome.png) |
| Home | [Home](../evidence/cricbuddy-candidates/deployed-home.png) | [Home](../evidence/cricbuddy-candidates/latest-main-home-mobile.png) |
| Coach | [Coach](../evidence/cricbuddy-candidates/deployed-coach.png) | [Coach](../evidence/cricbuddy-candidates/latest-main-coach.png) |
| Account | [Account](../evidence/cricbuddy-candidates/deployed-account.png) | [Account](../evidence/cricbuddy-candidates/latest-main-account.png) |

The captured application has the light green/white visual design, illustrated green-cap coach, “Talk to Coach,” Fix a problem / Practice plan / Match prep, Today’s Drill, Recent Sessions, expandable coach avatar/speech interface, and My Player Card account screen.

Unchanged, credential-free local previews are available at:

- Latest main: `http://127.0.0.1:4184`.
- Original v2 design baseline: `http://127.0.0.1:4185`.

They use the application's built-in guest preview and contain no server Auth, database, payment or AI keys. Disabled sign-in buttons in the local previews reflect absent configuration, not a source UI change. The existing port-4173 integration has not been replaced.

After the owner confirms the application and screenshots, the existing secure SSO protocol can be adapted to that exact approved source. Authentication, database binding, native usage controls and local data ownership must then be rechecked for that application's architecture. No such implementation has begun during this review.
