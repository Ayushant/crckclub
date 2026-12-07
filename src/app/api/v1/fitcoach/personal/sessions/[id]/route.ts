import { NextRequest } from 'next/server';
import { fitcoachRequest } from '@/lib/fitcoach-personal';
export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}){return fitcoachRequest(request,'session',(await params).id);}
