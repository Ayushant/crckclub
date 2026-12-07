// Docker Desktop can ignore a bridge's default host_binding_ipv4 option.
// During CLI startup, a private Windows named-pipe relay sets the explicit
// HostIp on our own container-create requests. It exits when startup finishes.
import http from 'node:http';
import net from 'node:net';
import {randomBytes} from 'node:crypto';

export async function localDockerLoopback(){
 const upstream='\\\\.\\pipe\\dockerDesktopLinuxEngine';
 const name='atkind-local-start-'+randomBytes(16).toString('hex');
 const socketPath='\\\\.\\pipe\\'+name;
 const server=http.createServer(async(request,response)=>{
  try{
   const chunks=[];for await(const chunk of request)chunks.push(chunk);
   let body=Buffer.concat(chunks);const url=new URL(request.url,'http://docker');
   if(request.method==='POST'&&/\/containers\/create$/.test(url.pathname)){
    const containerName=url.searchParams.get('name')||'';
    if(!/^supabase_[a-z0-9_-]+_(?:atkind-play-local|cricbuddy-next-local)$/.test(containerName)){
     response.writeHead(403);response.end('Only the approved development projects may create containers.');return;
    }
    const config=JSON.parse(body);
    for(const bindings of Object.values(config.HostConfig?.PortBindings||{}))for(const binding of bindings||[])binding.HostIp='127.0.0.1';
    body=Buffer.from(JSON.stringify(config));
   }
   const headers={...request.headers};delete headers['transfer-encoding'];headers['content-length']=String(body.length);
   const forwarded=http.request({socketPath:upstream,path:request.url,method:request.method,headers},result=>{response.writeHead(result.statusCode,result.headers);result.pipe(response);});
   forwarded.on('error',()=>{if(!response.headersSent)response.writeHead(502);response.end('Local Docker connection failed.');});
   forwarded.end(body);
  }catch{response.writeHead(502);response.end('Local Docker relay failed.');}
 });
 server.on('upgrade',(request,socket,head)=>{
  const target=net.connect(upstream,()=>{
   target.write(`${request.method} ${request.url} HTTP/${request.httpVersion}\r\n`+Object.entries(request.headers).map(([key,value])=>`${key}: ${value}\r\n`).join('')+'\r\n');
   if(head.length)target.write(head);socket.pipe(target);target.pipe(socket);
  });
  target.on('error',()=>socket.destroy());socket.on('error',()=>target.destroy());
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(socketPath,resolve);});
 return {host:`npipe:////./pipe/${name}`,close:()=>server.close()};
}
