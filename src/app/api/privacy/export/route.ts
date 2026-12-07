import { NextResponse } from 'next/server';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
export async function GET(){
  const {user}=await verifiedUser();if(!user)return new NextResponse('Sign in again.',{status:401});
  const admin=adminDb();const result:Record<string,unknown>={exported_at:new Date().toISOString(),account_id:user.id,email:user.email};
  for(const table of ['profiles','memberships','orders','refunds','credit_grants','credit_ledger','activity_records','ai_requests','posts','notifications','privacy_requests'] as const){const {data}=await admin.from(table).select('*').eq('user_id',user.id);result[table]=data||[]}
  const orderIds=(result.orders as {id:string}[]).map(o=>o.id);if(orderIds.length){const {data}=await admin.from('payments').select('*').in('order_id',orderIds);result.payments=data||[]}
  const memberIds=(result.memberships as {id:string}[]).map(m=>m.id);if(memberIds.length){const {data}=await admin.from('reviews').select('*').in('membership_id',memberIds);result.reviews=data||[]}
  const {data:bookings}=await admin.from('bookings').select('*').eq('user_id',user.id);result.bookings=bookings||[];
  const {data:reports}=await admin.from('reports').select('*').eq('reporter_id',user.id);result.reports=reports||[];
  // FitCoach records remain part of the account's existing private data export.
  // Consent link hashes and professional/identity evidence references stay private.
  for(const table of ['v2_fit_people','v2_fit_plans','v2_fit_workouts','v2_fit_sessions','platform_fitness_permissions','platform_data_events'] as const){
    const {data,error}=await admin.from(table).select('*').eq('user_id',user.id);
    if(error)return new NextResponse('Could not export your fitness records. Try again.',{status:503,headers:{'cache-control':'private, no-store'}});
    result[table]=data||[];
  }
  const {data:consents,error:consentError}=await admin.from('v2_fit_consents').select('id,child_id,guardian_id,status,scope,granted_at,revoked_at,expires_at,created_at').or(`child_id.eq.${user.id},guardian_id.eq.${user.id}`);
  if(consentError)return new NextResponse("Could not export your permission records. Try again.",{status:503,headers:{'cache-control':'private, no-store'}});
  result.fitcoach_consents=consents||[];
  const {data:fuel,error:fuelError}=await admin.from('v2_fuel_state').select('state,revision,updated_at').eq('user_id',user.id);
  if(fuelError)return new NextResponse('Could not export Fuel records. Try again.',{status:503,headers:{'cache-control':'private, no-store'}});
  result.fuel=fuel||[];
  return new NextResponse(JSON.stringify(result,null,2),{headers:{'content-type':'application/json; charset=utf-8','content-disposition':'attachment; filename="atkind-play-data.json"','cache-control':'private, no-store'}});
}
