// Canonical local development launcher. Never generates keys, resets/seeds data,
// applies migrations, invokes hosted services, or changes AI budgets/providers.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {fileURLToPath} from 'node:url';
import {spawn,execFileSync} from 'node:child_process';
import {localDockerLoopback} from './local-docker-loopback.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const local=path.join(root,'.local'),buddy=path.join(local,'cricbuddy-v2'),logs=path.join(local,'logs');
const stateFile=path.join(local,'platform-development.json'),origin='http://localhost:3000';
fs.mkdirSync(logs,{recursive:true});
const lockFile=path.join(local,'platform-start.lock');
if(fs.existsSync(lockFile)){let alive=false;try{process.kill(Number(fs.readFileSync(lockFile,'utf8')),0);alive=true;}catch{}if(alive)throw Error('Platform startup is already running.');fs.unlinkSync(lockFile);}
fs.writeFileSync(lockFile,String(process.pid),{flag:'wx'});process.on('exit',()=>{try{if(fs.readFileSync(lockFile,'utf8')===String(process.pid))fs.unlinkSync(lockFile);}catch{}});
const docker=path.join(process.env.LOCALAPPDATA,'Programs/DockerDesktop/resources/bin/docker.exe');
const cli=path.join(local,'tooling/node_modules/@supabase/cli-windows-x64/bin/supabase.exe');
const readEnv=file=>Object.fromEntries(fs.readFileSync(file,'utf8').split(/\r?\n/).filter(line=>line&&!line.startsWith('#')).map(line=>{const i=line.indexOf('=');return [line.slice(0,i),line.slice(i+1)];}));
const envFile=path.join(root,'.env.local'),buddyEnvFile=path.join(buddy,'.env.local');
const original=readEnv(envFile),originalBuddy=readEnv(buddyEnvFile);
if(original.NEXT_PUBLIC_SUPABASE_URL!=='http://127.0.0.1:54321'||originalBuddy.SUPABASE_URL!=='http://127.0.0.1:54421')throw Error('Only the two approved local databases are supported.');
if(!original.CRICBUDDY_SSO_CLIENT_SECRET||original.CRICBUDDY_SSO_CLIENT_SECRET!==originalBuddy.ATKIND_SSO_CLIENT_SECRET)throw Error('Existing local SSO secrets must match; no secret was changed.');
const backup=path.join(local,'backups','canonical-platform-'+new Date().toISOString().replace(/[:.]/g,'-'));
function save(file,contents){
 if(fs.readFileSync(file,'utf8')===contents)return false;
 const relative=path.relative(root,file);if(relative.startsWith('..'))throw Error('Configuration must remain in the canonical workspace.');
 const destination=path.join(backup,relative);fs.mkdirSync(path.dirname(destination),{recursive:true});fs.copyFileSync(file,destination);fs.writeFileSync(file,contents);return true;
}
function updateEnv(file,changes){let text=fs.readFileSync(file,'utf8');for(const [key,value]of Object.entries(changes)){const pattern=new RegExp('^'+key+'=.*$','m');text=pattern.test(text)?text.replace(pattern,key+'='+value):text.trimEnd()+'\n'+key+'='+value+'\n';}return save(file,text);}
const atkindChanged=updateEnv(envFile,{NEXT_PUBLIC_SITE_URL:origin}),buddyChanged=updateEnv(buddyEnvFile,{ATKIND_PLAY_ORIGIN:origin,ATKIND_SSO_IDENTITY_ISSUER:originalBuddy.ATKIND_SSO_IDENTITY_ISSUER||'http://localhost:3182'});
const stackFile=path.join(local,'stacks/atkind/supabase/config.jsonc'),config=JSON.parse(fs.readFileSync(stackFile,'utf8'));
if(config.project_id!=='atkind-play-local'||config.api.port!==54321||config.db.port!==54322||config.db.seed.enabled)throw Error('Unexpected local Atkind stack.');
config.auth.site_url=origin;config.auth.additional_redirect_urls=[...new Set([...config.auth.additional_redirect_urls.map(url=>url.replace('http://localhost:3182',origin)),origin+'/auth/callback'])];save(stackFile,JSON.stringify(config,null,2)+'\n');
if(process.argv.includes('--prepare-only')){console.log('Canonical local origins configured. Credentials/data unchanged.');process.exit(0);}
const processEnv={...process.env,PATH:path.dirname(docker)+path.delimiter+process.env.PATH};
execFileSync(docker,['version','--format','{{.Server.Version}}'],{env:processEnv,stdio:['ignore','pipe','pipe'],timeout:20000});
const dockerJson=args=>JSON.parse(execFileSync(docker,args,{env:processEnv,encoding:'utf8',stdio:['ignore','pipe','pipe']}));
async function health(port){try{return (await fetch('http://127.0.0.1:'+port+'/auth/v1/health',{signal:AbortSignal.timeout(3000)})).ok;}catch{return false;}}
async function run(command,args,label,env=processEnv){
 console.log(label+'...');const fd=fs.openSync(path.join(logs,label+'.log'),'a');
 try{await new Promise((resolve,reject)=>{const child=spawn(command,args,{cwd:root,env,windowsHide:true,stdio:['ignore',fd,fd]});const progress=setInterval(()=>console.log(label+' is still running; see .local/logs.'),30000);child.on('error',error=>{clearInterval(progress);reject(error);});child.on('exit',code=>{clearInterval(progress);if(code===0)resolve();else reject(Error(label+' failed. See its private local log.'));});});}finally{fs.closeSync(fd);}
}
let authNeedsRestart=false;
try{const values=dockerJson(['inspect','--format','{{json .Config.Env}}','supabase_auth_atkind-play-local']);authNeedsRestart=!values.includes('GOTRUE_SITE_URL='+origin)||!values.some(value=>value.startsWith('GOTRUE_URI_ALLOW_LIST=')&&value.includes(origin+'/auth/callback'));}catch{}
for(const [name,port,project]of [['atkind',54321,'atkind-play-local'],['cricbuddy',54421,'cricbuddy-next-local']]){
 if(await health(port)&&!(name==='atkind'&&authNeedsRestart))continue;
 const relay=await localDockerLoopback();
 try{
  const env={...processEnv,DOCKER_HOST:relay.host};delete env.DOCKER_CONTEXT;
  // Default stop retains existing data volumes. Never use --no-backup/--all.
  if(name==='atkind'&&authNeedsRestart)await run(cli,['stop','--workdir',path.join(local,'stacks',name)],'atkind-config-restart',env);
  await run(cli,['start','--workdir',path.join(local,'stacks',name),'--network-id',project+'-loopback'],name+'-supabase-start',env);
 }finally{relay.close();}
 if(!await health(port))throw Error(name+' local Auth is not healthy.');
}
function powershell(code){return execFileSync('powershell.exe',['-NoProfile','-Command',code],{encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','pipe']}).trim();}
function listener(port){const result=powershell(`$item=Get-NetTCPConnection -State Listen -LocalPort ${port} -ErrorAction SilentlyContinue | Select-Object -First 1; if($item){$p=Get-CimInstance Win32_Process -Filter "ProcessId=$($item.OwningProcess)"; $parent=Get-CimInstance Win32_Process -Filter "ProcessId=$($p.ParentProcessId)"; [pscustomobject]@{pid=$p.ProcessId;command=$p.CommandLine;parent=$parent.ProcessId;parentCommand=$parent.CommandLine}|ConvertTo-Json -Compress}; exit 0`);return result?JSON.parse(result):null;}
function stopOwned(item){powershell(`Stop-Process -Id ${Number(item.pid)} -ErrorAction Stop`);if(item.parentCommand?.includes(root)&&/next.*\bdev\b/.test(item.parentCommand))try{powershell(`Stop-Process -Id ${Number(item.parent)} -ErrorAction SilentlyContinue`);}catch{}}
function launch(name,folder,args,env=processEnv){const out=fs.openSync(path.join(logs,name+'-dev.log'),'a'),err=fs.openSync(path.join(logs,name+'-dev-error.log'),'a');const child=spawn(process.execPath,args,{cwd:folder,env,windowsHide:true,detached:true,stdio:['ignore',out,err]});child.unref();fs.closeSync(out);fs.closeSync(err);return child.pid;}
const previous=fs.existsSync(stateFile)?JSON.parse(fs.readFileSync(stateFile,'utf8')):{};
let next=listener(3000);
if(next&&!next.command.includes(path.join(root,'node_modules','next')))throw Error('Port 3000 belongs to another application. Nothing on that port was stopped.');
if(next&&(atkindChanged||!previous.canonical)){stopOwned(next);next=null;}
const old=listener(3182);if(old?.command.includes(path.join(root,'node_modules','next'))){stopOwned(old);console.log('Stopped superseded Atkind instance on 3182.');}
let fit=listener(3184);if(fit&&!fit.command.includes(path.join(root,'scripts','start-fitcoach-device.mjs')))throw Error('Port 3184 belongs to another application.');
if(fit&&!fit.command.includes('--watch')){stopOwned(fit);fit=null;}
let cricket=listener(4173);
if(cricket){
 const response=await fetch('http://localhost:4173/atkind-client.js');
 if(!response.ok||!Buffer.from(await response.arrayBuffer()).equals(fs.readFileSync(path.join(buddy,'public/atkind-client.js'))))throw Error('Port 4173 is not the approved CricBuddy checkout.');
 if(buddyChanged||previous.workflowVersion!==2){stopOwned(cricket);cricket=null;}
}
const processes={atkind:next?.pid??launch('atkind',root,[path.join(root,'node_modules/next/dist/bin/next'),'dev','--hostname','localhost','--port','3000']),fitcoach:fit?.pid??launch('fitcoach',root,[path.join(root,'scripts/start-fitcoach-device.mjs'),'--serve','--watch']),cricbuddy:cricket?.pid??launch('cricbuddy',buddy,['tools/serve.mjs'],{...processEnv,CRICBUDDY_DEV_WATCH:'1'})};
const listening=async(port,host)=>new Promise(resolve=>{const socket=net.connect({host,port});socket.once('connect',()=>{socket.destroy();resolve(true);});socket.once('error',()=>resolve(false));});
for(const [name,port,host]of [['atkind',3000,'localhost'],['fitcoach',3184,'127.0.0.1'],['cricbuddy',4173,'localhost']]){
 const deadline=Date.now()+90000;while(!await listening(port,host)){if(Date.now()>deadline)throw Error(name+' did not start. See .local/logs.');await new Promise(resolve=>setTimeout(resolve,500));}
}
fs.writeFileSync(stateFile,JSON.stringify({canonical:true,workflowVersion:2,source:root,entry:origin,cricbuddySource:buddy,processes,updatedAt:new Date().toISOString()},null,2));
console.log('Platform ready: '+origin+' | FitCoach: fitcoach.localhost:3184 (automatic rebuild/reload) | CricBuddy: localhost:4173.');
