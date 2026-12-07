import { NextRequest, NextResponse } from 'next/server';
import { authenticateCricbuddy, bridgeSession, ssoHeaders } from '@/lib/cricbuddy-sso';
import { getV1Entitlement } from '@/lib/v1-entitlements';

export async function POST(request: NextRequest) {
  let config;
  try { config = authenticateCricbuddy(request); } catch { return NextResponse.json({ error: 'Unauthorized.' }, { status: 401, headers: ssoHeaders }); }
  const body = await request.json().catch(() => null);
  let context;
  try { context = await bridgeSession(body?.session); } catch { return NextResponse.json({ error: 'Atkind Play session expired. Open CricBuddy from Home again.' }, { status: 401, headers: ssoHeaders }); }
  try {
    const entitlement = await getV1Entitlement(context.userId);
    return NextResponse.json({ subject: context.userId, entitlement, aiEnabled: process.env.ATKIND_V1_AI_ENABLED === 'true', homeUrl: `${config.issuer}/play` }, { headers: ssoHeaders });
  } catch { return NextResponse.json({ error: "Membership check not available right now." }, { status: 503, headers: ssoHeaders }); }
}
