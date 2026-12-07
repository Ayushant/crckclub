
import { redirect } from 'next/navigation';

import { verifiedUser } from '@/lib/supabase/server';
import { v1Progress } from '@/lib/v1-progress';
import ProgressView from './progress-view';



export default async function ProgressPage(){
  const {user}=await verifiedUser();if(!user)redirect('/?auth=1&next=/progress');
  let record:Awaited<ReturnType<typeof v1Progress>>|null=null;
  try{record=await v1Progress(user.id);}catch{}
  
  return <ProgressView record={record} initial={(user.email?.trim().charAt(0)||'A').toUpperCase()}/>;
}
