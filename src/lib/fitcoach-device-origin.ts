import 'server-only';
export function fitcoachDeviceOrigin(){
 const platform=new URL(process.env.NEXT_PUBLIC_SITE_URL||'http://localhost:3000');
 const configured=process.env.FITCOACH_DEVICE_ORIGIN;
 if(!configured&&!['localhost','127.0.0.1','[::1]'].includes(platform.hostname))throw Error('A separate private FitCoach device origin must be configured.');
 const target=new URL(configured||'http://fitcoach.localhost:3184');
 if(target.origin===platform.origin||target.hostname===platform.hostname||target.username||target.password||target.search||target.hash||target.pathname!=='/'||(target.protocol!=='https:'&&!(target.protocol==='http:'&&target.hostname.endsWith('.localhost'))))throw Error('FitCoach device planning requires an isolated HTTPS origin, or an isolated localhost origin for development.');
 return target.origin;
}
