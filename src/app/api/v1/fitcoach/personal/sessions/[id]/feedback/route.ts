import { NextRequest } from 'next/server';
import { fitcoachRequest } from '@/lib/fitcoach-personal';
export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}){return fitcoachRequest(request,'feedback',(await params).id);}
