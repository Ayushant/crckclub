// Bundled only into the isolated device app, never into Atkind's account pages.
import {createRoot} from 'react-dom/client';
import FitCoachV2Client from '../app/tools/fitcoach/fitcoach-v2-client';
import {fitcoachApi} from '../app/tools/fitcoach/fitcoach-v2-api';
declare const __PLATFORM_ORIGIN__:string;
declare const __SYNTHETIC__:boolean;
declare const __LOCAL_APPLICATION_TESTING__:boolean;
declare const __FITCOACH_DEV_RELOAD__:boolean;
declare const __FITCOACH_BUILD_ID__:string;
if(__LOCAL_APPLICATION_TESTING__&&window.location.origin!=='http://fitcoach.localhost:3184')throw Error('Local application testing is restricted to the approved loopback origin.');
let consentWindow:Window|null=null;
let consentListener:((event:MessageEvent)=>void)|null=null;
async function saveToAccount(){
 if(__SYNTHETIC__||__LOCAL_APPLICATION_TESTING__)throw Error('Local exercise testing stays on this device.');
 const snapshot=await fitcoachApi.load();if(!snapshot.profile)throw Error('Complete your assessment first.');
 if(consentListener)window.removeEventListener('message',consentListener);
 consentWindow=window.open(__PLATFORM_ORIGIN__+'/account/data','atkind-data-settings');
 if(!consentWindow)throw Error('Open Atkind account data settings to enable saving. Your device-only plan is unchanged.');
 const recipient=consentWindow;
 consentListener=async(event:MessageEvent)=>{
  // No fitness preferences are sent until the central account page has verified
  // its current processing permission for this exact age band and asked for them.
  if(event.origin!==__PLATFORM_ORIGIN__||event.source!==recipient||event.data?.type!=='atkind-fitness-ready'||!event.data.nonce)return;
  const current=await fitcoachApi.load();if(!current.profile)return;
  const profile=structuredClone(current.profile);
  if(!current.eligibility.allowed)profile.safety='concern';
  if(event.data.ageGroup!==profile.ageGroup){recipient.postMessage({type:'atkind-fitness-mismatch',nonce:event.data.nonce},__PLATFORM_ORIGIN__);return;}
  recipient.postMessage({type:'atkind-fitness-save',nonce:event.data.nonce,profile},__PLATFORM_ORIGIN__);
  if(consentListener)window.removeEventListener('message',consentListener);consentListener=null;
 };
 window.addEventListener('message',consentListener);
}
const root=document.getElementById('fitcoach-root');
if(!root)throw Error('FitCoach root unavailable.');
createRoot(root).render(<FitCoachV2Client mode="device" platformOrigin={__PLATFORM_ORIGIN__} synthetic={__SYNTHETIC__} localTesting={__LOCAL_APPLICATION_TESTING__} onSaveToAccount={__SYNTHETIC__||__LOCAL_APPLICATION_TESTING__?undefined:saveToAccount}/>);
// Local development only. This same generic event URL carries no preferences,
// account/session identifiers or workout data. Persisted workouts survive reload.
if(__FITCOACH_DEV_RELOAD__){
 const updates=new EventSource('/__dev/events');
 updates.addEventListener('build',event=>{if(JSON.parse((event as MessageEvent).data).version!==__FITCOACH_BUILD_ID__)window.location.reload();});
 window.addEventListener('pagehide',()=>updates.close(),{once:true});
}
