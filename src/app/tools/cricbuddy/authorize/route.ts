import { randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
import { cricbuddySsoConfig, digest, validOpaque } from '@/lib/cricbuddy-sso-config';
import { ssoHeaders } from '@/lib/cricbuddy-sso';
import { welcomeAuthUrl } from '@/lib/auth-navigation';

export async function GET(request: NextRequest) {
  const state = request.nextUrl.searchParams.get('state');
  const challenge = request.nextUrl.searchParams.get('code_challenge');
  if (!validOpaque(state) || !validOpaque(challenge)) return NextResponse.json({ error: 'Invalid handoff.' }, { status: 400, headers: ssoHeaders });
  try {
    const config = cricbuddySsoConfig();
    const { db, user } = await verifiedUser();
    if (!user || !db) return NextResponse.redirect(new URL(welcomeAuthUrl('/tools/cricbuddy'), config.issuer), { headers: ssoHeaders });
    // getUser verifies the session with Auth. Claims supply its session ID, not permissions.
    const { data, error } = await db.auth.getClaims();
    const sessionId = data?.claims.session_id;
    if (error || typeof sessionId !== 'string') throw new Error("Session not available right now");
    const code = randomBytes(32).toString('base64url');
    const { error: saveError } = await adminDb().from('cricbuddy_sso_codes').insert({
      code_hash: digest(code), user_id: user.id, auth_session_id: sessionId, challenge,
      expires_at: new Date(Date.now() + 60_000).toISOString(),
      display_name: String(user.user_metadata?.full_name || user.user_metadata?.name || 'Player').slice(0, 24),
    });
    if (saveError) throw saveError;
    const callback = new URL('/api/atkind/callback', config.origin);
    callback.searchParams.set('code', code);
    callback.searchParams.set('state', state);
    return NextResponse.redirect(callback, { headers: ssoHeaders });
  } catch {
    return NextResponse.json({ error: 'CricBuddy could not be opened. Return to Atkind Play Home and try again.' }, { status: 503, headers: ssoHeaders });
  }
}
