import { redirect } from 'next/navigation';
import {fitcoachDeviceOrigin} from '@/lib/fitcoach-device-origin';
export default async function FitCoachPage(){
  // No session/profile lookup is performed for anonymous fitness planning.
  redirect(fitcoachDeviceOrigin());
}
