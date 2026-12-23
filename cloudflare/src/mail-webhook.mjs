import {digest} from './auth.mjs';
import { mailScope } from './mail.mjs';
import { origin,connection,forwardEmailEnabled } from './mail-delivery.mjs';
const enc=new TextEncoder(),dec=new TextDecoder();
const result=data=>({data}),error=(message,status=400)=>({message,status});
const b64=a=>btoa(String.fromCharCode(...a)),unb64=v=>Uint8Array.from(atob(v),x=>x.charCodeAt(0));
const validSecret=x=>typeof x==='string'&&/^whsec_[A-Za-z0-9+/=_-]{20,200}$/.test(x);
const aad=(uid,scope,provider='resend')=>enc.encode('studio-'+provider+'-webhook-v1:'+uid+':'+scope);
const keyReady=e=>/^[a-f0-9]{64}$/i.test(e.STUDIO_CREDENTIAL_KEY||'');
async function cipher(env){return crypto.subtle.importKey('raw',Uint8Array.from(env.STUDIO_CREDENTIAL_KEY.match(/../g),v=>parseInt(v,16)),'AES-GCM',false,['encrypt','decrypt']);}
async function encrypt(env,uid,scope,secret,provider='resend'){const iv=crypto.getRandomValues(new Uint8Array(12)),bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(uid,scope,provider)},await cipher(env),enc.encode(secret));return b64(iv)+'.'+b64(new Uint8Array(bytes));}
async function decrypt(env,row,provider='resend'){const [iv,ct]=row.encrypted_secret.split('.');return dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(iv),additionalData:aad(row.user_id,row.scope,provider)},await cipher(env),unb64(ct)));}
const select=(env,uid,scope)=>env.DB.prepare('SELECT * FROM mail_webhooks WHERE user_id=? AND scope=?').bind(uid,scope).first();
export async function webhookReady(env,uid,scope){const r=await select(env,uid,scope);return !!r?.verified_at;}
export async function webhookSettings(env,uid,data){
 try{
  const w=await env.DB.prepare('SELECT body FROM workspaces WHERE user_id=?').bind(uid).first(),scope=await mailScope(uid,w?JSON.parse(w.body):null);
  if(!scope||data.get('scope')!==scope.key)return error('Business workspace changed.',409);
  const c=await connection(env,uid,scope.key),forward=c?.provider==='forwardemail';
  if(forward){
   const row=await env.DB.prepare('SELECT * FROM mail_forward_webhooks WHERE user_id=? AND scope=?').bind(uid,scope.key).first();
   if(data.get('action')==='mail_webhook_status')return result({provider:'forwardemail',available:!!origin(env)&&forwardEmailEnabled(env)&&!!c.encrypted_key,configured:!!row&&row.config_version===c.version,verifiedAt:row?.config_version===c.version?row.verified_at:'',url:origin(env)?origin(env)+'/mail-forward-webhook/'+c.slug:''});
   const secret=data.get('secret');
   if(!c.encrypted_key||!origin(env)||!forwardEmailEnabled(env)||typeof secret!=='string'||!/^[a-f0-9]{32,128}$/i.test(secret)||data.get('confirm')!=='yes')return error('Enter the Forward Email domain’s webhook verification key after setting its Bounce Webhook URL.');
   const encrypted=await encrypt(env,uid,scope.key,secret,'forwardemail');
   const r=await env.DB.prepare("INSERT INTO mail_forward_webhooks(user_id,scope,encrypted_secret,config_version) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM mail_connections WHERE user_id=? AND scope=? AND version=? AND provider='forwardemail') ON CONFLICT(user_id,scope) DO UPDATE SET encrypted_secret=excluded.encrypted_secret,config_version=excluded.config_version,verified_at=''").bind(uid,scope.key,encrypted,c.version,uid,scope.key,c.version).run();
   return r.meta.changes===1?result({saved:true}):error('Sender changed. Reopen email delivery.',409);
  }
  const row=await select(env,uid,scope.key);
  if(data.get('action')==='mail_webhook_status')return result({available:!!origin(env)&&keyReady(env)&&!!c?.encrypted_key&&c.provider!=='forwardemail',configured:!!row,verifiedAt:row?.verified_at||'',url:c&&origin(env)?origin(env)+'/mail-webhook/'+c.slug:''});
  if(!c?.encrypted_key||c.provider==='forwardemail'||!origin(env)||!keyReady(env)||!validSecret(data.get('secret'))||data.get('confirm')!=='yes')return error('Configure the sender and enter the webhook signing secret from Resend.');
  const encrypted=await encrypt(env,uid,scope.key,data.get('secret'));
  await env.DB.prepare("INSERT INTO mail_webhooks(user_id,scope,encrypted_secret) VALUES(?,?,?) ON CONFLICT(user_id,scope) DO UPDATE SET encrypted_secret=excluded.encrypted_secret,verified_at=''").bind(uid,scope.key,encrypted).run();
  return result({saved:true});
 }catch{return error('Webhook configuration could not be saved.',503);}
}
async function rawBody(req){
 if(Number(req.headers.get('content-length')||0)>65536)throw Error('size');
 const reader=req.body?.getReader();if(!reader)throw Error('empty');let total=0;const chunks=[];
 try{for(;;){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>65536){await reader.cancel();throw Error('size');}chunks.push(value);}}finally{reader.releaseLock();}
 const raw=new Uint8Array(total);let offset=0;for(const c of chunks){raw.set(c,offset);offset+=c.length;}return raw;
}
export async function verifyWebhook(req,secret){
 const id=req.headers.get('svix-id')||'',time=req.headers.get('svix-timestamp')||'',sigs=req.headers.get('svix-signature')||'';
 if(!/^[A-Za-z0-9_-]{1,150}$/.test(id)||!/^\d{10}$/.test(time)||Math.abs(Date.now()/1000-Number(time))>300||sigs.length>2000)return null;
 try{
  const raw=await rawBody(req),prefix=enc.encode(id+'.'+time+'.'),bytes=new Uint8Array(prefix.length+raw.length);bytes.set(prefix);bytes.set(raw,prefix.length);
  const key=await crypto.subtle.importKey('raw',unb64(secret.slice(6).replace(/-/g,'+').replace(/_/g,'/')),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  for(const sig of sigs.split(' ').slice(0,10))if(/^v1,[A-Za-z0-9+/]{43}=$/.test(sig)&&await crypto.subtle.verify('HMAC',key,unb64(sig.slice(3)),bytes))return {id,event:JSON.parse(dec.decode(raw))};
 }catch{}return null;
}
const allowed=new Set(['email.sent','email.delivered','email.delivery_delayed','email.bounced','email.complained','email.opened','email.clicked','email.failed','email.suppressed']);
const reply=(status)=>new Response(status===200?'OK':'Webhook could not be processed.',{status,headers:{'Cache-Control':'no-store','Content-Type':'text/plain; charset=utf-8'}});
export async function receiveWebhook(req,env){
 const url=new URL(req.url),slug=url.pathname.split('/')[2];
 if(req.method!=='POST'||url.origin!==origin(env)||!/^\/[a-z-]+\/[a-f0-9]{64}$/.test(url.pathname)||!keyReady(env))return reply(404);
 try{
  const conn=await env.DB.prepare('SELECT user_id,scope,version,provider FROM mail_connections WHERE slug=?').bind(slug).first();if(!conn)return reply(404);
  const row=await select(env,conn.user_id,conn.scope);if(!row)return reply(404);
  const verified=await verifyWebhook(req,await decrypt(env,row));if(!verified)return reply(400);
  const {event,id}=verified,d=event?.data,kind=event?.type;
  if(!allowed.has(kind))return reply(200);
  const provider=d?.email_id,address=Array.isArray(d?.to)&&d.to.length===1&&typeof d.to[0]==='string'?d.to[0].trim().toLowerCase():'';
  if(typeof provider!=='string'||!provider||provider.startsWith('forwardemail:')||provider.length>150||!address||address.length>254)return reply(200);
  const tags=d.tags||{},ref=typeof tags.studio_ref==='string'&&/^[a-f0-9]{64}$/.test(tags.studio_ref)&&tags.studio_scope===conn.scope?tags.studio_ref:'';
  const uid=conn.user_id,scope=conn.scope;
  // Never trust payload tags or address alone. Require a persisted provider ID
  // or the exact opaque reference stored before that one approved submission.
  const campaign=await env.DB.prepare("SELECT r.campaign_id,r.subscriber_id,r.email,r.provider_id,c.config_version FROM mail_recipients r JOIN mail_campaigns c ON c.id=r.campaign_id WHERE c.user_id=? AND c.scope=? AND r.email=? AND (r.provider_id=? OR (?<>'' AND r.send_ref=? AND r.status IN ('sending','uncertain') AND r.provider_id=''))").bind(uid,scope,address,provider,ref,ref).first();
  let source=campaign?'campaign':'';
  const test=!source?await env.DB.prepare("SELECT draft_id,config_version FROM mail_tests WHERE user_id=? AND scope=? AND recipient=? AND (provider_id=? OR (?<>'' AND send_ref=? AND provider_id=''))").bind(uid,scope,address,provider,ref,ref).first():null;
  if(test)source='test';
  const signup=!source?await env.DB.prepare("SELECT token_hash FROM mail_pending WHERE user_id=? AND scope=? AND email=? AND (provider_id=? OR (?<>'' AND token_hash=?))").bind(uid,scope,address,provider,ref,ref).first():null;
  if(signup)source='signup';
  const welcome=!source?await env.DB.prepare("SELECT subscriber_id,config_version FROM mail_welcome_jobs WHERE user_id=? AND scope=? AND email=? AND (provider_id=? OR (?<>'' AND send_ref=? AND status IN ('sending','uncertain') AND provider_id=''))").bind(uid,scope,address,provider,ref,ref).first():null;
  if(welcome)source='welcome';
  const preference=!source?await env.DB.prepare("SELECT subscriber_id,config_version FROM mail_preference_requests WHERE user_id=? AND scope=? AND email=? AND (provider_id=? OR (?<>'' AND token_hash=? AND provider_id=''))").bind(uid,scope,address,provider,ref,ref).first():null;
  if(preference)source='preference';
  if(!source)return reply(200);
  const stamp=Date.parse(event.created_at||'');if(!Number.isFinite(stamp)||stamp>Date.now()+300000)return reply(400);
  const hard=kind==='email.bounced'&&String(d.bounce?.type||'').toLowerCase()==='permanent';
  await env.DB.prepare('INSERT OR IGNORE INTO mail_delivery_events(user_id,scope,event_id,provider_id,source,config_version,campaign_id,subscriber_id,email,kind,event_at,hard_bounce) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').bind(uid,scope,id,provider,source,campaign?.config_version||test?.config_version||welcome?.config_version||preference?.config_version||0,campaign?.campaign_id||'',campaign?.subscriber_id||welcome?.subscriber_id||preference?.subscriber_id||'',address,kind,new Date(stamp).toISOString(),hard?1:0).run();
  // A verified event is not an inbox confirmation. It establishes that the
  // endpoint receives events for known sends, not that a human read an email.
  return reply(200);
 }catch{return reply(503);}
}

// Forward Email domain-key HMAC-SHA256 of the original bytes. Match an event
// only to an exact recorded provider submission (or opaque pre-send ref).
export async function verifyForwardWebhook(req,secret){
 const signature=req.headers.get('x-webhook-signature')||'';
 if(!/^[a-f0-9]{64}$/i.test(signature))return null;
 try{
  const raw=await rawBody(req),key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  const bytes=Uint8Array.from(signature.match(/../g),v=>parseInt(v,16));
  if(!await crypto.subtle.verify('HMAC',key,bytes,raw))return null;
  return JSON.parse(dec.decode(raw));
 }catch{return null;}
}
export async function receiveForwardWebhook(req,env){
 const url=new URL(req.url),slug=url.pathname.split('/')[2];
 if(req.method!=='POST'||url.origin!==origin(env)||!/^\/mail-forward-webhook\/[a-f0-9]{64}$/.test(url.pathname)||!keyReady(env))return reply(404);
 try{
  const conn=await env.DB.prepare('SELECT user_id,scope,version,provider FROM mail_connections WHERE slug=?').bind(slug).first();if(!conn)return reply(404);
  const uid=conn.user_id,scope=conn.scope,row=await env.DB.prepare('SELECT * FROM mail_forward_webhooks WHERE user_id=? AND scope=?').bind(uid,scope).first();if(!row)return reply(404);
  const event=await verifyForwardWebhook(req,await decrypt(env,row,'forwardemail'));if(!event)return reply(400);
  const eid=event.email_id,address=typeof event.recipient==='string'?event.recipient.trim().toLowerCase():'',stamp=Date.parse(event.bounced_at||''),category=String(event.bounce?.category||'').toLowerCase();
  if(typeof eid!=='string'||!eid||eid.length>136||!/^[-a-z0-9_]+$/i.test(eid)||!address||address.length>254||!Number.isFinite(stamp)||stamp>Date.now()+300000||stamp<Date.now()-30*86400000||!category)return reply(400);
  const provider='forwardemail:'+eid;
  const refs=Object.entries(event.headers||{}).filter(([k])=>k.toLowerCase()==='x-studio-reference');
  const maybe=refs.length===1?refs[0][1]:'',ref=typeof maybe==='string'&&/^[a-f0-9]{64}$/.test(maybe)?maybe:'';
  const campaign=await env.DB.prepare("SELECT r.campaign_id,r.subscriber_id,c.config_version FROM mail_recipients r JOIN mail_campaigns c ON c.id=r.campaign_id WHERE c.user_id=? AND c.scope=? AND c.config_version=? AND r.email=? AND (r.provider_id=? OR (?<>'' AND r.send_ref=? AND r.status IN ('sending','uncertain') AND r.provider_id=''))").bind(uid,scope,row.config_version,address,provider,ref,ref).first();
  const test=!campaign?await env.DB.prepare("SELECT draft_id,config_version FROM mail_tests WHERE user_id=? AND scope=? AND config_version=? AND recipient=? AND (provider_id=? OR (?<>'' AND send_ref=? AND provider_id=''))").bind(uid,scope,row.config_version,address,provider,ref,ref).first():null;
  const signup=!campaign&&!test?await env.DB.prepare("SELECT token_hash,config_version FROM mail_pending WHERE user_id=? AND scope=? AND config_version=? AND email=? AND (provider_id=? OR (?<>'' AND token_hash=?))").bind(uid,scope,row.config_version,address,provider,ref,ref).first():null;
  const welcome=!campaign&&!test&&!signup?await env.DB.prepare("SELECT subscriber_id,config_version FROM mail_welcome_jobs WHERE user_id=? AND scope=? AND config_version=? AND email=? AND (provider_id=? OR (?<>'' AND send_ref=? AND status IN ('sending','uncertain') AND provider_id=''))").bind(uid,scope,row.config_version,address,provider,ref,ref).first():null;
  const preference=!campaign&&!test&&!signup&&!welcome?await env.DB.prepare("SELECT subscriber_id,config_version FROM mail_preference_requests WHERE user_id=? AND scope=? AND config_version=? AND email=? AND (provider_id=? OR (?<>'' AND token_hash=? AND provider_id=''))").bind(uid,scope,row.config_version,address,provider,ref,ref).first():null;
  if(!campaign&&!test&&!signup&&!welcome&&!preference)return reply(200);
  const source=campaign?'campaign':test?'test':welcome?'welcome':preference?'preference':'signup',kind='email.bounced',hard=['block','recipient','spam','virus'].includes(category);
  const id='forward:'+await digest(enc.encode(JSON.stringify([provider,address,stamp,category])));
  await env.DB.prepare('INSERT OR IGNORE INTO mail_delivery_events(user_id,scope,event_id,provider_id,source,config_version,campaign_id,subscriber_id,email,kind,event_at,hard_bounce) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').bind(uid,scope,id,provider,source,row.config_version,campaign?.campaign_id||'',campaign?.subscriber_id||welcome?.subscriber_id||preference?.subscriber_id||'',address,kind,new Date(stamp).toISOString(),hard?1:0).run();
  if(conn.provider==='forwardemail'&&conn.version===row.config_version)await env.DB.prepare('UPDATE mail_forward_webhooks SET verified_at=? WHERE user_id=? AND scope=? AND config_version=? AND encrypted_secret=?').bind(new Date(stamp).toISOString(),uid,scope,row.config_version,row.encrypted_secret).run();
  return reply(200);
 }catch{return reply(503);}
}
