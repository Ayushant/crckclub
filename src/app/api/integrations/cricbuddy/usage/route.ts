import { NextRequest, NextResponse } from 'next/server';
import { authenticateCricbuddy, bridgeSession, ssoHeaders } from '@/lib/cricbuddy-sso';
import { z } from 'zod';

const input = z.object({ session: z.string().length(43), requestId: z.uuid(), kind: z.enum(['coach', 'transcribe', 'speak']) });

export async function POST(request: NextRequest) {
  try { authenticateCricbuddy(request); } catch { return NextResponse.json({ error: 'Unauthorized.' }, { status: 401, headers: ssoHeaders }); }
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid usage request.' }, { status: 400, headers: ssoHeaders });
  if (process.env.ATKIND_V1_AI_ENABLED !== 'true') return NextResponse.json({ error: 'Atkind Play AI is paused.' }, { status: 503, headers: ssoHeaders });
  let context;
  try { context = await bridgeSession(parsed.data.session); } catch { return NextResponse.json({ error: 'Atkind Play session expired.' }, { status: 401, headers: ssoHeaders }); }
  const { data, error } = await context.admin.rpc('cricbuddy_sso_reserve_usage', {
    p_session: context.sessionId, p_request: parsed.data.requestId, p_kind: parsed.data.kind,
  });
  if (error) {
    const known = ['Active paid pass required', 'No text credits remain', 'Adult account required', 'Text AI is paused', 'Text AI spending cap reached', 'SSO session expired', 'Usage request already reserved'];
    const message = known.find(value => error.message.includes(value));
    return NextResponse.json({ error: message || "AI usage check unavailable." }, { status: message === 'Text AI is paused' ? 503 : message ? 403 : 503, headers: ssoHeaders });
  }
  return NextResponse.json(data, { headers: ssoHeaders });
}
