import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function proxy(request: NextRequest) {
  if(request.nextUrl.pathname==='/tools/fitcoach'){
    const response=NextResponse.next();
    response.headers.set('Referrer-Policy','no-referrer');
    response.headers.set('Cache-Control','private, no-store');
    return response;
  }
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response;
  const db = createServerClient(url, key, {
    cookieOptions: process.env.NEXT_PUBLIC_SUPABASE_COOKIE_NAME ? { name: process.env.NEXT_PUBLIC_SUPABASE_COOKIE_NAME, httpOnly: true, sameSite: 'lax' } : undefined,
    cookies: {
      getAll() { return request.cookies.getAll(); },
      setAll(items) {
        items.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  await db.auth.getUser();
  return response;
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
