// Exercise real Next routes and Supabase SSR cookies against a local Auth test
// server. No real provider settings, credentials, emails or user data are used.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright';

const base = 'http://localhost:3190';
const authOrigin = 'http://127.0.0.1:3191';
const user = { id: '11111111-1111-4111-8111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'local-auth@example.test', app_metadata: { provider: 'google', providers: ['google', 'email'] }, user_metadata: {}, created_at: new Date().toISOString() };
const codes = new Map();
let emailLink;
let sequence = 0;
function issueCode(challenge) { const code = `local-test-${++sequence}`; codes.set(code, challenge); return code; }
function token() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, aud: 'authenticated', role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600, iat: Math.floor(Date.now() / 1000) })}.local-test-signature`;
}
const auth = http.createServer(async (request, response) => {
  const url = new URL(request.url, authOrigin);
  const send = (status, body) => { response.writeHead(status, { 'Content-Type': 'application/json' }); response.end(JSON.stringify(body)); };
  let raw = ''; for await (const chunk of request) raw += chunk;
  const body = raw ? JSON.parse(raw) : {};
  if (url.pathname === '/auth/v1/authorize') {
    assert.equal(url.searchParams.get('provider'), 'google');
    const destination = new URL(url.searchParams.get('redirect_to'));
    assert.equal(destination.href, `${base}/auth/callback`);
    destination.searchParams.set('code', issueCode(url.searchParams.get('code_challenge')));
    response.writeHead(302, { Location: destination.href }); response.end();
  } else if (url.pathname === '/auth/v1/otp') {
    assert.equal(url.searchParams.get('redirect_to'), `${base}/auth/callback`);
    emailLink = `${base}/auth/callback?code=${issueCode(body.code_challenge)}`;
    send(200, {});
  } else if (url.pathname === '/auth/v1/token') {
    const challenge = codes.get(body.auth_code);
    const actual = createHash('sha256').update(body.code_verifier || '').digest('base64url');
    if (!challenge || actual !== challenge) return send(400, { msg: 'Invalid code or verifier' });
    codes.delete(body.auth_code);
    send(200, { access_token: token(), refresh_token: 'local-test-refresh', token_type: 'bearer', expires_in: 3600, user });
  } else if (url.pathname === '/auth/v1/user') {
    if (!request.headers.authorization?.startsWith('Bearer ')) return send(401, { msg: 'Unauthorized' });
    send(200, user);
  } else send(404, { msg: 'Unknown local Auth test endpoint' });
});
await new Promise(resolve => auth.listen(3191, '127.0.0.1', resolve));
// Next 16.5 allows one dev server per project, so test an exact source copy
// rather than interrupting the user's existing localhost:3182 server.
fs.mkdirSync('.next', { recursive: true });
const fixture = fs.mkdtempSync(path.resolve('.next/post-login-fixture-'));
fs.cpSync('src', path.join(fixture, 'src'), { recursive: true });
for (const file of ['package.json', 'package-lock.json', 'tsconfig.json', 'next-env.d.ts', 'next.config.ts', 'postcss.config.mjs']) fs.copyFileSync(file, path.join(fixture, file));
for (const directory of ['node_modules', 'public']) fs.symlinkSync(path.resolve(directory), path.join(fixture, directory), process.platform === 'win32' ? 'junction' : 'dir');
const server = spawn(process.execPath, [fileURLToPath(import.meta.resolve('next/dist/bin/next')), 'dev', '--webpack', '--port', '3190'], {
  cwd: fixture, windowsHide: true,
  env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: authOrigin, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_local_navigation_test', NEXT_PUBLIC_SITE_URL: base },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
server.stdout.on('data', chunk => { serverLog += chunk; });
server.stderr.on('data', chunk => { serverLog += chunk; });
let browser;
const report = [];
try {
  const deadline = Date.now() + 90000;
  while (true) {
    try { if ((await fetch(base)).ok) break; } catch { /* Starting local Next. */ }
    if (Date.now() > deadline || server.exitCode !== null) throw new Error(`Local Next failed to start: ${serverLog.slice(-3000)}`);
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const output = '.next/welcome-home-qa'; fs.mkdirSync(output, { recursive: true });
  for (const flow of ['google', 'email', 'email-site-url']) {
    const context = await browser.newContext({ viewport: { width: flow === 'google' ? 375 : 1440, height: 900 } });
    const page = await context.newPage();
    const navigations = []; const errors = [];
    page.on('framenavigated', frame => { if (frame === page.mainFrame()) navigations.push(new URL(frame.url()).pathname); });
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${base}/?auth=1&next=/club/onboarding`, { waitUntil: 'networkidle' });
    if (flow === 'google') {
      await page.getByRole('button', { name: 'Continue with Google' }).click();
    } else {
      await page.getByRole('button', { name: 'Continue with Email' }).click();
      await page.getByLabel('Email address').fill(user.email);
      await page.getByRole('button', { name: 'Send sign-in link' }).click();
      await page.getByRole('status').filter({ hasText: 'one is on its way' }).waitFor();
      assert.ok(emailLink);
      const link = new URL(emailLink);
      if (flow === 'email-site-url') { link.pathname = '/'; link.searchParams.set('next', '/club'); }
      await page.goto(link.href);
    }
    await page.waitForURL(`${base}/play`);
    await page.locator('.atk-tools-card').last().waitFor();
    assert.equal(await page.locator('.atk-tools-card').count(), 6);
    assert.equal(await page.getByRole('link', { name: 'Your profile', exact: true }).count(), 1);
    assert.equal(await page.getByText('Set your route.', { exact: true }).count(), 0);
    assert.equal(navigations.some(path => path.startsWith('/club') || path.includes('onboarding')), false);
    for (const entry of ['/?next=/club', '/?auth=1&next=/club/onboarding', '/login?next=/club', '/tools']) {
      await page.goto(base + entry, { waitUntil: 'networkidle' });
      assert.equal(new URL(page.url()).pathname, '/play');
      assert.equal(await page.locator('.atk-tools-card').count(), 6);
    }
    await page.screenshot({ path: `${output}/post-login-${flow}.png`, fullPage: true });
    assert.deepEqual(errors, []);
    report.push({ flow, destination: '/play', tools: 6, legacyScreenVisited: false, returningUsers: 'pass' });
    await context.close();
  }
  const guest = await browser.newPage();
  await guest.goto(`${base}/play`, { waitUntil: 'networkidle' });
  assert.equal(await guest.locator('.atk-tools-card').count(), 6);
  await guest.goto(`${base}/tools/focus`, { waitUntil: 'networkidle' });
  assert.equal(new URL(guest.url()).pathname, '/');
  await guest.getByRole('button', { name: 'Continue with Google' }).waitFor();
  await guest.getByRole('link', { name: 'Skip and continue as a guest' }).click();
  await guest.waitForURL(`${base}/play`);
  report.push({ guestHome: 'pass', protectedToolRequiresAuth: 'pass', skip: 'pass' });
  fs.writeFileSync(`${output}/post-login-report.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  console.error(serverLog.slice(-5000));
  throw error;
} finally {
  await browser?.close();
  server.kill();
  await new Promise(resolve => auth.close(resolve));
}
