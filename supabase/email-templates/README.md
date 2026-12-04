# Atkind Play auth emails

These templates use the V1 visual palette: warm paper, forest green, restrained amber, and a serif heading. They are table-based with inline styles for broad email-client support.

## Supabase settings

In the `crickatkind` project, open **Authentication → Email Templates**.

1. Enable email confirmations under **Authentication → Sign In / Providers → Email**.
2. For **Confirm signup**, set the subject to `Confirm your Atkind Play email` and paste [`confirm-signup.html`](confirm-signup.html) as the body.
3. For **Magic link**, set the subject to `Your Atkind Play sign-in link` and paste [`magic-link.html`](magic-link.html) as the body.
4. Keep the `{{ .ConfirmationURL }}` variable unchanged in both templates.
5. Confirm the Site URL is `https://atkind-play-v1-staging.vercel.app` and the redirect allow list contains `https://atkind-play-v1-staging.vercel.app/auth/callback`.

The project dashboard was not available to the connected Supabase account during setup, so these files are prepared for the dashboard but have not been applied to the hosted project. Use a custom SMTP sender before inviting real users; default SMTP is intended for testing and has delivery limits.
