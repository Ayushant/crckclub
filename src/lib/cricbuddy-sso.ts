import 'server-only';
import type { NextRequest } from 'next/server';
import { adminDb } from '@/lib/supabase/admin';
import { cricbuddySsoConfig, secureEqual, digest, validOpaque } from '@/lib/cricbuddy-sso-config';

export const ssoHeaders = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' };

export function authenticateCricbuddy(request: NextRequest) {
  const config = cricbuddySsoConfig();
  if (!secureEqual(request.headers.get('authorization') ?? '', `Bearer ${config.secret}`)) {
    throw new Error('Unauthorized');
  }
  return config;
}

export async function bridgeSession(token: unknown) {
  if (!validOpaque(token)) throw new Error('Invalid session');
  const admin = adminDb();
  const { data, error } = await admin.rpc('cricbuddy_sso_session', { p_token_hash: digest(token) });
  if (error || !data) throw new Error('Invalid session');
  return { admin, userId: data.user_id as string, sessionId: data.id as string };
}
