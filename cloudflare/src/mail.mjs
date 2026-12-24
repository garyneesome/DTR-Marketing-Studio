import {mailHistory} from './mail-history.mjs';
import {mailTransfer} from './mail-transfer.mjs';
import {storeImage} from './media.mjs';
import {newsletterProducts,checkPublicProduct,websiteHome} from './website.mjs';
import {parseSections,parseTopics,topicList} from './mail-topics.mjs';
import {mailMigration,migrationOpen} from './mail-migration.mjs';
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
function allSources(state){
 const campaigns=M.businessCampaignGroups(state).active;
 return campaigns.slice().reverse().flatMap(c=>c.drafts.filter(d=>!d.contactId&&M.promotionProfile(d.kind)&&str(M.publicCaption(d),8000)).map(d=>({id:d.id,campaign:c.id,batch:d.batchId||'',title:str(c.name,120)+' · '+str(d.kind,60),name:str(c.name,120),kind:d.kind,text:str(M.publicCaption(d),8000),link:cleanURL(d.post?.postLink||c.link),imageId:mediaId(d.imageId)?d.imageId:'',approved:d.approved===true,date:str(d.packageDate,10),batchLabel:str(d.batchLabel,100),identified:!!str(c.businessBrand||c.identity?.name,120),product:!!(c.nativeProductId||c.publicCatalogue),campaignDate:str(c.date,10)})));
}
function sourcesFor(state){return allSources(state).slice(0,40);}
const feed=s=>s.identified&&['Facebook post','Instagram post'].includes(s.kind)&&s.batch&&s.name&&s.text&&s.text.length<=2200;
const dexLabels=['Dex weekly promotion','Dex weekly drafts','Dex shop suggestion','Dex monthly promotion'];
const identifier=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(s);
function emailCopy(s){
 // Remove social-only hashtag lines and profile-link instructions, but never
 // rewrite factual claims or infer availability. Preserve the real destination.
 return s.text.split(/\n/).map(line=>line.trim()).filter(line=>!/^#[\w-]+(?:\s+#[\w-]+)*$/.test(line)&&!/^\s*(?:find (?:the|it) (?:link )?in (?:our|the|my) bio|link in (?:our|the|my) bio|check (?:our|the) profile link)[.!]?$/i.test(line)&&!(s.link&&line===s.link)).join('\n').trim();
}
async function dexSources(env,uid,state,data){
 const mode=data.get('mode'),sources=allSources(state).filter(feed);
 const pick=rows=>rows.sort((a,b)=>Number(b.approved)-Number(a.approved)||Number(!!b.imageId)-Number(!!a.imageId)||Number(b.kind==='Facebook post')-Number(a.kind==='Facebook post'))[0];
 let selected=[],period='';
 if(mode==='pairs'){
  let pairs;try{pairs=JSON.parse(String(data.get('pairs')||''));}catch{return error('That promotion link is invalid.');}
  if(!Array.isArray(pairs)||pairs.length<1||pairs.length>5||pairs.some(p=>!Array.isArray(p)||p.length!==2||!identifier(p[0])||!identifier(p[1]))||new Set(pairs.map(p=>p[0])).size!==pairs.length)return error('Choose up to five different saved promotions.');
  selected=pairs.map(([cid,bid])=>pick(sources.filter(s=>s.campaign===cid&&s.batch===bid)));
  if(selected.some(s=>!s))return error('A selected promotion is unavailable in this business. Return to Dex to select it again.',409);
 }else if(mode==='weekly'){
  const day=new Date().toISOString().slice(0,10),end=M.offsetDate(day,6),groups=new Map();
  for(const s of sources.filter(s=>dexLabels.includes(s.batchLabel)&&M.offsetDate(s.date,0)===s.date&&s.date>=day&&s.date<=end).sort((a,b)=>a.date.localeCompare(b.date))){
   if(!groups.has(s.campaign))groups.set(s.campaign,{batch:s.batch,rows:[]});const g=groups.get(s.campaign);if(g.batch===s.batch)g.rows.push(s);
  }
  selected=[...groups.values()].slice(0,5).map(g=>pick(g.rows));
 }else if(mode==='monthly'){
  // Use the remaining current UTC month, falling forward one month only if
  // it contains at least two different eligible promotions. No shop-stock
  // inference from old drafts; linked products require a separate fresh review.
  const today=new Date().toISOString().slice(0,10),start=today.slice(0,7);
  const next=new Date(today.slice(0,7)+'-01T00:00:00Z');next.setUTCMonth(next.getUTCMonth()+1);
  const nextMonth=next.toISOString().slice(0,7);
  const due=sources.filter(s=>!s.product&&dexLabels.includes(s.batchLabel)&&M.offsetDate(s.date,0)===s.date&&s.date>=today&&(!s.campaignDate||M.offsetDate(s.campaignDate,0)===s.campaignDate&&s.campaignDate>=today)).sort((a,b)=>a.date.localeCompare(b.date)||a.campaign.localeCompare(b.campaign)||a.batch.localeCompare(b.batch));
  for(const month of [start,nextMonth]){
   const groups=new Map();
   for(const s of due.filter(s=>s.date.slice(0,7)===month)){
    if(!groups.has(s.campaign))groups.set(s.campaign,{batch:s.batch,date:s.date,rows:[]});
    const g=groups.get(s.campaign);if(g.batch===s.batch&&g.date===s.date)g.rows.push(s);
   }
   if(groups.size<2)continue;
   selected=[...groups.values()].slice(0,8).map(g=>pick(g.rows));period=month;break;
  }
 }else return error('Choose a weekly or monthly roundup or selected promotions.');
 const rows=[];
 for(const s of selected){
  const image=s.imageId&&await env.DB.prepare('SELECT id FROM private_media WHERE user_id=? AND id=?').bind(uid,s.imageId).first()?s.imageId:'';
  rows.push({campaign:s.campaign,batch:s.batch,name:s.name,date:s.date,kind:s.kind,approved:s.approved,text:emailCopy(s)||s.name,link:s.link,imageId:image});
 }
 return result({rows,period});
}
const draftRow=(r)=>({...JSON.parse(r.body),id:r.id,revision:r.revision,updatedAt:r.updated_at});
export async function mailStatus(env,uid,state){
 const scope=await mailScope(uid,state);if(!scope)return {signups:false,sending:false,identityMatches:false,deliveryCheck:'no-draft',queueState:'none'};
 const draft=await env.DB.prepare('SELECT id,revision FROM mail_drafts WHERE user_id=? AND scope=? ORDER BY updated_at DESC LIMIT 1').bind(uid,scope.key).first();
 const conn=await env.DB.prepare('SELECT user_id,scope,version,verified,signup_enabled,provider FROM mail_connections WHERE user_id=? AND scope=?').bind(uid,scope.key).first();
 const test=conn&&draft?await env.DB.prepare('SELECT state FROM mail_tests WHERE user_id=? AND scope=? AND draft_id=? AND draft_revision=? AND config_version=?').bind(uid,scope.key,draft.id,draft.revision,conn.version).first():null;
 const hook=conn?.provider==='forwardemail'?await env.DB.prepare('SELECT verified_at FROM mail_forward_webhooks WHERE user_id=? AND scope=? AND config_version=?').bind(uid,scope.key,conn.version).first():await env.DB.prepare('SELECT verified_at FROM mail_webhooks WHERE user_id=? AND scope=?').bind(uid,scope.key).first();
 const campaign=await env.DB.prepare('SELECT state FROM mail_campaigns WHERE user_id=? AND scope=? ORDER BY created_at DESC LIMIT 1').bind(uid,scope.key).first();
 return {emailBrand:scope.brand,identityMatches:true,signups:env.STUDIO_ENABLE_EMAIL_DELIVERY==='yes'&&conn?.signup_enabled===1&&(conn.provider!=='forwardemail'||env.STUDIO_ENABLE_FORWARD_EMAIL==='yes'&&env.STUDIO_ENABLE_FORWARD_EMAIL_NEWSLETTERS==='yes'&&!!hook?.verified_at),sending:(conn?.provider!=='forwardemail'||env.STUDIO_ENABLE_FORWARD_EMAIL==='yes'&&env.STUDIO_ENABLE_FORWARD_EMAIL_NEWSLETTERS==='yes'&&!!hook?.verified_at)&&await migrationOpen(env,uid,scope.key)&&env.STUDIO_ENABLE_EMAIL_DELIVERY==='yes'&&env.STUDIO_ENABLE_NEWSLETTERS==='yes'&&!!env.STUDIO_MAIL_PUBLIC_ORIGIN&&!!env.STUDIO_TURNSTILE_SECRET&&!!env.STUDIO_TURNSTILE_SITE_KEY&&conn?.verified===1&&conn?.signup_enabled===1&&(env.STUDIO_REQUIRE_EMAIL_WEBHOOK!=='yes'||!!hook?.verified_at),deliveryCheck:test?.state==='received'?'receipt-confirmed':test?.state==='accepted'?'accepted':test?.state==='uncertain'?'uncertain':test?.state==='rejected'?'rejected':draft?'not-tested':'no-draft',queueState:campaign?.state||'none'};
}
export async function mailWeekly(env,uid,state){
 const scope=await mailScope(uid,state);if(!scope)return error('Select a business first.',409);
 const from=new Date(Date.now()-7*86400000).toISOString().slice(0,10),to=new Date(Date.now()-86400000).toISOString().slice(0,10),until=new Date().toISOString().slice(0,10);
 const counts=await env.DB.prepare("SELECT COALESCE(SUM(CASE WHEN status='active' THEN 1 ELSE 0 END),0) active, COALESCE(SUM(CASE WHEN substr(consent_at,1,10)>=? AND substr(consent_at,1,10)<? THEN 1 ELSE 0 END),0) joined, COALESCE(SUM(CASE WHEN status='unsubscribed' AND NOT EXISTS(SELECT 1 FROM mail_suppressions m WHERE m.user_id=mail_subscribers.user_id AND m.scope=mail_subscribers.scope AND m.email=mail_subscribers.email) AND substr(withdrawn_at,1,10)>=? AND substr(withdrawn_at,1,10)<? THEN 1 ELSE 0 END),0) withdrawn FROM mail_subscribers WHERE user_id=? AND scope=?").bind(from,until,from,until,uid,scope.key).first();
 return result({from,to,timezone:'UTC',checkedAt:now(),...counts,campaigns:[]});
}
export async function mailAction(env,uid,data,websiteFetch=fetch){
 try{
  const state=await stateFor(env,uid),scope=await mailScope(uid,state);
  if(!scope)return error('Complete your business setup before opening Email marketing.',409);
  if(data.get('scope')!==scope.key)return error('Your business workspace has changed. Reload Email marketing before saving.',409);
  const action=data.get('action');
  if(typeof action==='string'&&action.startsWith('mail_migration_'))return await mailMigration(env,uid,scope,data,websiteFetch);
  if(typeof action==='string'&&action.startsWith('mail_history_'))return await mailHistory(env,uid,scope,data);
  if(typeof action==='string'&&action.startsWith('mail_transfer_'))return await mailTransfer(env,uid,scope,data);
  if(action==='mail_dex_sources')return await dexSources(env,uid,state,data);
  if(action==='mail_products'){
   const r=await newsletterProducts(env,uid,state,websiteFetch);
   const live=await stateFor(env,uid);if((await mailScope(uid,live))?.key!==scope.key||websiteHome(env,live)!==websiteHome(env,state))return error('Business or website changed. Reopen Email marketing.',409);
   return r;
  }
  if(action==='mail_artwork_upload'){
   if(data.get('confirm')!=='yes')return error('Confirm you have permission to use this artwork.');
   const r=await storeImage(env,uid,data.get('image'));if(r.status)return r;
   if((await mailScope(uid,await stateFor(env,uid)))?.key!==scope.key)return error('Business changed. Reopen Email marketing.',409);
   await env.DB.prepare('INSERT OR IGNORE INTO mail_artwork(user_id,scope,image_id,label) VALUES(?,?,?,?)').bind(uid,scope.key,r.data.id,str(data.get('label'),100)||'Uploaded newsletter artwork').run();
   return result({id:r.data.id});
  }
  if(action==='mail_home'){
   const {results:drafts}=await env.DB.prepare('SELECT * FROM mail_drafts WHERE user_id=? AND scope=? ORDER BY updated_at DESC LIMIT 50').bind(uid,scope.key).all();
   const {results:subscribers}=await env.DB.prepare('SELECT s.id,s.email,s.name,s.interest,s.topics_json,s.consent_source,s.consent_at,s.status,s.withdrawn_at,m.reason suppression FROM mail_subscribers s LEFT JOIN mail_suppressions m ON m.user_id=s.user_id AND m.scope=s.scope AND m.email=s.email WHERE s.user_id=? AND s.scope=? ORDER BY consent_at DESC LIMIT 100').bind(uid,scope.key).all();
   const counts=await env.DB.prepare("SELECT COUNT(*) total,COALESCE(SUM(CASE WHEN status='active' THEN 1 ELSE 0 END),0) active FROM mail_subscribers WHERE user_id=? AND scope=?").bind(uid,scope.key).first();
   const {results:uploads}=await env.DB.prepare('SELECT a.image_id id,a.label FROM mail_artwork a JOIN private_media m ON m.user_id=a.user_id AND m.id=a.image_id WHERE a.user_id=? AND a.scope=? ORDER BY a.created_at DESC LIMIT 50').bind(uid,scope.key).all();
   return result({artwork:uploads,drafts:drafts.map(draftRow),subscribers:subscribers.map(s=>({...s,topics:topicList(s.topics_json)})),counts,sendEnabled:false,migrationBlocked:!await migrationOpen(env,uid,scope.key)});
  }
  if(action==='mail_save_draft'){
   const existingId=str(data.get('id'),36),revision=Number(data.get('revision')||0),subject=str(data.get('subject'),180),body=str(data.get('body'),16000),topic=str(data.get('topic'),120),linkRaw=str(data.get('link'),500),link=cleanURL(linkRaw),cta=str(data.get('cta'),100),image=str(data.get('imageId'),64);
   const sections=parseSections(data.get('sections'),M.businessPreset(scope.profile).topics),position=data.get('imagePosition')||'above',alt=str(data.get('imageAlt'),140);
   let refs;try{refs=JSON.parse(data.get('products')||'[]');}catch{return error('Choose products from the verified shop list.');}
   if(!Array.isArray(refs)||refs.length>3||refs.some(p=>!p||!Number.isSafeInteger(p.id)||p.id<=0||typeof p.link!=='string'||p.link.length>500)||new Set(refs.map(p=>p.id)).size!==refs.length||!['above','below'].includes(position))return error('Choose up to three distinct products and an image position.');

   if(sections===null||sections.length&&(image||linkRaw||refs.length||data.get('interest')||body.length+sections.reduce((n,s)=>n+s.title.length+s.text.length,0)>16000))return error('Choose a confirmed interest for every section and keep the shared introduction general. Personalised emails cannot include a shared image or button.');
   if(!subject||!body||linkRaw&&!link||image&&!mediaId(image)||!Number.isSafeInteger(revision)||revision<0||existingId&&!rowId(existingId))return error('Enter a subject and email message, and check your optional link and image.');
   const previous=existingId?await env.DB.prepare('SELECT * FROM mail_drafts WHERE user_id=? AND scope=? AND id=?').bind(uid,scope.key,existingId).first():null;
   if(existingId&&(!previous||previous.revision!==revision))return error('This draft changed or belongs to another business. Reload it.',409);
   const original=previous&&JSON.parse(previous.body);
   if(original?.importedReview&&(original.sections?.length?sections.length!==original.sections.length:!M.businessPreset(scope.profile).topics.includes(data.get('interest'))))return error('Choose an appropriate current subscriber interest for the imported email. Personalised sections must each keep a reviewed interest.',409);

   if(image&&previous&&JSON.parse(previous.body).imageId===image){}else if(image&&!allSources(state).some(s=>s.imageId===image)&&!await env.DB.prepare('SELECT image_id FROM mail_artwork WHERE user_id=? AND scope=? AND image_id=?').bind(uid,scope.key,image).first())return error('Choose artwork from this business’s saved content or upload it explicitly.',409);
   if(image&&!await env.DB.prepare('SELECT id FROM private_media WHERE user_id=? AND id=?').bind(uid,image).first())return error('Saved artwork is missing. Select another image.',409);
   const products=[];
   for(const ref of refs){
    const checked=await checkPublicProduct(env,uid,state,ref,websiteFetch);
    if(checked.status)return error('A selected product is no longer verified as visible and available. Remove it or choose a current product.',409);
    const p=checked.data.product;products.push({id:p.publicProductId,title:p.title,link:p.link,checkedAt:p.checkedAt});
   }
   const live=await stateFor(env,uid);if((await mailScope(uid,live))?.key!==scope.key||refs.length&&websiteHome(env,live)!==websiteHome(env,state))return error('Business or website changed. Reopen Email marketing.',409);
   const value=JSON.stringify({subject,body,topic,link,cta,imageId:image,imagePosition:position,imageAlt:alt,products,interest:str(data.get('interest'),120),...(sections.length?{sections}:{})});
   const id=existingId||crypto.randomUUID(),nextRevision=existingId?revision+1:1;
   const r=existingId?await env.DB.prepare('UPDATE mail_drafts SET body=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND scope=? AND id=? AND revision=?').bind(value,uid,scope.key,id,revision).run():
    await env.DB.prepare('INSERT INTO mail_drafts(user_id,scope,id,body) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM mail_drafts WHERE user_id=? AND scope=?)<50').bind(uid,scope.key,id,value,uid,scope.key).run();
   if(r.meta.changes!==1)return error('Draft limit reached or another tab saved first.',409);
   return result({draft:{...JSON.parse(value),id,revision:nextRevision,updatedAt:now()}});
  }
  if(action==='mail_confirm_contact'){
   const email=str(data.get('email'),254).toLowerCase(),name=str(data.get('name'),100),interest=str(data.get('interest'),120),source=str(data.get('source'),500);
   const topics=parseTopics(data.get('topics'),M.businessPreset(scope.profile).topics);if(topics===null||topics.length&&interest)return error('Select only interests for which consent was recorded.');
   if(!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)||data.get('consent')!=='yes'||!source)return error('Record a valid email and evidence of genuine consent for this business.');
   const existing=await env.DB.prepare('SELECT status FROM mail_subscribers WHERE user_id=? AND scope=? AND email=?').bind(uid,scope.key,email).first();
   if(await env.DB.prepare('SELECT email FROM mail_suppressions WHERE user_id=? AND scope=? AND email=?').bind(uid,scope.key,email).first())return error('This address is suppressed by a delivery event. It cannot be manually re-added.',409);
   if(existing?.status==='unsubscribed')return error('This address unsubscribed. It cannot be re-added manually; wait for a new verified signup.',409);
   if(existing)return error('This address is already on this business list.',409);
   const r=await env.DB.prepare("INSERT OR IGNORE INTO mail_subscribers(user_id,scope,id,email,name,interest,consent_source,consent_at,status,topics_json) SELECT ?,?,?,?,?,?,?,?,'active',? WHERE (SELECT COUNT(*) FROM mail_subscribers WHERE user_id=? AND scope=?)<5000 AND NOT EXISTS(SELECT 1 FROM mail_suppressions WHERE user_id=? AND scope=? AND email=?)").bind(uid,scope.key,crypto.randomUUID(),email,name,interest,source,now(),JSON.stringify(topics),uid,scope.key,uid,scope.key,email).run();
   return r.meta.changes===1?result({saved:true}):error('The contact could not be added. Check for an existing record or list limit.',409);
  }
  if(action==='mail_unsubscribe'){
   const id=str(data.get('id'),36);if(!rowId(id)||data.get('confirm')!=='yes')return error('Confirm the contact to unsubscribe.');
   const r=await env.DB.prepare("UPDATE mail_subscribers SET status='unsubscribed',withdrawn_at=? WHERE user_id=? AND scope=? AND id=? AND status='active'").bind(now(),uid,scope.key,id).run();
   return r.meta.changes===1?result({saved:true}):error('Active contact not found in this business.',404);
  }
  return error('Email delivery and public signup are not enabled in this preview. Nothing was sent.',501);
 }catch(ex){if(String(ex?.message).includes('STUDIO_MEDIA_REFERENCE'))return error('Artwork was removed. Re-upload or choose another image.',409);return error('Email storage is unavailable. Previously saved drafts and contacts are unchanged.',503);}
}
export function mailConfig(state,scope,identity){
 const preset=M.businessPreset(scope.profile),col=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f;
 return {scope:scope.key,brand:scope.brand,profile:scope.profile,nonce:identity.nonce,ideas:M.businessStarterPlan(scope.profile).map(x=>({title:x.title,help:x.help,topic:x.genre})),topics:preset.topics,cta:preset.cta,defaultLink:cleanURL(state.defaultPromotionUrl),sources:sourcesFor(state),theme:{accent:col(state.studioTheme?.accent,preset.accent),background:col(state.studioTheme?.background,preset.background),ink:col(state.studioTheme?.text,preset.ink)}};
}
