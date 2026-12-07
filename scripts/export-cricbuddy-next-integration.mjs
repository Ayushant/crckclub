// Export only reviewed source changes; never read an environment/key file.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const original='D:/cricbuddy/cricbuddy',native='.local/cricbuddy-next';
const output='integrations/cricbuddy-next';
const files=['lib/atkind-sso.ts','app/api/atkind/start/route.ts','app/api/atkind/callback/route.ts','app/api/atkind/logout/route.ts','components/AtkindReturnLink.tsx','lib/supabase/server.ts','lib/supabase/client.ts','lib/supabase/player.ts','lib/onboarding.ts','proxy.ts','types/database.ts','app/layout.tsx','app/page.tsx','app/onboarding/page.tsx','app/account/account-controls.tsx','app/api/tutor/route.ts','app/api/dictate/route.ts','app/api/tts/route.ts','app/api/onboarding/route.ts','app/api/account/profile/route.ts','app/api/account/topup/route.ts','app/api/home/complete-drill/route.ts'];
const digest=value=>createHash('sha256').update(value).digest('hex');
const lines=value=>value.replace(/\r\n/g,'\n').replace(/\n$/,'').split('\n');
const manifest=[],patch=[];
fs.mkdirSync(output,{recursive:true});
for(const file of files){
 const beforePath=path.join(original,file),after=fs.readFileSync(path.join(native,file),'utf8');
 const before=fs.existsSync(beforePath)?fs.readFileSync(beforePath,'utf8'):null;
 if(before===after)continue;
 manifest.push({file,originalSha256:before===null?null:digest(before),developmentSha256:digest(after)});
 const a=before===null?[]:lines(before),b=lines(after);
 patch.push(`diff --git a/${file} b/${file}`,...(before===null?['new file mode 100644']:[]),`--- ${before===null?'/dev/null':'a/'+file}`,`+++ b/${file}`,`@@ -${a.length?'1,'+a.length:'0,0'} +1,${b.length} @@`,...a.map(line=>'-'+line),...b.map(line=>'+'+line));
}
const exported=patch.join('\n')+'\n';
if(/sb_secret_[A-Za-z0-9_-]{24,}|eyJ[A-Za-z0-9_-]{60,}/.test(exported))throw Error('Unexpected embedded credential; export refused');
fs.writeFileSync(path.join(output,'original-next-development.patch'),exported);
fs.writeFileSync(path.join(output,'source-manifest.json'),JSON.stringify({source:original,note:'Matches the current original working tree, not its boilerplate Git HEAD. Apply only to a disposable development copy.',files:manifest},null,2)+'\n');
fs.mkdirSync(path.join(native,'supabase/local-development-migrations'),{recursive:true});
fs.mkdirSync(path.join(output,'local-development-migrations'),{recursive:true});
const migrationDir='.local/stacks/cricbuddy/supabase/migrations';
for(const file of fs.readdirSync(migrationDir).filter(file=>file.endsWith('.sql'))){
 fs.copyFileSync(path.join(migrationDir,file),path.join(output,'local-development-migrations',file));
 fs.copyFileSync(path.join(migrationDir,file),path.join(native,'supabase/local-development-migrations',file));
}
console.log(`Exported ${manifest.length} reviewed source changes and schema-only local migrations. No credentials or production records were exported.`);
