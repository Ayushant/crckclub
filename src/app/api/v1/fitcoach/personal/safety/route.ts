import { NextRequest } from 'next/server';
import { fitcoachRequest } from '@/lib/fitcoach-personal';
export const POST=(request:NextRequest)=>fitcoachRequest(request,'safety');
