import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
import {createClient} from '@supabase/supabase-js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),out=path.join(root,'.local/fitcoach-device');fs.mkdirSync(out,{recursive:true});
const env=Object.fromEntries(fs.readFileSync(path.join(root,'.env.local'),'utf8').split(/\r?\n/).filter(l=>l&&!l.startsWith('#')).map(l=>{const i=l.indexOf('=');return [l.slice(0,i),l.slice(i+1)]}));
if(env.NEXT_PUBLIC_SUPABASE_URL!=='http://127.0.0.1:54321'||env.NEXT_PUBLIC_SITE_URL!=='http://localhost:3000')throw Error('Use the canonical local platform configuration (npm run dev).');
const liveReload=process.env.FITCOACH_DEV_RELOAD==='1',buildId=new Date().toISOString();
const platform=env.NEXT_PUBLIC_SITE_URL,db=createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
const sourceFile=path.join(root,'integrations/fitcoach-exercise-library/v1/exercises.json');
const approvalFile=path.join(out,'local-approval.json');
const approval=fs.existsSync(approvalFile)?JSON.parse(fs.readFileSync(approvalFile,'utf8')):null;
const localApplicationTesting=approval?.enabled===true;
if(localApplicationTesting&&approval.catalogueSha256!==createHash('sha256').update(fs.readFileSync(sourceFile)).digest('hex'))throw Error('The exercise catalogue changed; local testing approval must match its exact contents.');
const {data,error}=await db.from('v2_fit_library').select('id,slug,version,age_group,goal,experience,sports,locations,equipment,minutes,days,title,explanation,program,v2_fit_reviewers!inner(active)').eq('status','published').eq('v2_fit_reviewers.active',true);
if(error)throw Error('Cannot refresh the reviewed local catalogue. No stale or synthetic content will be substituted.');
const availability=await Promise.all(data.map(async row=>{const result=await db.rpc('v2_fit_sources_available',{p_program:row.program});if(result.error)throw Error('Cannot verify reviewed source exercise versions.');return result.data===true;}));
const catalogue=data.filter((_,i)=>availability[i]).map(row=>({id:row.id,content:Object.fromEntries(Object.entries(row).filter(([key])=>!['id','v2_fit_reviewers'].includes(key)))}));
const artwork=Object.fromEntries(['welcome.webp','welcome-home/team.webp'].map(file=>['/fitcoach/'+file,'data:image/webp;base64,'+fs.readFileSync(path.join(root,'public/fitcoach',file)).toString('base64')]));
let globalCss=fs.readFileSync(path.join(root,'src/app/globals.css'),'utf8');globalCss=globalCss.slice(globalCss.indexOf('@font-face'),globalCss.indexOf('.container'));
globalCss=globalCss.replace(/url\('\/(fonts\/(?:Manrope|Newsreader)\.ttf)'\)/g,(_,file)=>`url('data:font/ttf;base64,${fs.readFileSync(path.join(root,'public',file)).toString('base64')}')`);
for(const synthetic of [false,true]){
 const localTesting=localApplicationTesting&&!synthetic;
 const useSelector=synthetic||localTesting;
 const storageKey=synthetic?'atkind-fitcoach-library-test-v1':'atkind-fitcoach-device-v1';
 const result=await build({absWorkingDir:root,entryPoints:['src/lib/fitcoach-device-entry.tsx'],bundle:true,write:false,outdir:'device',format:'iife',platform:'browser',target:['es2022'],minify:true,jsx:'automatic',define:{'process.env.NODE_ENV':'"production"',__PLATFORM_ORIGIN__:JSON.stringify(platform),__SYNTHETIC__:JSON.stringify(synthetic),__LOCAL_APPLICATION_TESTING__:JSON.stringify(localTesting),__FITCOACH_DEV_RELOAD__:JSON.stringify(liveReload),__FITCOACH_BUILD_ID__:JSON.stringify(buildId)},plugins:[{
  name:'private-device-adapters',setup(b){
   b.onResolve({filter:/^next\/(link|image)$/},args=>({path:args.path,namespace:'device-shim'}));
   b.onLoad({filter:/.*/,namespace:'device-shim'},args=>({loader:'jsx',resolveDir:root,contents:args.path==='next/link'?`export default function Link(props){return <a {...props} rel="noreferrer"/>}`:`const artwork=${JSON.stringify(artwork)};export default function Image({unoptimized,src,...props}){if(!artwork[src])throw Error('Unknown FitCoach artwork');return <img {...props} src={artwork[src]}/>} `}));
   b.onResolve({filter:/^\/fitcoach\/(?:welcome-home|dashboard-home|unified-home|guided-workout)\/[a-z-]+\.webp$/},args=>({path:path.join(root,'public',args.path.slice(1)),namespace:'device-artwork'}));
   b.onLoad({filter:/.*/,namespace:'device-artwork'},args=>({contents:fs.readFileSync(args.path),loader:'dataurl'}));
   b.onResolve({filter:/fitcoach-v2-api$/},()=>({path:'adapter',namespace:'device-adapter'}));
   b.onLoad({filter:/.*/,namespace:'device-adapter'},()=>({loader:'ts',resolveDir:root,contents:`import {createDeviceFitCoach} from './src/lib/fitcoach-device';${useSelector?`import {${localTesting?'localApplicationProgramme':'packageProgramme'} as selectProgramme} from './src/lib/fitcoach-exercise-selector';`:''}export const fitcoachApi=createDeviceFitCoach(${JSON.stringify(useSelector?[]:catalogue)},{${useSelector?'programmeFactory:selectProgramme,':''}${localTesting?'requireSetupConfirmation:false,autoPlanSavedAssessment:true,':''}storage:{read:()=>localStorage.getItem(${JSON.stringify(storageKey)}),write:value=>localStorage.setItem(${JSON.stringify(storageKey)},value),clear:()=>localStorage.removeItem(${JSON.stringify(storageKey)})},exclusive:fn=>navigator.locks?navigator.locks.request(${JSON.stringify(storageKey)},()=>fn()):fn()});`}));
  }
 }]});
 const js=result.outputFiles.find(f=>f.path.endsWith('.js')).text.replaceAll('</script','<\\/script'),css=globalCss+result.outputFiles.find(f=>f.path.endsWith('.css')).text;
 const policy=`default-src 'none'; script-src 'sha256-${createHash('sha256').update(js).digest('base64')}'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src ${liveReload?"'self'":"'none'"}; form-action 'none'; base-uri 'none'; frame-ancestors 'none'; worker-src 'none'; object-src 'none'`;
 const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><title>FitCoach | Atkind Play${synthetic?' local test':''}</title><link rel="icon" href="data:,"><style>${css}</style></head><body><div id="fitcoach-root"></div><script>${js}</script></body></html>`;
 const name=synthetic?'synthetic':'reviewed';fs.writeFileSync(path.join(out,name+'.html'),html);fs.writeFileSync(path.join(out,name+'.policy'),policy);
}
const source=JSON.parse(fs.readFileSync(path.join(root,'integrations/fitcoach-exercise-library/v1/exercises.json'),'utf8'));
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({builtAt:buildId,liveReload,localApplicationTesting,reviewedProgrammes:catalogue.length,draftExerciseCount:source.exercises.length,sourceVersion:source.catalogueVersion,platformOrigin:platform,deviceOrigin:'http://fitcoach.localhost:3184',personalDataFetched:false},null,2));
console.log('Built isolated FitCoach: '+catalogue.length+' reviewed programmes; separate, labelled synthetic QA bundle. No user records read.');
