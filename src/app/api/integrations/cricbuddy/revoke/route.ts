import { NextRequest, NextResponse } from 'next/server';
import { authenticateCricbuddy, ssoHeaders } from '@/lib/cricbuddy-sso';
import { digest, validOpaque } from '@/lib/cricbuddy-sso-config';
import { adminDb } from '@/lib/supabase/admin';

export async function POST(request: NextRequest) {
  try { authenticateCricbuddy(request); } catch { return NextResponse.json({ error: 'Unauthorized.' }, { status: 401, headers: ssoHeaders }); }
  const body = await request.json().catch(() => null);
  if (!validOpaque(body?.session)) return NextResponse.json({ error: 'Invalid session.' }, { status: 400, headers: ssoHeaders });
  try {
    const { error } = await adminDb().from('cricbuddy_sso_sessions').delete().eq('token_hash', digest(body.session));
    if (error) throw error;
    return NextResponse.json({ revoked: true }, { headers: ssoHeaders });
  } catch { return NextResponse.json({ error: 'Could not end the session.' }, { status: 503, headers: ssoHeaders }); }
}
