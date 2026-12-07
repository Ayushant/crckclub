import { NextRequest, NextResponse } from 'next/server';
import { serverDb } from '@/lib/supabase/server';
import { safeAuthNext, welcomeAuthUrl } from '@/lib/auth-navigation';

export async function GET(request: NextRequest) {
  // Next's development request URL can use its bind address (0.0.0.0).
  // Return to the configured browser origin used to initiate authentication.
  const origin = process.env.NEXT_PUBLIC_SITE_URL || request.url;
  const code = request.nextUrl.searchParams.get('code');
  const next = safeAuthNext(request.nextUrl.searchParams.get('next') || '');
  const providerError = request.nextUrl.searchParams.get('error');
  try {
    const db = await serverDb();
    if (code && db && !providerError) {
      const { error } = await db.auth.exchangeCodeForSession(code);
      if (!error) return NextResponse.redirect(new URL('/play', origin));
    }
  } catch {
    // Keep network errors in the same welcome experience as expired links.
  }
  return NextResponse.redirect(new URL(welcomeAuthUrl(next, providerError ? 'oauth' : 'expired'), origin));
}
