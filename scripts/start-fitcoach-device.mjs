import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import net from 'node:net';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),folder=path.join(root,'.local/fitcoach-device');
if(process.argv.includes('--serve')){
 const allowed='fitcoach.localhost:3184',watch=!process.argv.includes('--static'),clients=new Set();
 let artifacts=null,version='',lastError=null,building=false,again=false;
 const readArtifacts=()=>Object.fromEntries(['reviewed','synthetic'].map(name=>[name,{html:fs.readFileSync(path.join(folder,name+'.html')),csp:fs.readFileSync(path.join(folder,name+'.policy'),'utf8')}]));
 async function rebuild(){
  if(building){again=true;return;}building=true;
  try{
   await new Promise((resolve,reject)=>{const child=spawn(process.execPath,[path.join(root,'scripts/build-fitcoach-device.mjs')],{cwd:root,env:{...process.env,FITCOACH_DEV_RELOAD:'1'},windowsHide:true,stdio:'inherit'});child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(Error('FitCoach build failed; previous build remains available.')));});
   artifacts=readArtifacts();version=JSON.parse(fs.readFileSync(path.join(folder,'manifest.json'),'utf8')).builtAt;lastError=null;
   for(const client of clients)client.write('event: build\ndata: '+JSON.stringify({version})+'\n\n');
  }catch(error){lastError=error.message;console.error(lastError);}finally{building=false;if(again){again=false;void rebuild();}}
 }
 if(watch){await rebuild();if(!artifacts)throw Error('Initial FitCoach build failed.');}

 const server=http.createServer((request,response)=>{
  // No request/access logs, cookie processing, identifiers, forms or API routes.
  if(request.headers.host!==allowed){response.writeHead(421);response.end();return;}
  if(request.method!=='GET'&&request.method!=='HEAD'){response.writeHead(405);response.end();return;}
  const url=new URL(request.url,'http://'+allowed);
  if(watch&&url.pathname==='/__dev/status'){response.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});response.end(JSON.stringify({watch:true,version,building,error:lastError}));return;}
  if(watch&&url.pathname==='/__dev/events'&&request.method==='GET'){
   if(clients.size>=20){response.writeHead(503);response.end();return;}
   response.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-store','connection':'keep-alive','x-content-type-options':'nosniff'});clients.add(response);response.write('event: build\ndata: '+JSON.stringify({version})+'\n\n');request.on('close',()=>clients.delete(response));return;
  }
  const synthetic=url.pathname==='/local-testing';
  if(!['/','/local-testing'].includes(url.pathname)||url.search){response.writeHead(404);response.end();return;}
  const name=synthetic?'synthetic':'reviewed';
  try{
   const {html,csp}=watch?artifacts[name]:readArtifacts()[name];
   response.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','content-security-policy':csp,'referrer-policy':'no-referrer','permissions-policy':'camera=(), microphone=(), geolocation=(), browsing-topics=()','x-content-type-options':'nosniff','x-frame-options':'DENY','x-robots-tag':'noindex, nofollow'});
   response.end(request.method==='HEAD'?undefined:html);
  }catch{response.writeHead(503);response.end('Build the local FitCoach device app before starting.');}
 });
 if(watch){
  let debounce;const relevant=file=>/^(src[\\/]app[\\/]tools[\\/]fitcoach[\\/]|src[\\/]lib[\\/]fitcoach|src[\\/]app[\\/]globals\.css$|public[\\/](fitcoach|fonts)[\\/]|integrations[\\/]fitcoach-exercise-library[\\/]|scripts[\\/]build-fitcoach-device\.mjs$)/.test(file);
  for(const directory of ['src','public','integrations','scripts'])fs.watch(path.join(root,directory),{recursive:true},(_,file)=>{if(file&&relevant(directory+'/'+file)){clearTimeout(debounce);debounce=setTimeout(()=>void rebuild(),150);}});
  setInterval(()=>{for(const client of clients)client.write(': keepalive\n\n');},15000).unref();
 }
 server.listen(3184,'127.0.0.1',()=>console.log('Isolated FitCoach device service ready on loopback port 3184.'));
}else{
 if(process.argv.includes('--static')&&!fs.existsSync(path.join(folder,'reviewed.html')))throw Error('Run node scripts/build-fitcoach-device.mjs first.');
 const occupied=await new Promise(resolve=>{const socket=net.connect({host:'127.0.0.1',port:3184});socket.once('connect',()=>{socket.destroy();resolve(true)});socket.once('error',()=>resolve(false));});
 if(occupied){console.log('FitCoach device port 3184 is already running; no existing process was changed.');process.exit(0);}
 const log=path.join(root,'.local/logs');fs.mkdirSync(log,{recursive:true});
 const child=spawn(process.execPath,[fileURLToPath(import.meta.url),'--serve',...(process.argv.includes('--static')?['--static']:['--watch'])],{cwd:root,windowsHide:true,detached:true,stdio:['ignore',fs.openSync(path.join(log,'fitcoach-device.log'),'a'),fs.openSync(path.join(log,'fitcoach-device-error.log'),'a')]});child.unref();fs.writeFileSync(path.join(log,'fitcoach-device.pid'),String(child.pid));
 console.log('Starting private local FitCoach at http://fitcoach.localhost:3184 (PID '+child.pid+').');
}
