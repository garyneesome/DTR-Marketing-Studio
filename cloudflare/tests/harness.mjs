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
 const sqlite=new DatabaseSync(':memory:');sqlite.exec(await readFile(new URL('../migrations/0001_workspace.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0002_buffer.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0003_buffer_receipts.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0004_metrics.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0005_av.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0006_mail.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0007_mail_delivery.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0008_mail_queue.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0009_mail_webhooks.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0010_ai.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0011_dex_weekly.sql',import.meta.url),'utf8'));
 const r2=new Map(),bufferCalls=[],bufferPosts=new Map(),mailCalls=[],behavior={unknown:false,rejected:false,uploadFailure:false,metricsUnavailable:false,mailUnknown:false,mailRejected:false};
 const env={ACCESS_TEAM_DOMAIN:team,ACCESS_AUD:aud,STUDIO_CREDENTIAL_KEY:'11'.repeat(32),
 DB:{prepare(sql){const stmt=sqlite.prepare(sql);return {bind(...args){return {async first(){return stmt.get(...args)||null},async all(){return {results:stmt.all(...args)}},async run(){const r=stmt.run(...args);return {meta:{changes:Number(r.changes)}}}}}}}},
 MEDIA:{async put(k,bytes,options){r2.set(k,{bytes:Buffer.from(bytes),mime:options?.httpMetadata?.contentType||''});},async get(k,options){const r=r2.get(k);if(!r)return null;const range=options?.range,b=range?r.bytes.subarray(range.offset,range.offset+range.length):r.bytes;return {body:new Uint8Array(b),size:r.bytes.length,arrayBuffer:async()=>Uint8Array.from(b).buffer};},async delete(keys){for(const k of Array.isArray(keys)?keys:[keys])r2.delete(k);}},
 ASSETS:{async fetch(req){const url=new URL(req.url);try{const contents=await readFile(new URL('../dist'+url.pathname,import.meta.url));return new Response(contents,{headers:{'content-type':url.pathname.endsWith('.js')?'application/javascript':url.pathname.endsWith('.css')?'text/css':url.pathname.endsWith('.svg')?'image/svg+xml':'application/json'}});}catch{return new Response('Not found',{status:404})}}}
 };
 const bufferFetch=async(url,init)=>{
  if(init.method!=='POST'||init.redirect!=='error')throw Error('Unexpected provider request');
  if(url==='https://uploads.buffer.com/uploads'){bufferCalls.push({query:'upload',key:init.headers.Authorization});if(behavior.uploadFailure)return Response.json({error:'fixture failure'},{status:403});return Response.json({id:'fixture-asset-'+bufferCalls.length,status:'ready',type:Buffer.from(init.headers['Upload-Metadata'].split(',')[0].split(' ')[1],'base64').toString().match(/\.(mp4|webm)$/)?'video':'image'},{status:201});}
  if(url!=='https://api.buffer.com')throw Error('Unexpected provider request');
  const query=JSON.parse(init.body).query,key=init.headers.Authorization;bufferCalls.push({query,key});
  if(query.includes('mutation')){
   if(env.STUDIO_ENABLE_BUFFER_PUBLISHING!=='yes')throw Error('Publishing fixture not enabled');
   const input=JSON.parse(init.body).variables.input;
   if(behavior.rejected)return Response.json({data:{createPost:{message:'Fixture rejected'}}});
   const post={id:'fixture-post-'+(bufferPosts.size+1),channelId:input.channelId,text:input.text,dueAt:input.dueAt||'2027-01-01T12:00:00Z',status:'scheduled',assets:[{id:(input.assets[0].image||input.assets[0].video).id}],schedulingType:'automatic'};
   bufferPosts.set(post.id,post);if(behavior.unknown)throw Error('Fixture response lost after creation');
   return Response.json({data:{createPost:{post}}});
  }
  if(query.includes('post(input:')){const match=query.match(/id: "([^"]+)"/);if(query.includes('metricsUpdatedAt')&&behavior.metricsUnavailable)return Response.json({errors:[{extensions:{code:'GRAPHQL_VALIDATION_FAILED'}}]});return Response.json({data:{post:bufferPosts.get(match?.[1])||null}});}
  if(query.includes('posts(first:')){const ids=JSON.parse(query.match(/channelIds: (\[[^\]]+\])/)[1]);return Response.json({data:{posts:{edges:[...bufferPosts.values()].filter(p=>p.status==='scheduled'&&ids.includes(p.channelId)).map(p=>({node:{channelId:p.channelId,dueAt:p.dueAt}})),pageInfo:{hasNextPage:false,endCursor:null}}}});}
  if(key!=='Bearer fixture-buffer-alice'&&key!=='Bearer fixture-buffer-bob')return Response.json({error:'Invalid key'},{status:401});
  if(query.includes('account { organizations'))return Response.json({data:{account:{organizations:[{id:'fixture-org',name:'Fixture workspace'}]}}});
  if(query.includes('channels(input:')&&query.includes('fixture-org'))return Response.json({data:{channels:[{id:'fixture-fb',name:'Fixture Facebook',service:'facebook',type:'page',hasActiveMemberDevice:false,metadata:null},{id:'fixture-ig',name:'Fixture Instagram',service:'instagram',type:'business',hasActiveMemberDevice:true,metadata:{defaultToReminders:false}},{id:'fixture-tt',name:'Fixture TikTok',service:'tiktok',type:'business',hasActiveMemberDevice:true,metadata:{defaultToReminders:false}}]}});
  throw Error('Unexpected Buffer query');
 };
 const mailFetch=async(url,init)=>{
  if(url==='https://challenges.cloudflare.com/turnstile/v0/siteverify')return Response.json({success:init.body.get('response')==='fixture-turnstile-token',hostname:'studio.example.test'});
  if(url!=='https://api.resend.com/emails'||init.method!=='POST'||init.redirect!=='error')throw Error('Unexpected mail request');
  if(init.headers.Authorization!=='Bearer re_fixture_key_123456')return Response.json({message:'fixture rejection'},{status:401});
  const payload=JSON.parse(init.body);mailCalls.push({payload,key:init.headers['Idempotency-Key']});if(behavior.mailUnknown)throw Error('fixture unknown outcome');if(behavior.mailRejected)return Response.json({error:'fixture rejection'},{status:422});return Response.json({id:'fixture-email-'+mailCalls.length});
 };
 const worker=createWorker({bufferFetch,mailFetch,verify:(r,e)=>authenticate(r,e,async url=>{if(url!==team+'/cdn-cgi/access/certs')throw Error('Unexpected JWKS request');return Response.json({keys:[jwk]});})});
 return {env,worker,sqlite,r2,bufferCalls,bufferPosts,mailCalls,behavior};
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
