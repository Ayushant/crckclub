// Real PostgreSQL test transport, restricted to the approved local Docker DB.
// Every test runs inside a transaction that is ALWAYS rolled back. Fixtures,
// including test-only content/reviewer records, never become visible to the app.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
export class FitCoachDockerDb {
  constructor(){
    const docker=path.join(process.env.LOCALAPPDATA,'Programs/DockerDesktop/resources/bin/docker.exe');
    this.child=spawn(docker,['exec','-i','supabase_db_atkind-play-local','sh','-c','exec psql -X -q -At -U postgres -d postgres 2>&1'],{windowsHide:true,stdio:['pipe','pipe','pipe']});
    this.buffer='';this.pending=null;
    this.child.stdout.on('data',chunk=>{
      this.buffer+=chunk.toString();
      if(this.pending&&this.buffer.includes(this.pending.marker)){
        const i=this.buffer.indexOf(this.pending.marker),body=this.buffer.slice(0,i);this.buffer=this.buffer.slice(i+this.pending.marker.length);
        const {resolve}=this.pending;this.pending=null;resolve(body.trim());
      }
    });
    this.child.on('error',error=>this.pending?.reject(error));
    this.child.on('exit',code=>{if(this.pending){this.pending.reject(Error('Local PostgreSQL test connection closed ('+code+').'));this.pending=null;}});
  }
  raw(sql){
    if(this.pending)throw Error('Sequential database test queries required.');
    const marker='FIT_END_'+randomBytes(12).toString('hex');
    return new Promise((resolve,reject)=>{
      this.pending={marker,resolve,reject};this.child.stdin.write(sql+'\n\\echo '+marker+'\n');
    });
  }
  async begin(){await this.raw('begin;');return this;}
  async query(sql,params=[]){
    const rendered=sql.replace(/\$(\d+)/g,(_,i)=>literal(params[Number(i)-1]));
    const rows=/^\s*select\b/i.test(rendered)||/\breturning\b/i.test(rendered);
    const text=await this.raw('savepoint fit_query;\n'+(rows?'with fit_result as ('+rendered+') select coalesce(jsonb_agg(to_jsonb(fit_result)),\'[]\') from fit_result;':rendered+';\nselect \'[]\';'));
    if(/ERROR:/.test(text)){await this.raw('rollback to savepoint fit_query; release savepoint fit_query;');throw Error(text);}
    await this.raw('release savepoint fit_query;');
    const line=text.split(/\r?\n/).filter(s=>s.startsWith('[')).at(-1);
    return {rows:JSON.parse(line||'[]')};
  }
  async close(){try{await this.raw('rollback;');}finally{this.child.stdin.end();}}
}
function literal(value){
 if(value===null||value===undefined)return 'null';
 if(typeof value==='number'){if(!Number.isFinite(value))throw Error('Invalid test value.');return String(value);}
 if(typeof value==='boolean')return value?'true':'false';
 if(Array.isArray(value))return value.length?'array['+value.map(literal).join(',')+']':'array[]::text[]';
 if(typeof value==='object')return literal(JSON.stringify(value))+'::jsonb';
 return "'"+String(value).replaceAll("'","''")+"'";
}
