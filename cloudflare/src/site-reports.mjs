import M from '../../assets/model.js';
import {mailScope} from './mail.mjs';
import {websiteHome} from './website.mjs';
import {trackingTag,trackingCampaigns,trackingEmails,visitShape} from './woo.mjs';
import {accountPaused} from './account-activity.mjs';
const enc=new TextEncoder(),dec=new TextDecoder(),now=()=>new Date().toISOString();
const result=data=>({data}),error=(message,status=400)=>({message,status});
const available=(env,home)=>env.STUDIO_PILOT!=='yes'&&env.STUDIO_ENABLE_SITE_REPORTS==='yes'&&/^[a-f0-9]{64}$/i.test(env.STUDIO_CREDENTIAL_KEY||'')&&typeof home==='string'&&home.startsWith('https://');
const conn=(env,uid,scope)=>env.DB.prepare('SELECT * FROM site_report_connections WHERE user_id=? AND scope=?').bind(uid,scope).first();
async function context(env,uid){const stored=await env.DB.prepare('SELECT revision,body FROM workspaces WHERE user_id=?').bind(uid).first(),state=stored?JSON.parse(stored.body):{};return {stored,state,scope:await mailScope(uid,state),home:websiteHome(env,state)};}
const b64=a=>btoa(String.fromCharCode(...new Uint8Array(a))),unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),aad=(uid,scope,home,version)=>enc.encode(JSON.stringify(['studio-site-report-v1',uid,scope,home,version]));
async function cipher(env){return crypto.subtle.importKey('raw',Uint8Array.from(env.STUDIO_CREDENTIAL_KEY.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['encrypt','decrypt']);}
async function seal(env,uid,scope,home,version,key){const iv=crypto.getRandomValues(new Uint8Array(12)),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(uid,scope,home,version)},await cipher(env),enc.encode(key));return 'v1.'+b64(iv)+'.'+b64(ct);}
async function open(env,r){const [v,iv,ct]=r.encrypted.split('.');if(v!=='v1'||!iv||!ct)throw Error();return dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(iv),additionalData:aad(r.user_id,r.scope,r.home,r.version)},await cipher(env),unb64(ct)));}
async function still(env,uid,c,row){const live=await context(env,uid),r=live.scope&&await conn(env,uid,live.scope.key);return !await accountPaused(env,uid)&&live.scope?.key===c.scope.key&&live.home===c.home&&live.stored?.revision===c.stored?.revision&&r?.version===row.version&&r.encrypted===row.encrypted;}
async function read(env,uid,home,key,tag,source,days,fetcher){
 const day=now().slice(0,10),p='site-report',quota=await env.DB.prepare('INSERT INTO provider_daily_usage(user_id,provider,day,attempts) SELECT ?,?,?,1 WHERE (SELECT COALESCE(SUM(attempts),0) FROM provider_daily_usage WHERE provider=? AND day=?)<60 ON CONFLICT(user_id,provider,day) DO UPDATE SET attempts=attempts+1 WHERE attempts<12').bind(uid,p,day,p,day).run();
 if(quota.meta.changes!==1)return null;
 const url=new URL('wp-json/dtr-studio/v1/visits',home);url.search=new URLSearchParams({tag,source,days:String(days)}).toString();
 try{
  const r=await fetcher(url.href,{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',headers:{Accept:'application/json','X-DTR-Report-Key':key},signal:AbortSignal.timeout(10000)});
  if(!r.ok||!r.body||!/^application\/json(?:;|$)/i.test(r.headers.get('content-type')||'')||Number(r.headers.get('content-length'))>64000)return null;
  const reader=r.body.getReader(),chunks=[];let n=0;try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>64000){await reader.cancel();return null;}chunks.push(value);}}finally{reader.releaseLock();}
  return visitShape(JSON.parse(await new Blob(chunks).text()),tag,source,days);
 }catch{return null;}
}
const platforms=['facebook','instagram','tiktok'];
export async function siteReportAction(env,uid,data,fetcher=fetch){
 const c=await context(env,uid),scope=c.scope?.key,action=data.get('action');
 if(!scope||scope!==data.get('scope'))return error('Business changed. Reopen Website response.',409);
 const row=await conn(env,uid,scope),ready=available(env,c.home),connected=ready&&row?.home===c.home&&!!row.verified_at&&!!row.encrypted;
 if(action==='site_report_status')return result({available:ready,home:c.home||'',saved:!!row?.encrypted,connected:!!connected,version:row?.version||0,revision:c.stored?.revision||0,verifiedAt:connected?row.verified_at:'',campaigns:[...trackingCampaigns(c),...await trackingEmails(env,uid,c)].map(x=>({id:x.id,name:x.name,kind:x.kind||'social',eligible:!!x.destination}))});
 if(data.get('version')!==String(row?.version||0)||data.get('revision')!==String(c.stored?.revision||0))return error('Website connection changed. Reopen settings.',409);
 if(action==='site_report_remove'){if(data.get('confirm')!=='yes')return error('Confirm key removal.');if(row)await env.DB.prepare("UPDATE site_report_connections SET encrypted='',verified_at='',version=version+1 WHERE user_id=? AND scope=? AND version=?").bind(uid,scope,row.version).run();return result({removed:true});}
 if(!ready)return error('Administrator must allow this exact HTTPS website and enable website-only reporting.',409);
 if(action==='site_report_generate'){
  if(data.get('confirm')!=='yes')return error('Confirm this exact site and key generation.');
  const key=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join(''),version=(row?.version||0)+1,encrypted=await seal(env,uid,scope,c.home,version,key);
  const r=await env.DB.prepare("INSERT INTO site_report_connections(user_id,scope,home,encrypted,version) VALUES(?,?,?,?,?) ON CONFLICT(user_id,scope) DO UPDATE SET home=excluded.home,encrypted=excluded.encrypted,version=excluded.version,verified_at='' WHERE site_report_connections.version=?").bind(uid,scope,c.home,encrypted,version,row?.version||0).run();
  return r.meta.changes===1?result({key,version}):error('Connection changed. Reopen settings.',409);
 }
 if(!row?.encrypted||row.home!==c.home)return error('Generate a reporting key for this website first.',409);
 let key;try{key=await open(env,row);}catch{return error('Key unavailable. Generate a replacement.',409);}
 if(action==='site_report_verify'){
  if(data.get('confirm')!=='yes'||!await still(env,uid,c,row))return error('Confirm the current website key.',409);
  const probe=await read(env,uid,c.home,key,'dtrms-'+'0'.repeat(32),'all',7,fetcher);
  if(!probe||!await still(env,uid,c,row))return error('Website reporting could not be verified. Check the companion and exact key.',409);
  await env.DB.prepare('UPDATE site_report_connections SET verified_at=? WHERE user_id=? AND scope=? AND version=?').bind(now(),uid,scope,row.version).run();return result({verified:true});
 }
 if(action==='site_report_campaign'){
  if(!connected)return error('Verify the website connection first.',409);
  const kind=data.get('kind'),id=data.get('campaign'),days=Number(data.get('days')||7),source=kind==='email'?'email':data.get('source')||'all';
  if(![7,30].includes(days)||!['email','all',...platforms].includes(source)||!['social','email'].includes(kind)||kind==='social'&&source==='email')return error('Choose a campaign, platform and dates.');
  const items=kind==='email'?await trackingEmails(env,uid,c):trackingCampaigns(c),selected=items.find(x=>x.id===id&&x.destination);
  if(!selected||!await still(env,uid,c,row))return error('Campaign or website changed.',409);
  const tag=selected.tag||await trackingTag(uid,scope,id),links={};
  if(kind==='social')for(const p of platforms){const u=new URL(selected.destination);u.searchParams.set('utm_source',p);u.searchParams.set('utm_medium','social');u.searchParams.set('utm_campaign',tag);links[p]=u.href;}
  const report=await read(env,uid,c.home,key,tag,source,days,fetcher);
  if(!await still(env,uid,c,row))return error('Website changed. Reopen settings.',409);
  return result({name:selected.name,report,links});
 }
 return error('Unknown website reporting action.',404);
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function siteReportShell(scope,identity,nonce){
 if(!scope)return '<!doctype html><meta name="viewport" content="width=device-width"><p>Set up your business first.</p><a href="/">Back to Studio</a>';
 const preset=M.businessPreset(scope.profile),col=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f;
 const config=JSON.stringify({scope:scope.key,brand:scope.brand,nonce:identity.nonce}).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><title>Website response · '+esc(scope.brand)+'</title><link rel="stylesheet" href="/assets/cloud-mail.css"></head><body style="--accent:'+col(preset.accent,'#137855')+';--body:'+col(preset.background,'#f1f5f9')+';--ink:'+col(preset.ink,'#162333')+'"><main id="mail-app"><p role="status">Opening website response…</p></main><script nonce="'+nonce+'">window.CLOUD_SITE_REPORT='+config+'</script><script defer src="/assets/cloud-site-reports.js"></script></body></html>';
}
