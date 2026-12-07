import { randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { authenticateCricbuddy, ssoHeaders } from '@/lib/cricbuddy-sso';
import { challengeFor, digest, validOpaque } from '@/lib/cricbuddy-sso-config';
import { adminDb } from '@/lib/supabase/admin';

export async function POST(request: NextRequest) {
  try { authenticateCricbuddy(request); } catch { return NextResponse.json({ error: 'Unauthorized.' }, { status: 401, headers: ssoHeaders }); }
  const body = await request.json().catch(() => null);
  if (!validOpaque(body?.code) || !validOpaque(body?.verifier)) return NextResponse.json({ error: 'Invalid handoff.' }, { status: 400, headers: ssoHeaders });
  try {
    const session = randomBytes(32).toString('base64url');
    const { data, error } = await adminDb().rpc('cricbuddy_sso_exchange', {
      p_code_hash: digest(body.code), p_challenge: challengeFor(body.verifier), p_token_hash: digest(session),
    });
    if (error || !data) return NextResponse.json({ error: 'Handoff expired or already used.' }, { status: 401, headers: ssoHeaders });
    return NextResponse.json({ session, subject: data.user_id, displayName: data.display_name, expiresAt: data.expires_at }, { headers: ssoHeaders });
  } catch { return NextResponse.json({ error: "Handoff not available right now." }, { status: 503, headers: ssoHeaders }); }
}
