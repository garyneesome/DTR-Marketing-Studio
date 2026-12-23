import { DatabaseSync } from 'node:sqlite';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createWorker } from '../src/worker.mjs';
import { authenticate } from '../src/auth.mjs';
const team='https://studio-test.cloudflareaccess.com',aud='fixture-application';
const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',keys.publicKey),kid:'fixture',alg:'RS256',use:'sig'};
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
export async function token(subject='owner',changes={}){
 const now=Math.floor(Date.now()/1000),unsigned=encode({alg:'RS256',kid:'fixture'})+'.'+encode({iss:team,aud:[aud],exp:now+3600,nbf:now-1,sub:subject,email:subject+'@example.test',...changes});
 const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,Buffer.from(unsigned));return unsigned+'.'+Buffer.from(sig).toString('base64url');
}
export async function harness(){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec(await readFile(new URL('../migrations/0001_workspace.sql',import.meta.url),'utf8'));
 const r2=new Map();
 const env={ACCESS_TEAM_DOMAIN:team,ACCESS_AUD:aud,
 DB:{prepare(sql){const stmt=sqlite.prepare(sql);return {bind(...args){return {async first(){return stmt.get(...args)||null},async run(){const r=stmt.run(...args);return {meta:{changes:Number(r.changes)}}}}}}}},
 MEDIA:{async put(k,bytes,options){r2.set(k,{bytes:Buffer.from(bytes),mime:options.httpMetadata.contentType});},async get(k){const r=r2.get(k);return r?{body:new Uint8Array(r.bytes),size:r.bytes.length,arrayBuffer:async()=>Uint8Array.from(r.bytes).buffer}:null;}},
 ASSETS:{async fetch(req){const url=new URL(req.url);try{const contents=await readFile(new URL('../dist'+url.pathname,import.meta.url));return new Response(contents,{headers:{'content-type':url.pathname.endsWith('.js')?'application/javascript':url.pathname.endsWith('.css')?'text/css':url.pathname.endsWith('.svg')?'image/svg+xml':'application/json'}});}catch{return new Response('Not found',{status:404})}}}
 };
 const worker=createWorker({verify:(r,e)=>authenticate(r,e,async url=>{if(url!==team+'/cdn-cgi/access/certs')throw Error('Unexpected JWKS request');return Response.json({keys:[jwk]});})});
 return {env,worker,sqlite,r2};
}
export async function server(){
 const h=await harness();
 const node=createServer(async(req,res)=>{
  try{
   const body=[];for await(const chunk of req)body.push(chunk);
   const request=new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,...(req.method!=='GET'&&req.method!=='HEAD'?{body:Buffer.concat(body)}:{})});
   const response=await h.worker.fetch(request,h.env);res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
  }catch{res.writeHead(500);res.end('Fixture server error');}
 });
 await new Promise(resolve=>node.listen(0,'127.0.0.1',resolve));
 return {...h,origin:'http://127.0.0.1:'+node.address().port,close:()=>new Promise(resolve=>node.close(resolve))};
}
