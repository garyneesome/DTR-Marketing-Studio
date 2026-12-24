import {accountPaused} from './account-activity.mjs';
import M from '../../assets/model.js';
import {messageBody,topicList} from './mail-topics.mjs';
import { digest } from './auth.mjs';
import { mailScope } from './mail.mjs';
const enc=new TextEncoder(),dec=new TextDecoder(),now=()=>new Date().toISOString();
const str=(v,n=200)=>typeof v==='string'?v.trim().slice(0,n):'';
const email=v=>{const s=str(v,254).toLowerCase();return /^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(s)?s:'';};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Only standalone, valid HTTP(S) lines become clickable links. Escape all
// editable wording and never interpret user-supplied HTML as markup.
function emailBody(value){
 return String(value||'').split('\n').map(line=>{
  const text=line.trim();
  try{const u=new URL(text);if(/^https?:\/\//i.test(text)&&!/[\s<>]/.test(text)&&['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&u.href.length<=500)return '<a href="'+esc(u.href)+'">'+esc(text)+'</a>';}catch{}
  return esc(line);
 }).join('<br>');
}

const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
const hash=v=>digest(enc.encode(v));
const b64=a=>{let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const result=data=>({data}),error=(message,status=400)=>({message,status});
const keyReady=e=>/^[a-f0-9]{64}$/i.test(e.STUDIO_CREDENTIAL_KEY||'');
export const mailEnabled=e=>e.STUDIO_ENABLE_EMAIL_DELIVERY==='yes'&&keyReady(e);
export const forwardEmailEnabled=e=>mailEnabled(e)&&e.STUDIO_ENABLE_FORWARD_EMAIL==='yes';
export const providerAvailable=(e,row)=>mailEnabled(e)&&(row?.provider!=='forwardemail'||forwardEmailEnabled(e));
export const campaignProviderReady=(e,row)=>providerAvailable(e,row)&&(row?.provider!=='forwardemail'||e.STUDIO_ENABLE_FORWARD_EMAIL_NEWSLETTERS==='yes');
export async function forwardWebhookReady(env,row){
 if(row?.provider!=='forwardemail')return true;
 const hook=await env.DB.prepare('SELECT verified_at,config_version FROM mail_forward_webhooks WHERE user_id=? AND scope=?').bind(row.user_id,row.scope).first();
 return !!hook?.verified_at&&hook.config_version===row.version;
}
export function origin(env){try{const u=new URL(env.STUDIO_MAIL_PUBLIC_ORIGIN);return u.protocol==='https:'&&u.origin===env.STUDIO_MAIL_PUBLIC_ORIGIN?u.origin:'';}catch{return '';}}
export const publicReady=env=>mailEnabled(env)&&!!origin(env)&&!!env.STUDIO_TURNSTILE_SITE_KEY&&!!env.STUDIO_TURNSTILE_SECRET;
const shaKey=(uid,scope,provider='resend',sender='')=>enc.encode(provider==='forwardemail'?'studio-mail-forwardemail-v1:'+uid+':'+scope+':'+sender:'studio-mail-resend-v1:'+uid+':'+scope);
async function cipher(env){return crypto.subtle.importKey('raw',Uint8Array.from(env.STUDIO_CREDENTIAL_KEY.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['encrypt','decrypt']);}
async function seal(env,uid,scope,key,provider,sender){const iv=crypto.getRandomValues(new Uint8Array(12)),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:shaKey(uid,scope,provider,sender)},await cipher(env),enc.encode(key));return 'v1.'+b64(iv)+'.'+b64(new Uint8Array(ct));}
async function openKey(env,row){const p=row.encrypted_key.split('.');if(p.length!==3||p[0]!=='v1')throw Error();return dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(p[1]),additionalData:shaKey(row.user_id,row.scope,row.provider,row.sender)},await cipher(env),unb64(p[2])));}
export const connection=(env,uid,scope)=>env.DB.prepare('SELECT * FROM mail_connections WHERE user_id=? AND scope=?').bind(uid,scope).first();
export const draftFor=(env,uid,scope,id)=>env.DB.prepare('SELECT * FROM mail_drafts WHERE user_id=? AND scope=? AND id=?').bind(uid,scope,id).first();
export async function reserveMailAttempt(env,row,at=new Date()){
 const stamp=at.toISOString(),day=stamp.slice(0,10),hour=stamp.slice(11,13),uid=row.user_id,scope=row.scope,forward=row.provider==='forwardemail';
 const scopeBucket=(forward?'forward-scope:':'scope:')+uid+':'+scope,installation=forward?'forward-installation':'installation',maximum=forward?30:10;
 const daily=forward?[[scopeBucket,Math.min(150,Math.max(1,row.daily_limit||20))],['forward-owner:'+uid,150],[installation,150]]:[[scopeBucket,20],[installation,80]];
 const hourly=[[scopeBucket+':hour:'+hour,Math.min(maximum,Math.max(1,row.hourly_limit||maximum))],[installation+':hour:'+hour,maximum]];
 const buckets=[...daily,...hourly];
 // Reserve every bucket together, or none. A deferred attempt must not
 // consume an otherwise available daily slot, even across concurrent workers.
 const sql='WITH limits(bucket,cap) AS (VALUES '+buckets.map(()=>'(?,?)').join(',')+') INSERT INTO mail_send_usage(bucket,day,attempts) SELECT bucket,?,1 FROM limits WHERE NOT EXISTS(SELECT 1 FROM limits l JOIN mail_send_usage u ON u.bucket=l.bucket AND u.day=? WHERE u.attempts>=l.cap) ON CONFLICT(bucket,day) DO UPDATE SET attempts=attempts+1';
 const r=await env.DB.prepare(sql).bind(...buckets.flat(),day,day).run();
 if(r.meta.changes===buckets.length)return {allowed:true};
 // A quota-denied request caused no provider call. The queue may safely
 // retry at the next UTC hour, or next UTC day when any daily cap is full.
 let dailyFull=false;
 for(const [bucket,limit] of daily){const used=await env.DB.prepare('SELECT attempts FROM mail_send_usage WHERE bucket=? AND day=?').bind(bucket,day).first();if((used?.attempts||0)>=limit)dailyFull=true;}
 const next=new Date(at);if(dailyFull){next.setUTCDate(next.getUTCDate()+1);next.setUTCHours(0,0,0,0);}else{next.setUTCHours(next.getUTCHours()+1,0,0,0);}
 return {allowed:false,retryAt:next.toISOString(),message:dailyFull?'Studio daily email limit reached.':'Studio hourly email limit reached.'};
}
export async function resend(env,row,payload,idempotency,fetcher){
 if(await accountPaused(env,row.user_id))return {state:'deferred',message:'Account activity paused.'};
 if(!providerAvailable(env,row)||row.provider==='forwardemail'&&!idempotency.startsWith('studio-test-')&&(!campaignProviderReady(env,row)||!await forwardWebhookReady(env,row)))return {state:'rejected',message:'This provider is not enabled for this delivery type.'};
 const latest=await connection(env,row.user_id,row.scope);
 if(!latest||latest.version!==row.version||latest.provider!==row.provider||latest.encrypted_key!==row.encrypted_key)return {state:'rejected',message:'Sender connection changed.'};
 const key=await openKey(env,row);
 const reserved=await reserveMailAttempt(env,row);if(!reserved.allowed)return {state:'deferred',retryAt:reserved.retryAt,message:reserved.message};
 if(await accountPaused(env,row.user_id))return {state:'deferred',message:'Account activity paused.'};
 try{
  if(row.provider==='forwardemail'){
   // Alias credentials only, not an account-wide token. Provider accepts
   // Nodemailer-style JSON. Accepted is queued, not confirmed delivery.
   const {from,to,subject,text,html,headers,attachments}=payload;
   const body={from,to,subject,text,html,headers:{...headers,'X-Studio-Reference':payload.tags?.find(t=>t.name==='studio_ref')?.value||''},attachments:attachments?.map(a=>({filename:a.filename,cid:a.content_id,content:a.content,encoding:'base64'}))};
   // No automatic retry or switching providers: unknown outcomes remain held.
   const res=await fetcher('https://api.forwardemail.net/v1/emails',{method:'POST',redirect:'error',headers:{Authorization:'Basic '+b64(enc.encode(row.sender+':'+key)),'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
   if(!res.ok)return {state:[400,401,403,422,429].includes(res.status)?'rejected':'uncertain',message:'Forward Email did not accept or confirm the request.'};
   if(Number(res.headers.get('content-length')||0)>1048576)return {state:'uncertain'};
   const j=await res.json(),id=j?.id;
   return typeof id==='string'&&id.length>0&&id.length<=136?{state:'accepted',id:'forwardemail:'+id}:{state:'uncertain'};
  }
  const res=await fetcher('https://api.resend.com/emails',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':idempotency},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
  if(!res.ok)return {state:res.status===429||[400,401,403,422].includes(res.status)?'rejected':'uncertain',message:'Email provider did not accept or confirm this request.'};
  const j=await res.json();return typeof j.id==='string'&&j.id.length<=150?{state:'accepted',id:j.id}:{state:'uncertain'};
 }catch{return {state:'uncertain'};}
}
const from=row=>row.brand.replace(/[<>\r\n"]/g,' ').slice(0,120)+' <'+row.sender+'>';
export async function renderMail(env,uid,draft,row,{test=false,unsubscribe='',subscribe='',contactAddress='',topics=[]}={}){
 const v=JSON.parse(draft.body),subject=(test?'[Private test] ':'')+v.subject,attachments=[],body=messageBody(v,{test,topics});
 let image='';
 if(v.imageId){
  const media=await env.DB.prepare('SELECT mime,bytes FROM private_media WHERE user_id=? AND id=?').bind(uid,v.imageId).first(),file=media&&await env.MEDIA.get('studio/'+uid+'/'+v.imageId);
  if(!file||file.size!==media.bytes||media.bytes>5500000)throw Error('Image unavailable');
  attachments.push({filename:'newsletter.'+({'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[media.mime]),content_id:'studio-artwork',content:b64(new Uint8Array(await file.arrayBuffer()))});
  image='<img src="cid:studio-artwork" alt="'+esc(v.imageAlt||'Newsletter artwork')+'" style="max-width:100%;height:auto;display:block;margin:12px 0">';
 }
 const cards=Array.isArray(v.products)?v.products:[],productText=cards.map(p=>p.title+'\nView current product details: '+p.link).join('\n\n');
 const productHTML=cards.map(p=>'<section style="margin:16px 0;padding:14px;border:1px solid #d8e4dd;border-radius:10px"><h2 style="font-size:18px;margin:0 0 10px">'+esc(p.title)+'</h2><p><a href="'+esc(p.link)+'">View current product details</a></p></section>').join('');
 const footer=test?'PRIVATE TEST · No subscriber has received this email. Subscription actions in this test are not live.':'You subscribed to '+row.brand+'. '+contactAddress;
 const links=test?'':(unsubscribe?'<p><a href="'+esc(unsubscribe)+'">Unsubscribe or manage interests</a>'+(subscribe?' · <a href="'+esc(subscribe)+'">Subscribe</a>':'')+'</p>':'');
 return {from:from(row),subject,...(unsubscribe?{headers:{'List-Unsubscribe':'<'+unsubscribe+'>','List-Unsubscribe-Post':'List-Unsubscribe=One-Click'}}:{}),text:body+(productText?'\n\n'+productText:'')+(v.link?'\n\n'+v.cta+': '+v.link:'')+'\n\n'+footer+(unsubscribe?'\nUnsubscribe: '+unsubscribe:'')+(subscribe?'\nSubscribe: '+subscribe:''),html:'<main style="font:16px/1.5 Arial;color:#172333;max-width:600px;margin:auto"><h1>'+esc(v.subject)+'</h1>'+(v.imagePosition==='below'?'':image)+'<p>'+emailBody(body)+'</p>'+(v.imagePosition==='below'?image:'')+productHTML+(v.link?'<p><a href="'+esc(v.link)+'">'+esc(v.cta||'Find out more')+'</a></p>':'')+'<hr><small>'+esc(footer)+'</small>'+links+'</main>',...(attachments.length?{attachments}:{})};
}
export async function deliveryAction(env,uid,identity,data,fetcher){
 try{
  const stored=await env.DB.prepare('SELECT body FROM workspaces WHERE user_id=?').bind(uid).first(),scope=await mailScope(uid,stored?JSON.parse(stored.body):null);
  if(!scope||data.get('scope')!==scope.key)return error('The business workspace changed. Reopen Email marketing.',409);
  const action=data.get('action'),row=await connection(env,uid,scope.key);
  if(action==='mail_delivery_status'){
   const draft=await draftFor(env,uid,scope.key,str(data.get('id'),36));
   const t=row&&draft?await env.DB.prepare('SELECT state,created_at FROM mail_tests WHERE user_id=? AND scope=? AND draft_id=? AND draft_revision=? AND config_version=?').bind(uid,scope.key,draft.id,draft.revision,row.version).first():null;
   return result({available:mailEnabled(env),forwardEmailAvailable:forwardEmailEnabled(env),provider:row?.provider||'resend',forwardEmailCampaignsEnabled:env.STUDIO_ENABLE_FORWARD_EMAIL_NEWSLETTERS==='yes',dailyLimit:row?.daily_limit||20,hourlyLimit:Math.min(row?.provider==='forwardemail'?30:10,row?.hourly_limit||(row?.provider==='forwardemail'?30:10)),publicAvailable:publicReady(env)&&campaignProviderReady(env,row)&&await forwardWebhookReady(env,row),connected:!!row?.encrypted_key&&providerAvailable(env,row),sender:row?.sender||'',verified:row?.verified===1,signupEnabled:row?.signup_enabled===1&&publicReady(env),signupTopics:topicList(row?.signup_topics_json),availableTopics:M.businessPreset(scope.profile).topics.slice(0,12),signupLink:row?.signup_enabled===1&&publicReady(env)?origin(env)+'/subscribe/'+row.slug:'',preferencesLink:row?.signup_enabled===1&&publicReady(env)?origin(env)+'/preferences/'+row.slug:'',testState:t?.state||'none',testAt:t?.created_at||'',recipient:identity.email||''});
  }
  if(action==='mail_delivery_disconnect'){if(data.get('confirm')!=='yes')return error('Confirm that you want to disconnect email delivery.');await env.DB.prepare("UPDATE mail_connections SET encrypted_key='',verified=0,signup_enabled=0,version=version+1 WHERE user_id=? AND scope=?").bind(uid,scope.key).run();await env.DB.prepare("UPDATE mail_webhooks SET verified_at='' WHERE user_id=? AND scope=?").bind(uid,scope.key).run();await env.DB.prepare("UPDATE mail_forward_webhooks SET verified_at='' WHERE user_id=? AND scope=?").bind(uid,scope.key).run();return result({saved:true});}
  if(!mailEnabled(env))return error('Email delivery has not been enabled by the Cloudflare administrator.',409);
  if(action==='mail_delivery_config'){
   const sender=email(data.get('sender')),key=str(data.get('key'),512),provider=data.get('provider')||'resend',limit=provider==='forwardemail'?Number(data.get('dailyLimit')||150):20,hourly=Number(data.get('hourlyLimit')||(provider==='forwardemail'?30:10));
   if(!sender||!Number.isInteger(hourly)||hourly<1||hourly>(provider==='forwardemail'?30:10)||!['resend','forwardemail'].includes(provider)||data.get('confirm')!=='yes'||provider==='resend'&&!/^re_[A-Za-z0-9_-]{8,500}$/.test(key)||provider==='forwardemail'&&(!forwardEmailEnabled(env)||!/^[\x21-\x7e]{12,128}$/.test(key)||!Number.isInteger(limit)||limit<1||limit>150))return error('Choose an enabled provider, verified sender, dedicated sending credential and valid limit.');
   if(row?.provider!==provider&&row&&await env.DB.prepare("SELECT id FROM mail_campaigns WHERE user_id=? AND scope=? AND state IN ('queued','paused') LIMIT 1").bind(uid,scope.key).first())return error('Cancel or finish existing queued newsletters before changing provider.',409);
   const encrypted=await seal(env,uid,scope.key,key,provider,sender);
   await env.DB.prepare('INSERT INTO mail_connections(user_id,scope,slug,brand,sender,encrypted_key,provider,daily_limit,hourly_limit) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id,scope) DO UPDATE SET brand=excluded.brand,sender=excluded.sender,encrypted_key=excluded.encrypted_key,provider=excluded.provider,daily_limit=excluded.daily_limit,hourly_limit=excluded.hourly_limit,version=mail_connections.version+1,verified=0,signup_enabled=0').bind(uid,scope.key,row?.slug||random(),scope.brand,sender,encrypted,provider,limit,hourly).run();
   await env.DB.prepare("UPDATE mail_webhooks SET verified_at='' WHERE user_id=? AND scope=?").bind(uid,scope.key).run();await env.DB.prepare("UPDATE mail_forward_webhooks SET verified_at='' WHERE user_id=? AND scope=?").bind(uid,scope.key).run();
   return result({saved:true});
  }
  if(!row?.encrypted_key||!providerAvailable(env,row))return error('Connect your enabled email provider first.',409);
  if(action==='mail_test_send'){
   const to=email(identity.email),id=str(data.get('id'),36),rev=Number(data.get('revision')),draft=await draftFor(env,uid,scope.key,id);
   if(!to||!draft||draft.revision!==rev||data.get('confirm')!=='yes')return error('Save and review your exact draft, then confirm your private test.',409);
   if(JSON.parse(draft.body).importedReview)return error('Review the imported draft, select the current subscriber interests and save before testing.',409);
   const sendRef=await hash(JSON.stringify([uid,scope.key,id,rev,row.version]));
   const payload={...await renderMail(env,uid,draft,row,{test:true}),to:[to],tags:[{name:'studio_scope',value:scope.key},{name:'studio_ref',value:sendRef}]};
   const claim=await env.DB.prepare("INSERT OR IGNORE INTO mail_tests(user_id,scope,draft_id,draft_revision,config_version,state,created_at,recipient,send_ref) VALUES(?,?,?,?,?,'pending',?,?,?)").bind(uid,scope.key,id,rev,row.version,now(),to,sendRef).run();
   if(claim.meta.changes!==1)return error('A test for this exact saved version already exists. Check the inbox and test record first.',409);
   let outcome;try{outcome=await resend(env,row,payload,'studio-test-'+sendRef,fetcher);}catch{outcome={state:'uncertain'};}
   if(outcome.state==='deferred'&&outcome.retryAt){
    await env.DB.prepare("DELETE FROM mail_tests WHERE user_id=? AND scope=? AND draft_id=? AND draft_revision=? AND config_version=? AND state='pending'").bind(uid,scope.key,id,rev,row.version).run();
    return error(outcome.message+' No message was sent. Try again after '+outcome.retryAt.slice(11,16)+' UTC.',429);
   }
   await env.DB.prepare('UPDATE mail_tests SET state=?,provider_id=? WHERE user_id=? AND scope=? AND draft_id=? AND draft_revision=? AND config_version=?').bind(outcome.state,outcome.id||'',uid,scope.key,id,rev,row.version).run();
   return result({state:outcome.state});
  }
  if(action==='mail_test_received'){
   if(data.get('confirm')!=='yes')return error('Confirm that the test arrived in your inbox.');
   const id=str(data.get('id'),36),rev=Number(data.get('revision')),draft=await draftFor(env,uid,scope.key,id);if(!draft||draft.revision!==rev)return error('Review the current draft.',409);
   const r=await env.DB.prepare("UPDATE mail_tests SET state='received' WHERE user_id=? AND scope=? AND draft_id=? AND draft_revision=? AND config_version=? AND state IN ('accepted','received')").bind(uid,scope.key,id,rev,row.version).run();
   if(r.meta.changes!==1)return error('No accepted test for this exact saved version.',409);
   await env.DB.prepare('UPDATE mail_connections SET verified=1 WHERE user_id=? AND scope=? AND version=?').bind(uid,scope.key,row.version).run();return result({saved:true});
  }
  if(action==='mail_unsubscribe_link'){
   const sub=await env.DB.prepare('SELECT id FROM mail_subscribers WHERE user_id=? AND scope=? AND id=?').bind(uid,scope.key,str(data.get('id'),36)).first();if(!sub||!origin(env))return error('Configure the public hostname and choose a contact from this business.',409);
   return result({link:await unsubscribeLink(env,uid,scope.key,sub.id)});
  }
  if(action==='mail_signup_toggle'){
   const on=data.get('mode')==='on';if(on&&(!campaignProviderReady(env,row)||!await forwardWebhookReady(env,row)||!publicReady(env)||row.verified!==1||data.get('confirm')!=='yes'))return error('Verify a private test and configure the public hostname and Turnstile first.',409);
   const allowed=M.businessPreset(scope.profile).topics.slice(0,12),topics=on?allowed:topicList(row.signup_topics_json);
   if(on&&!topics.length)return error('Set up business interests before enabling signup.');
   const saved=await env.DB.prepare('UPDATE mail_connections SET signup_enabled=?,signup_topics_json=? WHERE user_id=? AND scope=? AND version=? AND (?=0 OR verified=1)').bind(on?1:0,JSON.stringify(topics),uid,scope.key,row.version,on?1:0).run();
   return saved.meta.changes===1?result({saved:true}):error('The email connection changed. Reopen the signup settings.',409);
  }
  return error('Subscriber sending is not enabled in this build.',501);
 }catch{return error('Email provider setup is unavailable. No successful send was confirmed.',503);}
}
export async function unsubscribeLink(env,uid,scope,subscriberId){
 if(!origin(env))return '';
 const token=random(),tokenHash=await hash(token);
 await env.DB.prepare('INSERT INTO mail_unsubscribe_tokens(token_hash,user_id,scope,subscriber_id) VALUES(?,?,?,?)').bind(tokenHash,uid,scope,subscriberId).run();
 return origin(env)+'/unsubscribe/'+token;
}
export function publicPage(title,body,status=200,turnstile=false){
 const script=turnstile?'<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>':'';
 return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+esc(title)+'</title><style>body{font:17px/1.5 system-ui;color:#162333;background:#edf5f1;margin:0;padding:24px}main{max-width:500px;margin:auto;background:white;border-radius:18px;padding:22px}input:not([type=checkbox]),button{font:inherit;padding:12px;width:100%;box-sizing:border-box;border:1px solid #abc;border-radius:8px}button{background:#137855;color:white;border:0;font-weight:bold;margin:12px 0}label{display:block;margin:14px 0}fieldset{border:1px solid #c6d8cd;border-radius:12px;padding:12px}fieldset label{margin:4px 0;padding:9px;background:#f1f7f3;border-radius:8px}input[type=checkbox]{width:20px;height:20px;vertical-align:middle;margin-right:8px}legend{font-weight:bold}</style>'+script+'</head><body><main><h1>'+esc(title)+'</h1>'+body+'</main></body></html>',{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private,no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex,nofollow','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src https://challenges.cloudflare.com; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"}});
}
const generic=()=>publicPage('Check your inbox','<p>If this address is eligible, a confirmation email will arrive. You are not subscribed until you confirm it. If nothing arrives, check spam and try again later.</p>');
export async function publicMail(req,env,fetcher,readForm){
 const url=new URL(req.url),parts=url.pathname.split('/'),type=parts[1],token=parts[2];
 if(url.origin!==origin(env)||parts.length!==3||!/^[a-f0-9]{64}$/.test(token||''))return publicPage('Link unavailable','<p>This link is unavailable.</p>',404);
 const isPost=req.method==='POST';if(req.method!=='GET'&&!isPost)return publicPage('Link unavailable','<p>Unsupported request.</p>',405);
 try{
  if(type==='unsubscribe'){
   const row=await env.DB.prepare('SELECT * FROM mail_unsubscribe_tokens WHERE token_hash=?').bind(await hash(token)).first();
   if(!row)return publicPage('Link unavailable','<p>This link is unavailable.</p>',404);
   const subscriber=await env.DB.prepare('SELECT status,interest,topics_json,effective_topics,consent_at FROM mail_subscriber_topic_list WHERE user_id=? AND scope=? AND id=?').bind(row.user_id,row.scope,row.subscriber_id).first();
   const topics=subscriber?.status==='active'?topicList(subscriber.topics_json):[];
   if(!isPost)return publicPage('Unsubscribe','<p>Stop receiving marketing emails from this business.</p><form method="post"><button name="confirm" value="yes">Unsubscribe</button></form>'+(topics.length?'<hr><h2>Manage your interests</h2><p>Keep only the topics you want. Removing every topic unsubscribes you from all marketing.</p><form method="post">'+topics.map(t=>'<label><input type="checkbox" name="keep_topic" value="'+esc(t)+'" checked> '+esc(t)+'</label>').join('')+'<button name="preferences" value="yes">Save interests</button></form>':''));
   const form=await readForm(req,32000);
   if(form.get('preferences')==='yes'&&form.get('confirm')!=='yes'&&form.get('List-Unsubscribe')!=='One-Click'){
    if(req.headers.get('origin')!==url.origin||!topics.length)return publicPage('Interests unavailable','<p>Open your subscription link again.</p>',400);
    const keep=[...new Set(form.getAll('keep_topic'))];if(keep.some(t=>typeof t!=='string'||!topics.includes(t)))return publicPage('Interests unavailable','<p>You can only remove existing interests here.</p>',400);
    const saved=await env.DB.prepare("UPDATE mail_subscribers SET interest='',topics_json=?,status=?,withdrawn_at=? WHERE user_id=? AND scope=? AND id=? AND status='active' AND interest=? AND topics_json=? AND consent_at=?").bind(JSON.stringify(keep),keep.length?'active':'unsubscribed',keep.length?'':now(),row.user_id,row.scope,row.subscriber_id,subscriber.interest,subscriber.topics_json,subscriber.consent_at).run();
    return saved.meta.changes===1?publicPage(keep.length?'Interests saved':'Unsubscribed','<p>Your preference has been updated.</p>'):publicPage('Interests changed','<p>Reload your original link and try again.</p>',409);
   }
   if(form.get('confirm')!=='yes'&&form.get('List-Unsubscribe')!=='One-Click')return publicPage('Unsubscribe','<p>Confirm your choice.</p>',400);
   await env.DB.prepare("UPDATE mail_subscribers SET status='unsubscribed',withdrawn_at=? WHERE user_id=? AND scope=? AND id=? AND status='active'").bind(now(),row.user_id,row.scope,row.subscriber_id).run();
   return publicPage('Unsubscribed','<p>You will no longer receive marketing emails from this business.</p>');
  }
  if(type==='confirm'){
   const row=await env.DB.prepare('SELECT * FROM mail_pending WHERE token_hash=?').bind(await hash(token)).first(),conn=row&&await connection(env,row.user_id,row.scope),topics=topicList(row?.topics_json);
   const topicText=topics.length?'<p>Your selected interests:</p><ul>'+topics.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>':'<p>General marketing updates.</p>';
   if(!row||row.consumed||Date.parse(row.expires_at)<=Date.now()||!conn?.signup_enabled||!campaignProviderReady(env,conn)||!await forwardWebhookReady(env,conn)||conn.verified!==1||(row.config_version!==0&&row.config_version!==conn.version)||topics.some(t=>!topicList(conn.signup_topics_json).includes(t))||await env.DB.prepare('SELECT email FROM mail_suppressions WHERE user_id=? AND scope=? AND email=?').bind(row.user_id,row.scope,row.email).first())return publicPage('Link unavailable','<p>Request a fresh signup link from the business if needed.</p>',404);
   if(!isPost)return publicPage('Confirm subscription','<p>Confirm that you want to receive marketing emails from '+esc(conn.brand)+'.</p>'+topicText+'<form method="post"><button name="confirm" value="yes">Confirm subscription</button></form>');
   const form=await readForm(req,32000);if(req.headers.get('origin')!==url.origin||form.get('confirm')!=='yes')return publicPage('Confirmation required','<p>Use the confirmation button.</p>',400);
   const r=await env.DB.prepare('UPDATE mail_pending SET consumed=1 WHERE token_hash=? AND consumed=0 AND expires_at>? AND EXISTS(SELECT 1 FROM mail_connections c WHERE c.user_id=mail_pending.user_id AND c.scope=mail_pending.scope AND c.signup_enabled=1 AND c.verified=1 AND c.version=? AND c.signup_topics_json=?) AND NOT EXISTS(SELECT 1 FROM mail_suppressions s WHERE s.user_id=mail_pending.user_id AND s.scope=mail_pending.scope AND s.email=mail_pending.email)').bind(row.token_hash,now(),conn.version,conn.signup_topics_json).run();
   return r.meta.changes===1?publicPage('Subscription confirmed','<p>Thank you. You can unsubscribe at any time.</p>'):publicPage('Link unavailable','<p>This link was already used or expired.</p>',409);
  }
  if(type!=='subscribe'||!publicReady(env))return publicPage('Signup unavailable','<p>This signup page is not enabled.</p>',404);
  const row=await env.DB.prepare('SELECT * FROM mail_connections WHERE slug=? AND signup_enabled=1 AND verified=1').bind(token).first();
  if(!row||!campaignProviderReady(env,row)||!await forwardWebhookReady(env,row))return publicPage('Signup unavailable','<p>This signup page is not enabled.</p>',404);
  const offered=topicList(row.signup_topics_json);
  if(!isPost)return publicPage('Subscribe to '+row.brand,'<p>Receive useful updates and offers from '+esc(row.brand)+'. Confirm your email address before you join.</p><form method="post"><label>Email address<input type="email" required maxlength="254" name="email"></label>'+(offered.length?'<fieldset><legend>What would you like to hear about?</legend><p>Choose one or more interests.</p>'+offered.map(t=>'<label><input type="checkbox" name="topic" value="'+esc(t)+'"> '+esc(t)+'</label>').join('')+'</fieldset>':'')+'<label><input type="checkbox" required name="consent" value="yes"> I agree to receive marketing emails '+(offered.length?'about my selected interests ':'')+'from '+esc(row.brand)+'. I can unsubscribe at any time.</label><div class="cf-turnstile" data-sitekey="'+esc(env.STUDIO_TURNSTILE_SITE_KEY)+'"></div><button>Send confirmation link</button></form><p>Already subscribed? <a href="/preferences/'+esc(row.slug)+'">Manage your email preferences</a>.</p>',200,true);
  const form=await readForm(req,32000),address=email(form.get('email')),challenge=str(form.get('cf-turnstile-response'),2048),topics=[...new Set(form.getAll('topic'))];
  if(topics.length>12||topics.some(t=>typeof t!=='string'||!offered.includes(t))||offered.length&&!topics.length)return publicPage('Choose your interests','<p>Return to the signup form and choose at least one available interest.</p>',400);
  if(req.headers.get('origin')!==url.origin||!address||form.get('consent')!=='yes'||!challenge)return publicPage('Check the signup form','<p>Return to the form, consent and complete the verification.</p>',400);
  const verified=await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',redirect:'error',body:new URLSearchParams({secret:env.STUDIO_TURNSTILE_SECRET,response:challenge}),signal:AbortSignal.timeout(10000)});
  const check=await verified.json();if(!verified.ok||check.success!==true||check.hostname!==url.hostname)return publicPage('Verification failed','<p>Open the signup form and try again.</p>',400);
  await requestSignup(env,row,address,topics,fetcher);return generic();
 }catch{return publicPage('Request unavailable','<p>Please try later.</p>',503);}
}

// Shared consent-request flow for public forms and authenticated shop opt-ins.
export async function requestSignup(env,row,address,topics,fetcher,checkout=false){
 if(!email(address)||!publicReady(env)||!row.signup_enabled||row.verified!==1||!campaignProviderReady(env,row)||!await forwardWebhookReady(env,row)||await accountPaused(env,row.user_id))return;
  const existing=await env.DB.prepare('SELECT status FROM mail_subscribers WHERE user_id=? AND scope=? AND email=?').bind(row.user_id,row.scope,address).first();if(existing?.status==='active'||await env.DB.prepare('SELECT email FROM mail_suppressions WHERE user_id=? AND scope=? AND email=?').bind(row.user_id,row.scope,address).first())return;
  const size=await env.DB.prepare('SELECT COUNT(*) count FROM mail_subscribers WHERE user_id=? AND scope=?').bind(row.user_id,row.scope).first();if(size.count>=5000&&!existing)return;
  await env.DB.prepare('DELETE FROM mail_pending WHERE user_id=? AND scope=? AND expires_at<?').bind(row.user_id,row.scope,now()).run();
  const confirmation=random(),tokenHash=await hash(confirmation),created=now(),expires=new Date(Date.now()+86400000).toISOString();
  const claim=await env.DB.prepare("INSERT INTO mail_pending(user_id,scope,email,subscriber_id,token_hash,created_at,expires_at,topics_json,config_version) SELECT ?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM mail_connections WHERE user_id=? AND scope=? AND version=? AND signup_enabled=1 AND verified=1 AND signup_topics_json=?) ON CONFLICT(user_id,scope,email) DO UPDATE SET token_hash=excluded.token_hash,created_at=excluded.created_at,expires_at=excluded.expires_at,topics_json=excluded.topics_json,config_version=excluded.config_version,consumed=0 WHERE mail_pending.created_at<?").bind(row.user_id,row.scope,address,crypto.randomUUID(),tokenHash,created,expires,JSON.stringify(topics),row.version,row.user_id,row.scope,row.version,row.signup_topics_json,new Date(Date.now()-86400000).toISOString()).run();
  if(claim.meta.changes!==1)return;
  const link=origin(env)+'/confirm/'+confirmation;
  try{const sent=await resend(env,row,{from:from(row),to:[address],tags:[{name:'studio_scope',value:row.scope},{name:'studio_ref',value:tokenHash}],subject:'Confirm your subscription to '+row.brand,text:(checkout?'You requested marketing emails at checkout.\n':'')+'Confirm your subscription to '+row.brand+': '+link+(topics.length?'\nSelected interests: '+topics.join(', '):'')+'\nIf you did not request this, ignore this email.',html:(checkout?'<p>You requested marketing emails at checkout.</p>':'')+'<p>Confirm your subscription to '+esc(row.brand)+'.</p>'+(topics.length?'<p>Selected interests:</p><ul>'+topics.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>':'')+'<p><a href="'+esc(link)+'">Confirm subscription</a></p><p>If you did not request this, ignore this email.</p>'},'studio-optin-'+tokenHash,fetcher);if(sent.id)await env.DB.prepare('UPDATE mail_pending SET provider_id=? WHERE token_hash=?').bind(sent.id,tokenHash).run();else if(sent.state==='deferred'&&sent.retryAt)await env.DB.prepare("DELETE FROM mail_pending WHERE token_hash=? AND consumed=0 AND provider_id=''").bind(tokenHash).run();}catch{}
  return;
}
