'use client';
import Link from 'next/link';
import {useEffect,useState,useRef} from 'react';
import {useRouter} from 'next/navigation';
import type {FitnessPermission} from '@/lib/platform-fitness-permission';
type Permission=FitnessPermission&{link?:string};
export default function AccountData({deviceOrigin}:{deviceOrigin:string|null}){
 const router=useRouter();
 const [permission,setPermission]=useState<Permission|null>(null),[age,setAge]=useState(''),[accept,setAccept]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const source=useRef<Window|null>(null),nonce=useRef('');
 useEffect(()=>{
  let disposed=false;
  void fetch('/api/platform/fitness-data',{cache:'no-store'}).then(async r=>{const data=await r.json();if(!r.ok)throw Error(data.message);if(!disposed){setPermission(data);if(data.ageGroup)setAge(data.ageGroup);}}).catch(e=>{if(!disposed)setError(e instanceof Error?e.message:'Could not load settings.')});
  return()=>{disposed=true};
 },[]);
 async function update(action:'enable'|'revoke'|'request-link'){
  setBusy(true);setError('');
  try{const response=await fetch('/api/platform/fitness-data',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(action==='enable'?{action,ageGroup:age,accept}:{action})});const data=await response.json();if(!response.ok)throw Error(data.message);setPermission(data);}catch(e){setError(e instanceof Error?e.message:'Could not update settings.');}finally{setBusy(false);}
 }
 useEffect(()=>{
  if(!permission?.allowed||!deviceOrigin)return;
  const opener=window.opener as Window|null;if(!opener)return;
  source.current=opener;nonce.current=crypto.randomUUID();
  const listener=async(event:MessageEvent)=>{
   if(event.origin===deviceOrigin&&event.source===source.current&&event.data?.type==='atkind-fitness-mismatch'&&event.data.nonce===nonce.current){setError('The local age group does not match this account. Your local profile has not been transmitted. Continue on your device or use the correct account.');return;}
   if(event.origin!==deviceOrigin||event.source!==source.current||event.data?.type!=='atkind-fitness-save'||event.data.nonce!==nonce.current)return;
   source.current=null;setBusy(true);
   try{
    // Recheck live central permission before accepting or uploading a profile.
    const fresh=await fetch('/api/platform/fitness-data',{cache:'no-store'});const allowed=await fresh.json();
    if(!fresh.ok||!allowed.allowed||allowed.ageGroup!==event.data.profile?.ageGroup)throw Error('Permission changed or the age group does not match. Your device-only data has not been uploaded.');
    const response=await fetch('/api/v1/fitcoach/personal/plan',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(event.data.profile)});const result=await response.json();if(!response.ok)throw Error(result.message);
    router.replace('/tools/fitcoach/account');
   }catch(e){setError(e instanceof Error?e.message:"Could not save choices. Your device-only plan is unchanged.");setBusy(false);}
  };
  window.addEventListener('message',listener);opener.postMessage({type:'atkind-fitness-ready',nonce:nonce.current,ageGroup:permission.ageGroup},deviceOrigin);
  return()=>window.removeEventListener('message',listener);
 },[permission,deviceOrigin,router]);
 return <section className="panel" style={{padding:24,maxWidth:720}}><p className="eyebrow">ATKIND PLAY ACCOUNT</p><h1 style={{fontSize:'2.4rem'}}>Your data, your choice</h1><p>People of all ages can use FitCoach on this phone or computer. You do not need an account. Choose here if you want to save your answers in your account.</p>{error&&<p role="alert">{error}</p>}{permission&&<>
 {permission.allowed?<><p role="status">Fitness account saving is enabled.</p><p>You can save your fitness answers, workout plans, finished workouts and how they felt in this account. We do not ask you to name an illness. You can stop saving at any time.</p><Link className="button" href="/tools/fitcoach/account">Open saved FitCoach</Link><button className="button secondary" style={{margin:8}} disabled={busy} onClick={()=>void update('revoke')}>Turn off account saving</button></>:<><label htmlFor="platform-age">Age group for account saving</label><select id="platform-age" value={age} onChange={e=>setAge(e.target.value)} disabled={busy||!!permission.ageGroup}><option value="">Choose an age group</option>{[['under5','Under 5'],['5-12','5–12'],['13-17','13–17'],['18-64','18–64'],['65+','65+']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select><label style={{display:'flex',gap:12,margin:'20px 0'}}><input type="checkbox" checked={accept} onChange={e=>setAccept(e.target.checked)}/> I choose to save my fitness choices, plans and finished workouts in my account under Atkind’s privacy rules. A child’s answers stay on this phone or computer until a checked parent or legal guardian gives permission.</label><button className="button" disabled={!age||!accept||busy} onClick={()=>void update('enable')}>Enable account saving</button>
 {permission.status==='guardian-pending'&&<div style={{margin:'24px 0'}}><p>We need permission from a checked parent or legal guardian before saving in the account. You can still make plans on this phone or computer. No fitness answers have been sent.</p><button className="button secondary" disabled={busy} onClick={()=>void update('request-link')}>Manage guardian permission</button>{permission.link&&<label style={{display:'grid',gap:8}}>Private platform permission link<input readOnly value={permission.link} onFocus={e=>e.target.select()}/></label>}<button className="button secondary" onClick={()=>window.location.reload()}>Check permission status</button></div>}</>}
 </>}<div style={{marginTop:24,display:'flex',gap:16,flexWrap:'wrap'}}><Link href="/tools/fitcoach" className="button secondary">Continue on this device</Link><Link href="/play">Atkind Play Home</Link><Link href="/policies/privacy">Privacy policy</Link></div></section>;
}
