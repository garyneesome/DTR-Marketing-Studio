import M from '../../assets/model.js';
import { digest } from './auth.mjs';
const enc=new TextEncoder(),now=()=>new Date().toISOString();
const result=data=>({data}),error=(message,status=400)=>({message,status});
const str=(v,max=100)=>typeof v==='string'?v.trim().slice(0,max):'';
const mediaId=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const rowId=v=>typeof v==='string'&&/^[a-f0-9-]{36}$/.test(v);
const cleanURL=v=>{try{const u=new URL(v);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password&&u.href.length<=500?u.href:'';}catch{return '';}};
export async function mailScope(uid,state){
 if(!state?.businessProfile||!str(state.brand,120))return null;
 const key=M.bufferBusinessKey(state);if(!key)return null;
 return {key:await digest(enc.encode(JSON.stringify([uid,key]))),brand:str(state.brand,120),profile:M.businessProfile(state.businessProfile)};
}
const stateFor=async(env,uid)=>{const r=await env.DB.prepare('SELECT body FROM workspaces WHERE user_id=?').bind(uid).first();return r?JSON.parse(r.body):null;};
function sourcesFor(state){
 const campaigns=M.businessCampaignGroups(state).active;
 return campaigns.slice(-30).reverse().flatMap(c=>c.drafts.filter(d=>str(M.publicCaption(d),8000)).map(d=>({id:d.id,campaign:c.id,batch:d.batchId||'',title:str(c.name,120)+' · '+str(d.kind,60),text:str(M.publicCaption(d),8000),link:cleanURL(c.link),imageId:mediaId(d.imageId)?d.imageId:''}))).slice(0,40);
}
const draftRow=(r)=>({...JSON.parse(r.body),id:r.id,revision:r.revision,updatedAt:r.updated_at});
export async function mailStatus(env,uid,state){
 const scope=await mailScope(uid,state);if(!scope)return {signups:false,sending:false,identityMatches:false,deliveryCheck:'no-draft',queueState:'none'};
 const draft=await env.DB.prepare('SELECT id,revision FROM mail_drafts WHERE user_id=? AND scope=? ORDER BY updated_at DESC LIMIT 1').bind(uid,scope.key).first();
 const conn=await env.DB.prepare('SELECT version,verified,signup_enabled FROM mail_connections WHERE user_id=? AND scope=?').bind(uid,scope.key).first();
 const test=conn&&draft?await env.DB.prepare('SELECT state FROM mail_tests WHERE user_id=? AND scope=? AND draft_id=? AND draft_revision=? AND config_version=?').bind(uid,scope.key,draft.id,draft.revision,conn.version).first():null;
 const hook=await env.DB.prepare('SELECT verified_at FROM mail_webhooks WHERE user_id=? AND scope=?').bind(uid,scope.key).first();
 const campaign=await env.DB.prepare('SELECT state FROM mail_campaigns WHERE user_id=? AND scope=? ORDER BY created_at DESC LIMIT 1').bind(uid,scope.key).first();
 return {emailBrand:scope.brand,identityMatches:true,signups:env.STUDIO_ENABLE_EMAIL_DELIVERY==='yes'&&conn?.signup_enabled===1,sending:env.STUDIO_ENABLE_EMAIL_DELIVERY==='yes'&&env.STUDIO_ENABLE_NEWSLETTERS==='yes'&&!!env.STUDIO_MAIL_PUBLIC_ORIGIN&&!!env.STUDIO_TURNSTILE_SECRET&&!!env.STUDIO_TURNSTILE_SITE_KEY&&conn?.verified===1&&conn?.signup_enabled===1&&(env.STUDIO_REQUIRE_EMAIL_WEBHOOK!=='yes'||!!hook?.verified_at),deliveryCheck:test?.state==='received'?'receipt-confirmed':test?.state==='accepted'?'accepted':test?.state==='uncertain'?'uncertain':test?.state==='rejected'?'rejected':draft?'not-tested':'no-draft',queueState:campaign?.state||'none'};
}
export async function mailWeekly(env,uid,state){
 const scope=await mailScope(uid,state);if(!scope)return error('Select a business first.',409);
 const from=new Date(Date.now()-7*86400000).toISOString().slice(0,10),to=new Date(Date.now()-86400000).toISOString().slice(0,10),until=new Date().toISOString().slice(0,10);
 const counts=await env.DB.prepare("SELECT COALESCE(SUM(CASE WHEN status='active' THEN 1 ELSE 0 END),0) active, COALESCE(SUM(CASE WHEN substr(consent_at,1,10)>=? AND substr(consent_at,1,10)<? THEN 1 ELSE 0 END),0) joined, COALESCE(SUM(CASE WHEN status='unsubscribed' AND NOT EXISTS(SELECT 1 FROM mail_suppressions m WHERE m.user_id=mail_subscribers.user_id AND m.scope=mail_subscribers.scope AND m.email=mail_subscribers.email) AND substr(withdrawn_at,1,10)>=? AND substr(withdrawn_at,1,10)<? THEN 1 ELSE 0 END),0) withdrawn FROM mail_subscribers WHERE user_id=? AND scope=?").bind(from,until,from,until,uid,scope.key).first();
 return result({from,to,timezone:'UTC',checkedAt:now(),...counts,campaigns:[]});
}
export async function mailAction(env,uid,data){
 try{
  const state=await stateFor(env,uid),scope=await mailScope(uid,state);
  if(!scope)return error('Complete your business setup before opening Email marketing.',409);
  if(data.get('scope')!==scope.key)return error('Your business workspace has changed. Reload Email marketing before saving.',409);
  const action=data.get('action');
  if(action==='mail_home'){
   const {results:drafts}=await env.DB.prepare('SELECT * FROM mail_drafts WHERE user_id=? AND scope=? ORDER BY updated_at DESC LIMIT 50').bind(uid,scope.key).all();
   const {results:subscribers}=await env.DB.prepare('SELECT s.id,s.email,s.name,s.interest,s.consent_source,s.consent_at,s.status,s.withdrawn_at,m.reason suppression FROM mail_subscribers s LEFT JOIN mail_suppressions m ON m.user_id=s.user_id AND m.scope=s.scope AND m.email=s.email WHERE s.user_id=? AND s.scope=? ORDER BY consent_at DESC LIMIT 100').bind(uid,scope.key).all();
   const counts=await env.DB.prepare("SELECT COUNT(*) total,COALESCE(SUM(CASE WHEN status='active' THEN 1 ELSE 0 END),0) active FROM mail_subscribers WHERE user_id=? AND scope=?").bind(uid,scope.key).first();
   return result({drafts:drafts.map(draftRow),subscribers,counts,sendEnabled:false});
  }
  if(action==='mail_save_draft'){
   const existingId=str(data.get('id'),36),revision=Number(data.get('revision')||0),subject=str(data.get('subject'),180),body=str(data.get('body'),16000),topic=str(data.get('topic'),120),linkRaw=str(data.get('link'),500),link=cleanURL(linkRaw),cta=str(data.get('cta'),100),image=str(data.get('imageId'),64);
   if(!subject||!body||linkRaw&&!link||image&&!mediaId(image)||!Number.isSafeInteger(revision)||revision<0||existingId&&!rowId(existingId))return error('Enter a subject and email message, and check your optional link and image.');
   const previous=existingId?await env.DB.prepare('SELECT * FROM mail_drafts WHERE user_id=? AND scope=? AND id=?').bind(uid,scope.key,existingId).first():null;
   if(existingId&&(!previous||previous.revision!==revision))return error('This draft changed or belongs to another business. Reload it.',409);
   if(image&&previous&&JSON.parse(previous.body).imageId===image){}else if(image&&!sourcesFor(state).some(s=>s.imageId===image))return error('Choose artwork from this business’s saved social content.',409);
   if(image&&!await env.DB.prepare('SELECT id FROM private_media WHERE user_id=? AND id=?').bind(uid,image).first())return error('Saved artwork is missing. Select another image.',409);
   const value=JSON.stringify({subject,body,topic,link,cta,imageId:image,interest:str(data.get('interest'),120)});
   const id=existingId||crypto.randomUUID(),nextRevision=existingId?revision+1:1;
   const r=existingId?await env.DB.prepare('UPDATE mail_drafts SET body=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND scope=? AND id=? AND revision=?').bind(value,uid,scope.key,id,revision).run():
    await env.DB.prepare('INSERT INTO mail_drafts(user_id,scope,id,body) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM mail_drafts WHERE user_id=? AND scope=?)<50').bind(uid,scope.key,id,value,uid,scope.key).run();
   if(r.meta.changes!==1)return error('Draft limit reached or another tab saved first.',409);
   return result({draft:{...JSON.parse(value),id,revision:nextRevision,updatedAt:now()}});
  }
  if(action==='mail_confirm_contact'){
   const email=str(data.get('email'),254).toLowerCase(),name=str(data.get('name'),100),interest=str(data.get('interest'),120),source=str(data.get('source'),500);
   if(!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)||data.get('consent')!=='yes'||!source)return error('Record a valid email and evidence of genuine consent for this business.');
   const existing=await env.DB.prepare('SELECT status FROM mail_subscribers WHERE user_id=? AND scope=? AND email=?').bind(uid,scope.key,email).first();
   if(await env.DB.prepare('SELECT email FROM mail_suppressions WHERE user_id=? AND scope=? AND email=?').bind(uid,scope.key,email).first())return error('This address is suppressed by a delivery event. It cannot be manually re-added.',409);
   if(existing?.status==='unsubscribed')return error('This address unsubscribed. It cannot be re-added manually; wait for a new verified signup.',409);
   if(existing)return error('This address is already on this business list.',409);
   const r=await env.DB.prepare("INSERT OR IGNORE INTO mail_subscribers(user_id,scope,id,email,name,interest,consent_source,consent_at,status) SELECT ?,?,?,?,?,?,?,?,'active' WHERE (SELECT COUNT(*) FROM mail_subscribers WHERE user_id=? AND scope=?)<5000").bind(uid,scope.key,crypto.randomUUID(),email,name,interest,source,now(),uid,scope.key).run();
   return r.meta.changes===1?result({saved:true}):error('The contact could not be added. Check for an existing record or list limit.',409);
  }
  if(action==='mail_unsubscribe'){
   const id=str(data.get('id'),36);if(!rowId(id)||data.get('confirm')!=='yes')return error('Confirm the contact to unsubscribe.');
   const r=await env.DB.prepare("UPDATE mail_subscribers SET status='unsubscribed',withdrawn_at=? WHERE user_id=? AND scope=? AND id=? AND status='active'").bind(now(),uid,scope.key,id).run();
   return r.meta.changes===1?result({saved:true}):error('Active contact not found in this business.',404);
  }
  return error('Email delivery and public signup are not enabled in this preview. Nothing was sent.',501);
 }catch{return error('Email storage is unavailable. Previously saved drafts and contacts are unchanged.',503);}
}
export function mailConfig(state,scope,identity){
 const preset=M.businessPreset(scope.profile),col=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f;
 return {scope:scope.key,brand:scope.brand,profile:scope.profile,nonce:identity.nonce,ideas:M.businessStarterPlan(scope.profile).map(x=>({title:x.title,help:x.help,topic:x.genre})),topics:preset.topics,cta:preset.cta,defaultLink:cleanURL(state.defaultPromotionUrl),sources:sourcesFor(state),theme:{accent:col(state.studioTheme?.accent,preset.accent),background:col(state.studioTheme?.background,preset.background),ink:col(state.studioTheme?.text,preset.ink)}};
}
