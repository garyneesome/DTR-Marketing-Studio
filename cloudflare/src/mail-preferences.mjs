import {publicPage,origin,publicReady,campaignProviderReady,forwardWebhookReady,connection,resend} from './mail-delivery.mjs';
import {accountPaused} from './account-activity.mjs';
import {digest} from './auth.mjs';
import {topicList} from './mail-topics.mjs';
const enc=new TextEncoder(),now=()=>new Date().toISOString(),hex=x=>Array.from(x,v=>v.toString(16).padStart(2,'0')).join(''),hash=s=>digest(enc.encode(s));
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const generic=()=>publicPage('Check your inbox','<p>If the address belongs to an eligible subscription, a private preference link will arrive. No subscription changes have been made.</p>');
const missing=()=>publicPage('Link unavailable','<p>This link expired, was already used or no longer matches your subscription. Request a fresh preference link.</p>',404);
const canSend=async(env,c)=>!!(publicReady(env)&&c?.signup_enabled===1&&c.verified===1&&campaignProviderReady(env,c)&&await forwardWebhookReady(env,c)&&!await accountPaused(env,c.user_id));
export async function publicPreferences(req,env,fetcher,readForm){
 const url=new URL(req.url),[,type,token,...other]=url.pathname.split('/');
 if(url.origin!==origin(env)||other.length||!/^[a-f0-9]{64}$/.test(token||'')||!['GET','POST'].includes(req.method))return missing();
 try{
  if(type==='preferences'){
   const c=await env.DB.prepare('SELECT * FROM mail_connections WHERE slug=?').bind(token).first();
   if(!await canSend(env,c))return publicPage('Preferences unavailable','<p>Use the unsubscribe link in any previous newsletter to stop marketing emails.</p>',404);
   if(req.method==='GET')return publicPage('Manage emails from '+c.brand,'<p>Enter your subscription email address. We will send a private link to choose your interests or unsubscribe.</p><form method="post"><label>Email address<input type="email" name="email" required maxlength="254"></label><div class="cf-turnstile" data-sitekey="'+e(env.STUDIO_TURNSTILE_SITE_KEY)+'"></div><button>Send private preference link</button></form><p>Not subscribed? <a href="/subscribe/'+e(c.slug)+'">Join the newsletter</a>.</p>',200,true);
   const form=await readForm(req,32000),address=String(form.get('email')||'').trim().toLowerCase(),challenge=String(form.get('cf-turnstile-response')||'');
   if(req.headers.get('origin')!==url.origin||address.length>254||!/^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(address)||!challenge||challenge.length>2048)return publicPage('Check the form','<p>Enter a valid email and complete the verification.</p>',400);
   const verified=await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',redirect:'error',body:new URLSearchParams({secret:env.STUDIO_TURNSTILE_SECRET,response:challenge}),signal:AbortSignal.timeout(10000)});
   const check=await verified.json();if(!verified.ok||check.success!==true||check.hostname!==url.hostname)return publicPage('Verification failed','<p>Open the form and try again.</p>',400);
   const s=await env.DB.prepare("SELECT id,email,consent_at,topics_json,interest FROM mail_subscribers m WHERE user_id=? AND scope=? AND email=? AND status='active' AND NOT EXISTS(SELECT 1 FROM mail_suppressions x WHERE x.user_id=m.user_id AND x.scope=m.scope AND x.email=m.email)").bind(c.user_id,c.scope,address).first();
   if(!s)return generic();
   await env.DB.prepare('DELETE FROM mail_preference_requests WHERE user_id=? AND scope=? AND created_at<?').bind(c.user_id,c.scope,new Date(Date.now()-30*86400000).toISOString()).run();
   const created=now(),expires=new Date(Date.now()+1800000).toISOString(),key=hex(crypto.getRandomValues(new Uint8Array(32))),ref=await hash(key);
   const claim=await env.DB.prepare("INSERT INTO mail_preference_requests(user_id,scope,subscriber_id,email,token_hash,consent_at,topics_json,interest,config_version,created_at,expires_at) SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM mail_connections WHERE user_id=? AND scope=? AND version=? AND verified=1 AND signup_enabled=1) AND NOT EXISTS(SELECT 1 FROM mail_preference_requests WHERE user_id=? AND scope=? AND subscriber_id=? AND created_at>=?)").bind(c.user_id,c.scope,s.id,s.email,ref,s.consent_at,s.topics_json,s.interest,c.version,created,expires,c.user_id,c.scope,c.version,c.user_id,c.scope,s.id,new Date(Date.now()-3600000).toISOString()).run();
   if(claim.meta.changes!==1)return generic();
   const link=origin(env)+'/preferences-confirm/'+key,from=c.brand.replace(/[<>\r\n"]/g,' ').slice(0,120)+' <'+c.sender+'>';
   const sent=await resend(env,c,{from,to:[address],subject:'Your email preferences for '+c.brand,text:'Open this private link to manage your email subscription: '+link+'\nIt expires in 30 minutes. If you did not request it, ignore this email.',html:'<p>Manage your subscription to '+e(c.brand)+'.</p><p><a href="'+e(link)+'">Manage my email preferences</a></p><p>This private link expires in 30 minutes. If you did not request it, ignore this email.</p>',tags:[{name:'studio_scope',value:c.scope},{name:'studio_ref',value:ref}]},'studio-preferences-'+ref,fetcher);
   if(sent.id)await env.DB.prepare('UPDATE mail_preference_requests SET provider_id=? WHERE token_hash=?').bind(sent.id,ref).run();
   return generic();
  }
  if(type!=='preferences-confirm')return missing();
  const r=await env.DB.prepare('SELECT * FROM mail_preference_requests WHERE token_hash=?').bind(await hash(token)).first();
  if(!r||r.consumed||r.expires_at<=now())return missing();
  const c=await connection(env,r.user_id,r.scope),s=await env.DB.prepare("SELECT * FROM mail_subscriber_topic_list WHERE user_id=? AND scope=? AND id=? AND status='active' AND email=? AND consent_at=? AND interest=? AND topics_json=?").bind(r.user_id,r.scope,r.subscriber_id,r.email,r.consent_at,r.interest,r.topics_json).first();
  if(!s||!c||r.config_version!==c.version||await env.DB.prepare('SELECT email FROM mail_suppressions WHERE user_id=? AND scope=? AND email=?').bind(r.user_id,r.scope,r.email).first())return missing();
  const offered=topicList(c.signup_topics_json),current=topicList(s.effective_topics),available=await canSend(env,c);
  if(req.method==='GET')return publicPage('Your preferences · '+c.brand,'<p>Choose what you want to hear about. Your selection replaces the previous interests. You can always unsubscribe.</p>'+(available&&offered.length?'<form method="post"><fieldset><legend>Choose your interests</legend>'+offered.map(t=>'<label><input type="checkbox" name="topic" value="'+e(t)+'" '+(current.includes(t)?'checked':'')+'> '+e(t)+'</label>').join('')+'</fieldset><label><input type="checkbox" name="consent" value="yes" required> I want marketing emails about the selected interests.</label><button name="save" value="yes">Save preferences</button></form>':'<p>New interests cannot be added while signup is unavailable.</p>')+'<hr><form method="post"><button name="unsubscribe" value="yes">Unsubscribe from all emails</button></form>');
  const f=await readForm(req,32000),off=f.get('unsubscribe')==='yes',selected=off?[]:[...new Set(f.getAll('topic'))];
  if(req.headers.get('origin')!==url.origin||!off&&(!available||f.get('save')!=='yes'||f.get('consent')!=='yes'||!selected.length||selected.length>12||selected.some(t=>typeof t!=='string'||!offered.includes(t))))return publicPage('Review your preferences','<p>Choose at least one available interest and confirm consent, or unsubscribe.</p>',400);
  const saved=await env.DB.prepare("UPDATE mail_preference_requests SET consumed=1,selected_json=? WHERE token_hash=? AND consumed=0 AND expires_at>? AND EXISTS(SELECT 1 FROM mail_subscribers s WHERE s.user_id=mail_preference_requests.user_id AND s.scope=mail_preference_requests.scope AND s.id=mail_preference_requests.subscriber_id AND s.email=mail_preference_requests.email AND s.status='active' AND s.consent_at=mail_preference_requests.consent_at AND s.interest=mail_preference_requests.interest AND s.topics_json=mail_preference_requests.topics_json) AND NOT EXISTS(SELECT 1 FROM mail_suppressions x WHERE x.user_id=mail_preference_requests.user_id AND x.scope=mail_preference_requests.scope AND x.email=mail_preference_requests.email) AND EXISTS(SELECT 1 FROM mail_connections c WHERE c.user_id=mail_preference_requests.user_id AND c.scope=mail_preference_requests.scope AND c.version=mail_preference_requests.config_version AND (?=1 OR (c.signup_enabled=1 AND c.verified=1 AND c.signup_topics_json=?)))").bind(JSON.stringify(selected),r.token_hash,now(),off?1:0,c.signup_topics_json).run();
  return saved.meta.changes===1?publicPage(off?'Unsubscribed':'Preferences saved','<p>Your email preferences have been updated.</p>'):missing();
 }catch{return publicPage('Request unavailable','<p>Please try again later.</p>',503);}
}
