// Probe the REAL Supabase OAuth redirect selection with a fresh, deliberately
// cancelled flow. No Google login, email, mock backend, tokens or secrets output.
import { createClient } from '@supabase/supabase-js';

const callback = 'http://localhost:3182/auth/callback';
const project = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!project || !key) throw new Error('Load the local Supabase environment before running this check.');
const db = createClient(project, key, { auth: { flowType: 'pkce', persistSession: false, autoRefreshToken: false } });
const { data, error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: callback, skipBrowserRedirect: true } });
if (error || !data.url) throw new Error('Could not initiate the OAuth redirect check.');
const authorize = new URL(data.url);
const response = await fetch(authorize, { redirect: 'manual' });
const provider = response.headers.get('location');
if (!provider) throw new Error(`Supabase authorize returned HTTP ${response.status} without a provider redirect.`);
const providerUrl = new URL(provider);
const state = providerUrl.searchParams.get('state');
const providerCallback = providerUrl.searchParams.get('redirect_uri');
if (!state || !providerCallback || new URL(providerCallback).origin !== new URL(project).origin) throw new Error('Unexpected OAuth provider response.');
const cancel = new URL(providerCallback);
cancel.searchParams.set('state', state);
cancel.searchParams.set('error', 'access_denied');
cancel.searchParams.set('error_description', 'Local redirect verification cancelled before Google sign-in');
const cookie = response.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
const result = await fetch(cancel, { redirect: 'manual', headers: cookie ? { Cookie: cookie } : {} });
const location = result.headers.get('location');
const selected = location ? new URL(location) : null;
const selectedCallback = selected ? selected.origin + selected.pathname : null;
let errorReturn = null;
let approvedWelcome = false;
if (selectedCallback === callback) {
  const appResponse = await fetch(selected, { redirect: 'manual' });
  const appLocation = appResponse.headers.get('location');
  if (appLocation) {
    const welcome = new URL(appLocation, callback);
    errorReturn = welcome.origin + welcome.pathname;
    if (welcome.origin === new URL(callback).origin && welcome.pathname === '/') {
      const page = await fetch(welcome);
      const html = await page.text();
      approvedWelcome = page.ok && html.includes('welcome-title') && html.includes('Continue with Google');
    }
  }
}
const report = {
  requestedCallback: authorize.searchParams.get('redirect_to'),
  pkceMethod: authorize.searchParams.get('code_challenge_method'),
  providerHost: providerUrl.hostname,
  providerCallback,
  cancellationStatus: result.status,
  selectedCallback,
  localCallbackAccepted: selectedCallback === callback,
  errorReturn,
  approvedWelcome,
};
console.log(JSON.stringify(report, null, 2));
if (!report.localCallbackAccepted || !report.approvedWelcome) process.exitCode = 1;
