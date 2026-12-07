# Historical PWA integration patch

`cricbuddy-sso.patch` targets the React/esbuild application from `Ayushant/cricket`. It does not target the original Next.js application at `D:\cricbuddy\cricbuddy`, whose configured production project is `gkbguppnmdeyrwvdchuv`.

Do not apply this patch to the original Next.js app, provision production identities with it, or treat its mocked test results as verification of the original application's SSO. See [the verified development guide](../../docs/CRICBUDDY-DEVELOPMENT.md) and [the corrected integration notes](../../docs/CRICBUDDY-SSO.md).
