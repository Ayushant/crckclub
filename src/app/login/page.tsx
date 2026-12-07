import { redirect } from 'next/navigation';
import { welcomeAuthUrl } from '@/lib/auth-navigation';
import { verifiedUser } from '@/lib/supabase/server';

// Compatibility for bookmarks and previously sent links; no separate sign-in UI.
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; code?: string }> }) {
  const query = await searchParams;
  if (query.code) redirect(`/auth/callback?${new URLSearchParams({ code: query.code })}`);
  const { user } = await verifiedUser();
  if (user) redirect('/play');
  redirect(welcomeAuthUrl(query.next, query.error));
}
