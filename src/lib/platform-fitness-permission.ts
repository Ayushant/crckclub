import 'server-only';
import {adminDb} from '@/lib/supabase/admin';
export type FitnessPermission={allowed:boolean;ageGroup:'under5'|'5-12'|'13-17'|'18-64'|'65+'|null;status:string};
export async function fitnessPermission(userId:string):Promise<FitnessPermission>{
 const {data,error}=await adminDb().rpc('platform_fitness_permission',{p_user:userId});
 if(error)throw Error('Could not check platform data permission.');
 return data as FitnessPermission;
}
