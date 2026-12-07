const appOrigin = 'https://atkind.invalid';

export function safeAuthNext(raw?: string): string {
  if (!raw?.startsWith('/') || raw.startsWith('//') || /[\\\x00-\x20]/.test(raw)) return '/play';
  try {
    const url = new URL(raw, appOrigin);
    const path = decodeURIComponent(url.pathname);
    if (url.origin !== appOrigin || /[\\\x00-\x20]/.test(path) || path.startsWith('//')) return '/play';
    if (path === '/' || /^\/(login|auth)(\/|$)/.test(path)) return '/play';
    if (path === '/tools' || path === '/tools/') url.pathname = '/play';
    return url.pathname + url.search + url.hash;
  } catch {
    return '/play';
  }
}

export function welcomeAuthUrl(next?: string, error?: string): string {
  const query = new URLSearchParams({ auth: '1', next: safeAuthNext(next) });
  if (error) query.set('error', error);
  return `/?${query}#auth`;
}
