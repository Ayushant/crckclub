import { NextRequest } from 'next/server';
import { fitcoachRequest } from '@/lib/fitcoach-personal';
export const GET=(request:NextRequest)=>fitcoachRequest(request,'load');
