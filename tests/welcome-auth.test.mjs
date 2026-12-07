import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import { safeAuthNext, welcomeAuthUrl } from '../src/lib/auth-navigation.ts';

const moduleUrl = source => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const navigation = moduleUrl(ts.transpile(fs.readFileSync('src/lib/auth-navigation.ts', 'utf8'), { module: ts.ModuleKind.ESNext }));
const dbMock = moduleUrl('export async function serverDb() { return globalThis.__welcomeAuthDb; } export async function verifiedUser() { return { user: globalThis.__welcomeUser ?? null }; }');
const redirectMock = moduleUrl('export function redirect(url) { throw Object.assign(new Error("redirect"), { destination: url }); }');
const responseMock = moduleUrl('export const NextResponse = { redirect(url) { return { location: url.toString() }; } };');
async function loadModule(path) {
  const componentMock = moduleUrl('export default function Component() { return null; }');
  const source = ts.transpile(fs.readFileSync(path, 'utf8'), { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX })
    .replaceAll("'@/lib/auth-navigation'", JSON.stringify(navigation))
    .replaceAll("'@/lib/supabase/server'", JSON.stringify(dbMock))
    .replaceAll("'@/lib/fitcoach-device-origin'", JSON.stringify(moduleUrl('export function fitcoachDeviceOrigin(){return "http://fitcoach.localhost:3184";}')))
    .replaceAll("'next/navigation'", JSON.stringify(redirectMock))
    .replaceAll("'next/server'", JSON.stringify(responseMock))
    .replaceAll('"react/jsx-runtime"', JSON.stringify(import.meta.resolve('react/jsx-runtime')))
    .replaceAll("'next/image'", JSON.stringify(componentMock))
    .replaceAll("'next/link'", JSON.stringify(componentMock))
    .replaceAll("'./welcome-tools'", JSON.stringify(componentMock))
    .replaceAll("'./welcome-auth'", JSON.stringify(componentMock))
    .replaceAll("'./welcome-v2.module.css'", JSON.stringify(moduleUrl('export default {};')));
  return import(moduleUrl(source));
}
const actions = await loadModule('src/app/auth/actions.ts');
const callback = await loadModule('src/app/auth/callback/route.ts');
const welcome = await loadModule('src/app/page.tsx');
const login = await loadModule('src/app/login/page.tsx');
const initial = { status: 'idle', message: '' };
const form = (next = '/play', email = ' Player@Example.com ') => {
  const data = new FormData(); data.set('next', next); data.set('email', email); return data;
};

test('returning authenticated users enter Home from welcome or legacy login regardless of old next URLs', async () => {
  globalThis.__welcomeUser = { id: 'verified-user' };
  try {
    for (const next of [undefined, '/club', '/club/onboarding', '/tools', '/tools/focus', '//evil.test']) {
      for (const page of [welcome.default, login.default]) {
        await assert.rejects(page({ searchParams: Promise.resolve({ next }) }), error => error.destination === '/play');
      }
    }
  } finally { delete globalThis.__welcomeUser; }
});

test('auth codes arriving at root or legacy login are exchanged before rendering or checking the old destination', async () => {
  for (const page of [welcome.default, login.default]) {
    await assert.rejects(page({ searchParams: Promise.resolve({ code: 'one+time/code', next: '/club/onboarding' }) }), error => error.destination === '/auth/callback?code=one%2Btime%2Fcode');
  }
});

test('guests still see welcome and legacy login still sends guests to its auth section', async () => {
  assert.ok(await welcome.default({ searchParams: Promise.resolve({}) }));
  await assert.rejects(login.default({ searchParams: Promise.resolve({ next: '/tools/focus' }) }), error => error.destination === welcomeAuthUrl('/tools/focus'));
});

test('callback uses the browser site origin instead of the development bind address', async () => {
  const previous = process.env.NEXT_PUBLIC_SITE_URL;
  process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3182';
  globalThis.__welcomeAuthDb = { auth: { async exchangeCodeForSession() { return { error: null }; } } };
  try {
    const url = 'http://0.0.0.0:3182/auth/callback?code=valid&next=/club';
    assert.equal((await callback.GET({ url, nextUrl: new URL(url) })).location, 'http://localhost:3182/play');
    const failed = 'http://0.0.0.0:3182/auth/callback?error=access_denied';
    assert.equal(new URL((await callback.GET({ url: failed, nextUrl: new URL(failed) })).location).origin, 'http://localhost:3182');
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL; else process.env.NEXT_PUBLIC_SITE_URL = previous;
    delete globalThis.__welcomeAuthDb;
  }
});

test('auth return destinations reject external URLs and auth loops, and preserve deep links', () => {
  for (const value of [undefined, '', '//evil.test', 'https://evil.test', '/\\evil.test', '/%2f%2fevil.test', '/%5cevil.test', '/\nevil', '/login', '/auth/callback', '/foo/..', '/%zz']) {
    assert.equal(safeAuthNext(value), '/play', String(value));
  }
  assert.equal(safeAuthNext('/tools'), '/play');
  assert.equal(safeAuthNext('/tools/focus?day=tomorrow#plan'), '/tools/focus?day=tomorrow#plan');
  const url = new URL(welcomeAuthUrl('/tools/focus?day=tomorrow', 'expired'), 'https://app.test');
  assert.equal(url.pathname, '/'); assert.equal(url.hash, '#auth');
  assert.equal(url.searchParams.get('next'), '/tools/focus?day=tomorrow');
});

test('email uses the existing magic-link backend with the local callback and normalized email', async () => {
  const previous = process.env.NEXT_PUBLIC_SITE_URL;
  process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3182';
  let received;
  globalThis.__welcomeAuthDb = { auth: { async signInWithOtp(input) { received = input; return { error: null }; } } };
  try {
    assert.equal((await actions.sendLink(initial, form('/tools/focus'))).status, 'success');
    assert.equal(received.email, 'player@example.com');
    assert.equal(received.options.emailRedirectTo, 'http://localhost:3182/auth/callback');
    assert.equal(received.options.shouldCreateUser, true);
    assert.equal((await actions.sendLink(initial, form('/play', 'invalid'))).status, 'error');
    globalThis.__welcomeAuthDb = null;
    assert.equal((await actions.sendLink(initial, form())).status, 'error');
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL; else process.env.NEXT_PUBLIC_SITE_URL = previous;
    delete globalThis.__welcomeAuthDb;
  }
});

test('Google starts PKCE OAuth, redirects on success and returns inline errors on failure', async () => {
  const previous = process.env.NEXT_PUBLIC_SITE_URL;
  process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3182';
  let received;
  globalThis.__welcomeAuthDb = { auth: { async signInWithOAuth(input) { received = input; return { data: { url: 'https://provider.test/authorize' }, error: null }; } } };
  try {
    await assert.rejects(actions.continueWithGoogle(initial, form('//evil.test')), error => error.destination === 'https://provider.test/authorize');
    assert.equal(received.provider, 'google');
    assert.equal(received.options.skipBrowserRedirect, true);
    assert.equal(received.options.redirectTo, 'http://localhost:3182/auth/callback');
    globalThis.__welcomeAuthDb.auth.signInWithOAuth = async () => ({ data: { url: null }, error: new Error('unavailable') });
    assert.equal((await actions.continueWithGoogle(initial, form())).status, 'error');
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL; else process.env.NEXT_PUBLIC_SITE_URL = previous;
    delete globalThis.__welcomeAuthDb;
  }
});

test('callback exchanges a code, always enters Home and keeps failures on welcome', async () => {
  let exchanged;
  const request = query => ({ url: `http://localhost:3182/auth/callback?${query}`, nextUrl: new URL(`http://localhost:3182/auth/callback?${query}`) });
  globalThis.__welcomeAuthDb = { auth: { async exchangeCodeForSession(code) { exchanged = code; return { error: null }; } } };
  try {
    assert.equal((await callback.GET(request('code=valid&next=/tools/focus'))).location, 'http://localhost:3182/play');
    assert.equal(exchanged, 'valid');
    assert.equal((await callback.GET(request('code=valid&next=//evil.test'))).location, 'http://localhost:3182/play');
    globalThis.__welcomeAuthDb.auth.exchangeCodeForSession = async () => ({ error: new Error('expired') });
    let result = new URL((await callback.GET(request('code=expired&next=/profile'))).location);
    assert.equal(result.pathname, '/'); assert.equal(result.searchParams.get('error'), 'expired'); assert.equal(result.searchParams.get('next'), '/profile');
    result = new URL((await callback.GET(request('error=access_denied&next=/progress'))).location);
    assert.equal(result.searchParams.get('error'), 'oauth'); assert.equal(result.hash, '#auth');
  } finally { delete globalThis.__welcomeAuthDb; }
});
