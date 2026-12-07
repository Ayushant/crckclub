// Searches dotenv files; never logs values, bodies, headers, or key fingerprints.
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const dotenv=createRequire(new URL('../.local/cricbuddy-v2/package.json',import.meta.url))('dotenv');
const roots=['C:/','C:/Users/theay','D:/','C:/Users/theay/AppData/Local/Temp','C:/Users/theay/AppData/Roaming/Code','C:/Users/theay/AppData/Roaming/Cursor','C:/Users/theay/AppData/Roaming/Antigravity','C:/Users/theay/.codex/worktrees'];
const skip=new Set(['node_modules','.git','.next','.venv','venv','__pycache__','appdata','.codex','.agents','$recycle.bin','system volume information','windows','windows.old','program files','program files (x86)','programdata','users','$winreagent','recovery','intel','config.msi']);
const matches=[],archives=[];let directories=0,files=0,denied=0;
const destination=path.resolve('C:/Users/theay/crckclub.local/private/cricbuddy-providers.local.env');
function requiredValues(values){
 const open=Object.keys(values).find(k=>k==='OPENROUTER_API_KEY')||Object.keys(values).find(k=>/OPENROUTER.*(?:API_KEY|TOKEN)$/i.test(k));
 const inside=Object.keys(values).find(k=>k==='INWORLD_API_KEY')||Object.keys(values).find(k=>/INWORLD.*(?:API_KEY|AUTH|CREDENTIAL|API_KEY_BASE64)$/i.test(k));
 let inworld=String(values[inside]||'').trim().replace(/^Basic\s+/i,'');
 if(inworld.includes(':')&&!inworld.includes('${'))inworld=Buffer.from(inworld).toString('base64');
 return {OPENROUTER_API_KEY:String(values[open]||'').trim().replace(/^Bearer\s+/i,''),INWORLD_API_KEY:inworld};
}
function walk(folder){let entries;try{entries=fs.readdirSync(folder,{withFileTypes:true});directories++;}catch{denied++;return;}for(const e of entries){if(e.isSymbolicLink())continue;const file=path.join(folder,e.name);if(e.isDirectory()){if(!skip.has(e.name.toLowerCase()))walk(file);}else if(e.isFile()&&/(?:^\.?env(?:[. _-]|$)|\.env(?:[. _-]|$))/i.test(e.name)){try{if(fs.statSync(file).size>1000000)continue;files++;const values=dotenv.parse(fs.readFileSync(file)),required=requiredValues(values);if(Object.values(required).some(Boolean))matches.push({file,sourceFile:file,values:required});}catch{denied++;}}else if(e.isFile()&&/\.zip$/i.test(e.name)&&/cric|cricket|buddy/i.test(e.name))archives.push(file);}}
for(const root of roots)walk(root);
for(let i=matches.length-1;i>=0;i--)if(path.resolve(matches[i].sourceFile).toLowerCase()===destination.toLowerCase())matches.splice(i,1);
if(archives.length){
 const script=`import sys,json,zipfile,re\nfound=[]\nfor name in sys.argv[1:]:\n try:\n  with zipfile.ZipFile(name) as z:\n   for entry in z.infolist():\n    if entry.file_size<=1000000 and re.search(r'(?:^\\.?env(?:[. _-]|$)|\\.env(?:[. _-]|$))',entry.filename.split('/')[-1],re.I) and 'node_modules/' not in entry.filename:\n     text=z.read(entry).decode('utf-8',errors='replace')\n     if 'OPENROUTER' in text or 'INWORLD' in text:found.append({'archive':name,'entry':entry.filename,'text':text})\n except Exception:pass\nprint(json.dumps(found))`;
 try{const items=JSON.parse(execFileSync('C:/Program Files/Python312/python.exe',['-c',script,...archives],{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:60000,maxBuffer:20000000}));for(const item of items){const values=dotenv.parse(item.text),required=requiredValues(values);if(Object.values(required).some(Boolean))matches.push({file:item.archive+'::'+item.entry,sourceFile:item.archive,values:required});}}catch{console.log('Archive dotenv scan unavailable; no archive content was displayed.');}
}
matches.sort((a,b)=>{const score=x=>/cricbuddy|cricket/i.test(x.file)?0:/cric-nova/i.test(x.file)?1:2;return score(a)-score(b);});
console.log(JSON.stringify({searchedRoots:roots,directories,candidateEnvFiles:files,relatedArchives:archives.length,inaccessibleDirectoriesOrFiles:denied,matches:matches.map(m=>({file:m.file,OPENROUTER_API_KEY_present:!!m.values.OPENROUTER_API_KEY,INWORLD_API_KEY_present:!!m.values.INWORLD_API_KEY}))},null,2));
const usable=(name,value)=>value.length>=24&&!/^(?:your|replace|example|test|mock|dummy|placeholder|todo|<|\$\{)/i.test(value)&&(name==='OPENROUTER_API_KEY'?/^sk-or-[A-Za-z0-9_-]+$/.test(value):/^[A-Za-z0-9+/]+={0,2}$/.test(value)&&Buffer.from(value,'base64').toString('utf8').includes(':'));
const validated={};
for(const name of ['OPENROUTER_API_KEY','INWORLD_API_KEY']){
 const seen=new Set();for(const match of matches){const value=match.values[name];if(!usable(name,value)||seen.has(value))continue;seen.add(value);
  const url=name==='OPENROUTER_API_KEY'?'https://openrouter.ai/api/v1/key':'https://api.inworld.ai/tts/v1/voices';
  try{const r=await fetch(url,{redirect:'error',headers:{Authorization:(name==='OPENROUTER_API_KEY'?'Bearer ':'Basic ')+value},signal:AbortSignal.timeout(15000)});console.log(JSON.stringify({file:match.file,credential:name,validationHttpStatus:r.status,noGeneration:true}));if(r.ok){await r.body.cancel();validated[name]={value,file:match.file,sourceFile:match.sourceFile,sha:createHash('sha256').update(fs.readFileSync(match.sourceFile)).digest('hex')};break;}await r.body.cancel();}catch{console.log(JSON.stringify({file:match.file,credential:name,validation:'network-unavailable',noGeneration:true}));}
 }
}
if(Object.keys(validated).length){
 if(Object.values(validated).some(v=>path.resolve(v.file).toLowerCase()===destination.toLowerCase()))throw Error('Destination is a source file; original must remain untouched');
 const template='C:/Users/theay/crckclub/.local/private/cricbuddy-providers.local.env';
 let text=fs.existsSync(destination)?fs.readFileSync(destination,'utf8'):fs.readFileSync(template,'utf8');
 for(const [name,record]of Object.entries(validated)){const line=name+'='+JSON.stringify(record.value);const pattern=new RegExp('^\\s*(?:export\\s+)?'+name+'\\s*=.*$','m');text=pattern.test(text)?text.replace(pattern,()=>line):text.trimEnd()+'\n'+line+'\n';}
 fs.mkdirSync(path.dirname(destination),{recursive:true});fs.writeFileSync(destination,text,{mode:0o600});
 for(const record of Object.values(validated))if(createHash('sha256').update(fs.readFileSync(record.sourceFile)).digest('hex')!==record.sha)throw Error('Original source changed during discovery');
 console.log(JSON.stringify({copied:true,destination,sources:Object.fromEntries(Object.entries(validated).map(([k,v])=>[k,v.file])),originalFilesUnchanged:true,otherDestinationSettingsPreserved:true,keysPrinted:false}));
}
if(!validated.OPENROUTER_API_KEY||!validated.INWORLD_API_KEY){console.log(JSON.stringify({allRequiredCredentialsFound:false,OPENROUTER_API_KEY_valid:!!validated.OPENROUTER_API_KEY,INWORLD_API_KEY_valid:!!validated.INWORLD_API_KEY}));process.exitCode=2;}
