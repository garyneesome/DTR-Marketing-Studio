import {accountPaused} from './account-activity.mjs';
import {migrationOpen,migrationChecking} from './mail-migration.mjs';
import {mailScope} from './mail.mjs';
import {connection,publicReady,campaignProviderReady,forwardWebhookReady,renderMail,resend,unsubscribeLink,origin} from './mail-delivery.mjs';
import {webhookReady} from './mail-webhook.mjs';
import {digest} from './auth.mjs';
const now=()=>new Date().toISOString(),str=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const result=data=>({data}),error=(message,status=409)=>({message,status});
const setting=(env,uid,scope)=>env.DB.prepare('SELECT * FROM mail_welcome_settings WHERE user_id=? AND scope=?').bind(uid,scope).first();
async function ready(env,uid,scope,c){
 return !!(env.STUDIO_ENABLE_NEWSLETTERS==='yes'&&publicReady(env)&&c?.verified===1&&c.signup_enabled===1&&campaignProviderReady(env,c)&&await forwardWebhookReady(env,c)&&(c.provider==='forwardemail'||env.STUDIO_REQUIRE_EMAIL_WEBHOOK!=='yes'||await webhookReady(env,uid,scope))&&!await accountPaused(env,uid)&&await migrationOpen(env,uid,scope));
}
export async function welcomeAction(env,uid,data){
 try{
  const stored=await env.DB.prepare('SELECT body FROM workspaces WHERE user_id=?').bind(uid).first(),scope=await mailScope(uid,stored?JSON.parse(stored.body):null);
  if(!scope||data.get('scope')!==scope.key)return error('The business changed. Reopen email marketing.');
  const c=await connection(env,uid,scope.key),w=await setting(env,uid,scope.key),available=await ready(env,uid,scope.key,c);
  if(data.get('action')==='mail_welcome_status'){
   const {results}=await env.DB.prepare('SELECT status,COUNT(*) count FROM mail_welcome_jobs WHERE user_id=? AND scope=? GROUP BY status').bind(uid,scope.key).all();
   return result({subject:w?.subject||'Welcome to '+scope.brand,body:w?.body||'Thank you for subscribing to '+scope.brand+'! We look forward to sharing news about the interests you selected.',contactAddress:w?.contact_address||'',enabled:!!w?.enabled,available,version:w?.version||0,counts:Object.fromEntries(results.map(r=>[r.status,r.count]))});
  }
  if(Number(data.get('version'))!==(w?.version||0))return error('Your welcome settings changed. Reopen the page.');
  const on=data.get('enabled')==='yes',subject=str(data.get('subject'),180),body=str(data.get('body'),6000),address=str(data.get('contactAddress'),500);
  if(!subject||!body||!address||/[\r\n]/.test(subject)||on&&(!available||data.get('confirm')!=='yes'))return error('Review the welcome message and business address, and enable verified sending first.',400);
  const r=await env.DB.prepare('INSERT INTO mail_welcome_settings(user_id,scope,config_version,enabled,subject,body,contact_address) SELECT ?,?,?,?,?,?,? WHERE ?=0 OR EXISTS(SELECT 1 FROM mail_connections WHERE user_id=? AND scope=? AND version=? AND verified=1 AND signup_enabled=1) ON CONFLICT(user_id,scope) DO UPDATE SET config_version=excluded.config_version,enabled=excluded.enabled,subject=excluded.subject,body=excluded.body,contact_address=excluded.contact_address,version=mail_welcome_settings.version+1 WHERE mail_welcome_settings.version=?').bind(uid,scope.key,c?.version||0,on?1:0,subject,body,address,on?1:0,uid,scope.key,c?.version||0,w?.version||0).run();
  return r.meta.changes===1?result({saved:true}):error('The sender or welcome settings changed. Review again.');
 }catch{return error('Welcome settings are unavailable.',503);}
}
const set=(env,j,status,id='')=>env.DB.prepare("UPDATE mail_welcome_jobs SET status=?,provider_id=? WHERE user_id=? AND scope=? AND subscriber_id=? AND status='sending'").bind(status,id,j.user_id,j.scope,j.subscriber_id).run();
async function current(env,j){
 const c=await connection(env,j.user_id,j.scope),w=await setting(env,j.user_id,j.scope);
 if(!w?.enabled||w.version!==j.settings_version||c?.version!==j.config_version||!await ready(env,j.user_id,j.scope,c))return null;
 const sub=await env.DB.prepare("SELECT id FROM mail_subscribers s WHERE user_id=? AND scope=? AND id=? AND email=? AND consent_at=? AND status='active' AND NOT EXISTS(SELECT 1 FROM mail_suppressions m WHERE m.user_id=s.user_id AND m.scope=s.scope AND m.email=s.email)").bind(j.user_id,j.scope,j.subscriber_id,j.email,j.consent_at).first();
 return sub?{c,w}:null;
}
export async function runWelcome(env,fetcher){
 if(env.STUDIO_ENABLE_NEWSLETTERS!=='yes'||!publicReady(env))return;
 await env.DB.prepare("UPDATE mail_welcome_jobs SET status='uncertain' WHERE status='sending' AND attempt_at<?").bind(new Date(Date.now()-180000).toISOString()).run();
 await env.DB.prepare("UPDATE mail_welcome_jobs SET status='skipped' WHERE status='pending' AND created_at<?").bind(new Date(Date.now()-86400000).toISOString()).run();
 const {results}=await env.DB.prepare("SELECT * FROM mail_welcome_jobs WHERE status='pending' AND (not_before='' OR not_before<=?) ORDER BY created_at LIMIT 1").bind(now()).all();
 for(const j of results){
  if(await migrationChecking(env,j.user_id,j.scope))continue;
  const ref=await digest(new TextEncoder().encode(JSON.stringify(['welcome',j.user_id,j.scope,j.subscriber_id])));
  const claimed=await env.DB.prepare("UPDATE mail_welcome_jobs SET status='sending',attempt_at=?,send_ref=? WHERE user_id=? AND scope=? AND subscriber_id=? AND status='pending' AND (not_before='' OR not_before<=?)").bind(now(),ref,j.user_id,j.scope,j.subscriber_id,now()).run();
  if(claimed.meta.changes!==1)continue;
  try{
   const live=await current(env,j);if(!live){await set(env,j,await migrationChecking(env,j.user_id,j.scope)?'pending':'skipped');continue;}
   const {c,w}=live,unsubscribe=await unsubscribeLink(env,j.user_id,j.scope,j.subscriber_id);
   const payload={...await renderMail(env,j.user_id,{body:JSON.stringify({subject:w.subject,body:w.body})},c,{unsubscribe,subscribe:origin(env)+'/subscribe/'+c.slug,contactAddress:w.contact_address}),to:[j.email],tags:[{name:'studio_scope',value:j.scope},{name:'studio_ref',value:ref}]};
   if(!unsubscribe||!await current(env,j)){await set(env,j,await migrationChecking(env,j.user_id,j.scope)?'pending':'skipped');continue;}
   const sent=await resend(env,c,payload,'studio-welcome-'+ref,fetcher);
   // Only a known quota denial is safe to retry; unknown sends stay held.
   if(sent.state==='deferred'&&sent.retryAt){await env.DB.prepare("UPDATE mail_welcome_jobs SET status='pending',not_before=? WHERE user_id=? AND scope=? AND subscriber_id=? AND status='sending'").bind(sent.retryAt,j.user_id,j.scope,j.subscriber_id).run();continue;}
   await set(env,j,sent.state==='deferred'?'skipped':sent.state,sent.id||'');
  }catch{await set(env,j,'uncertain');}
 }
}
