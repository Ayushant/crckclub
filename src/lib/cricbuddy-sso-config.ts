import { createHash, timingSafeEqual } from 'node:crypto';

export class SsoConfigurationError extends Error {
  readonly code: string;
  constructor(code: string) { super(code); this.code = code; this.name = 'SsoConfigurationError'; }
}

// Exact operator-configured origins only; never accept a browser return URL.
export function integrationOrigin(value: string | undefined): string {
  if (!value) throw new Error('SSO is not configured');
  const url = new URL(value);
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Invalid SSO origin');
  }
  return url.origin;
}

export function cricbuddySsoConfig() {
  const secret = process.env.CRICBUDDY_SSO_CLIENT_SECRET;
  if (!secret) throw new SsoConfigurationError('CRICBUDDY_SSO_CLIENT_SECRET_MISSING');
  if (secret.length < 32) throw new SsoConfigurationError('CRICBUDDY_SSO_CLIENT_SECRET_TOO_SHORT');
  let origin: string;
  let issuer: string;
  try { origin = integrationOrigin(process.env.CRICBUDDY_APP_ORIGIN); }
  catch { throw new SsoConfigurationError('CRICBUDDY_APP_ORIGIN_INVALID_OR_MISSING'); }
  try { issuer = integrationOrigin(process.env.NEXT_PUBLIC_SITE_URL); }
  catch { throw new SsoConfigurationError('NEXT_PUBLIC_SITE_URL_INVALID_OR_MISSING'); }
  return {
    origin,
    issuer,
    secret,
  };
}

export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export const challengeFor = (value: string) => createHash('sha256').update(value).digest('base64url');
export const validOpaque = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
export function secureEqual(first: string, second: string) {
  return timingSafeEqual(Buffer.from(digest(first), 'hex'), Buffer.from(digest(second), 'hex'));
}
