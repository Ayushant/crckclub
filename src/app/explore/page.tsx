import { verifiedUser } from '@/lib/supabase/server';
import ExploreFeed from './explore-feed';
import './explore.css';

export default async function ExplorePage() {
  const { user } = await verifiedUser();
  const initial = user?.email?.trim().slice(0, 1).toUpperCase() || 'A';
  return <ExploreFeed signedIn={Boolean(user)} initial={initial} />;
}
