// Creates only local SSO secrets. Existing Supabase credentials are never
// displayed or copied between applications. Both .env.local files stay ignored.
import fs from 'node:fs';
import {parseEnv} from 'node:util';
import {randomBytes,timingSafeEqual} from 'node:crypto';

const atkindPath='.env.local',buddyPath='.local/cricbuddy/.env.local';
const read=file=>fs.existsSync(file)?parseEnv(fs.readFileSync(file,'utf8')):{};
const atkind=read(atkindPath),buddy=read(buddyPath);
const first=atkind.CRICBUDDY_SSO_CLIENT_SECRET,second=buddy.ATKIND_SSO_CLIENT_SECRET;
if(first&&second&&(first.length!==second.length||!timingSafeEqual(Buffer.from(first),Buffer.from(second))))throw Error('SSO client secrets differ. Resolve the existing configuration without rotating identity keys.');
const shared=first||second||randomBytes(32).toString('base64url');
if(shared.length<32)throw Error('Existing SSO client secret is too short.');
function write(file,values){
 let content=fs.existsSync(file)?fs.readFileSync(file,'utf8'):'';
 for(const [name,value]of Object.entries(values)){
  const line=`${name}=${value}`;
  const re=new RegExp(`^${name}=.*$`,'m');
  content=re.test(content)?content.replace(re,()=>line):content.replace(/\s*$/,'')+'\n'+line+'\n';
 }
 fs.writeFileSync(file,content,{mode:0o600});
}
write(atkindPath,{CRICBUDDY_APP_ORIGIN:'http://localhost:4173',CRICBUDDY_SSO_CLIENT_SECRET:shared,ATKIND_V1_AI_ENABLED:'false'});
write(buddyPath,{ATKIND_PLAY_ORIGIN:'http://localhost:3000',CRICBUDDY_APP_ORIGIN:'http://localhost:4173',ATKIND_SSO_CLIENT_SECRET:shared,ATKIND_SSO_COOKIE_KEY:buddy.ATKIND_SSO_COOKIE_KEY||randomBytes(32).toString('base64url'),ATKIND_SSO_IDENTITY_KEY:buddy.ATKIND_SSO_IDENTITY_KEY||randomBytes(32).toString('base64url'),REQUIRE_AUTH:'true'});
console.log('Configured matching local SSO client secrets, independent cookie/identity keys, exact origins, and disabled paid AI. No secret values were printed.');
for(const [label,values,names]of [['Atkind',read(atkindPath),['NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY','SUPABASE_SECRET_KEY']],['CricBuddy',read(buddyPath),['SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY','SUPABASE_SECRET_KEY']]])console.log(label+' missing external settings: '+(names.filter(name=>!values[name]).join(', ')||'none'));
