# Atkind Play local authentication

The independent project for this application is `crickatkind`, reference `fkdevksiocbxxctzxtwb`. The Supabase connector account cannot access this project; its owner browser session was used to inspect and correct the hosted authentication URLs. Do not substitute CRIC-NOVA or CricBuddy credentials.

## 1. Local configuration

The ignored root `.env.local` is prepared with:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://fkdevksiocbxxctzxtwb.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
NEXT_PUBLIC_SITE_URL=http://localhost:3182
```

Open the independent project's **Settings > API Keys**, copy an enabled **publishable** key, and fill the empty value locally. A legacy `anon` key also works. Do not use a secret or `service_role` key in a `NEXT_PUBLIC_` variable. Authentication does not need `SUPABASE_SECRET_KEY`; privileged application data APIs use that separate server-only variable when those flows are configured.

Do not send Google client secrets or Supabase secret keys in chat. Keep `.env.local` out of Git.

## 2. Supabase authentication URLs

Open https://supabase.com/dashboard/project/fkdevksiocbxxctzxtwb/auth/url-configuration in an account that owns or can administer the project.

- For this local setup, **Site URL** is `http://localhost:3182`. It previously pointed to `https://atkind-play-v1-staging.vercel.app/auth/callback`, allowing fallback sign-ins to land on staging without the localhost PKCE verifier cookie. This was corrected in the dashboard and verified with a real Google sign-in reaching the authenticated six-tool Home at `http://localhost:3182/play`.
- Add **Redirect URL** `http://localhost:3182/auth/callback`.
- Preserve existing allowed URLs for other environments. The exact local callback above is present in the allowlist. Any later change to the fallback Site URL must be intentional; a staging fallback must not silently replace a local callback.

Both login methods now request the exact local callback URL, with no query parameters. After session exchange, the application always redirects to `/play`, including links issued earlier with a different `next` destination. Guests can still use Skip; existing protected pages still require authentication.

## 3. Google OAuth

In https://console.cloud.google.com/auth/clients select the Google Cloud project intended for Atkind Play, then create or edit an OAuth client of type **Web application**.

- **Authorized JavaScript origin:** `http://localhost:3182`
- **Authorized redirect URI:** `https://fkdevksiocbxxctzxtwb.supabase.co/auth/v1/callback`
- Configure the consent screen audience and the `openid`, email and profile scopes. If the audience is External and the application is in Testing, add the Google accounts that will test sign-in as test users.

In https://supabase.com/dashboard/project/fkdevksiocbxxctzxtwb/auth/providers open **Google**, enable it, and enter that client's **Client ID** and **Client Secret** directly in the dashboard. Save. Do not put the Google client secret in the app's public environment variables. Google's redirect URI is the hosted Supabase endpoint above; the application's callback is the separate localhost URL.

## 4. Email magic links

In **Authentication > Sign In / Providers > Email**, enable email sign-in and allow new-user signups if new accounts should be able to enter the platform.

In **Authentication > Email Templates**, use the existing `supabase/email-templates/magic-link.html` and `confirm-signup.html` for their corresponding templates. Keep `{{ .ConfirmationURL }}` in each link. This uses the current code-based PKCE callback; do not replace it with a token-hash-only template without adding the matching handler.

For testing with Supabase's built-in sender, use an email address authorized by its sender restrictions (normally a project organization member). To send to other users, configure custom SMTP in **Authentication > Email > SMTP Settings** with your email provider's credentials entered directly in Supabase. Delivery remains subject to the project's email rate limits.

## 5. Restart and verify

Stop the process currently serving port 3182, then run:

```powershell
npm.cmd run dev -- --port 3182
```

If using a production-mode local server instead, rebuild after editing public environment variables (`npm.cmd run build`), then start it with `npm.cmd run start -- --port 3182`.

Open `http://localhost:3182` consistently, not a LAN IP or `127.0.0.1`. Test Google, then sign out and test email. Open the emailed link in the same browser/profile that requested it so the PKCE verifier cookie is available. Each successful sign-in should reach `http://localhost:3182/play`. Skip should reach Home without creating a session; protected pages should still send guests to welcome authentication. Error/cancelled or expired flows should return to welcome.

References: https://supabase.com/docs/guides/auth/social-sign-in/auth-google and https://supabase.com/docs/guides/auth/redirect-urls.

## Real OAuth verification

`node --env-file=.env.local scripts/check-live-oauth-redirect.mjs` initiates a fresh request against the real Supabase OAuth service, then deliberately cancels it before Google sign-in. It checks the exact requested callback, S256 PKCE, Supabase's selected return URL, and the local approved welcome error screen. It prints no keys, authorization codes, state values, session cookies or tokens. It does not replace a completed Google login test: that was also performed in Chrome, with the resulting signed-in Home and subsequent return from `/` to `/play` observed directly.
