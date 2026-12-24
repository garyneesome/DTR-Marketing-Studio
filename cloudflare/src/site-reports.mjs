import M from '../../assets/model.js';
import {mailScope} from './mail.mjs';
import {websiteHome} from './website.mjs';
import {trackingTag,trackingCampaigns,trackingEmails,visitShape,newsletterLinks,visitAdvice,wooTrackingReady} from './woo.mjs';
import {digest} from './auth.mjs';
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
// Shared Studio editor, not the reporting screen. Derive tags locally from
// the saved active business and campaign. No website lookup, analytics read,
// publishing action, approval, or saved draft mutation is performed.
export async function cloudCampaignTracking(env,uid,data){
 const c=await context(env,uid),scope=c.scope?.key,source=data.get('source'),id=data.get('campaign');
 if(!scope||!c.stored||data.get('revision')!==String(c.stored.revision)||!platforms.includes(source)||await accountPaused(env,uid))return error('Save and reopen the current campaign before preparing a tracking link.',409);
 const choices=trackingCampaigns(c).filter(x=>x.id===id&&x.destination);
 if(choices.length!==1||choices[0].destination!==data.get('destination'))return error('Choose the exact saved public campaign website link first.',409);
 const row=await conn(env,uid,scope),wooReady=await wooTrackingReady(env,uid,c);
 let siteReady=false;if(available(env,c.home)&&row?.home===c.home&&row.verified_at&&row.encrypted){try{siteReady=/^[a-f0-9]{64}$/.test(await open(env,row));}catch{}}
 if(!siteReady&&!wooReady)return error('Connect and verify your website in Website response or Shop intelligence first.',409);
 const tag=await trackingTag(uid,scope,id),links={};
 for(const p of platforms){const u=new URL(choices[0].destination);u.searchParams.set('utm_source',p);u.searchParams.set('utm_medium','social');u.searchParams.set('utm_campaign',tag);links[p]=u.href;}
 const fresh=await context(env,uid);
 if(fresh.scope?.key!==scope||fresh.home!==c.home||fresh.stored?.revision!==c.stored.revision||await accountPaused(env,uid))return error('Website or campaign changed. Reopen the draft.',409);
 const latest=siteReady?await conn(env,uid,scope):null,currentSite=siteReady&&latest?.verified_at&&latest.version===row.version&&latest.encrypted===row.encrypted&&await still(env,uid,c,row);
 const currentWoo=wooReady&&await wooTrackingReady(env,uid,c);
 if(!currentSite&&!currentWoo)return error('Reporting connection changed. Reconnect first.',409);
 return result({campaign:id,source,links,kind:currentSite?'site':'woo'});
}
export async function siteReportAction(env,uid,data,fetcher=fetch){
 const c=await context(env,uid),scope=c.scope?.key,action=data.get('action');
 if(!scope||scope!==data.get('scope'))return error('Business changed. Reopen Website response.',409);
 const row=await conn(env,uid,scope),ready=available(env,c.home),connected=ready&&row?.home===c.home&&!!row.verified_at&&!!row.encrypted;
 if(action==='site_report_status')return result({available:ready,home:c.home||'',saved:!!row?.encrypted,connected:!!connected,version:row?.version||0,revision:c.stored?.revision||0,verifiedAt:connected?row.verified_at:'',autoEnabled:!!connected&&row.auto_enabled===1,checkedAt:connected?row.checked_at:'',reportState:connected?row.report_state:'',campaigns:[...trackingCampaigns(c),...await trackingEmails(env,uid,c)].map(x=>({id:x.id,name:x.name,kind:x.kind||'social',eligible:!!x.destination}))});
 if(data.get('version')!==String(row?.version||0)||data.get('revision')!==String(c.stored?.revision||0))return error('Website connection changed. Reopen settings.',409);
 if(action==='site_report_remove'){if(data.get('confirm')!=='yes')return error('Confirm key removal.');if(row)await env.DB.prepare("UPDATE site_report_connections SET encrypted='',verified_at='',version=version+1,auto_enabled=0,auto_generation=auto_generation+1,report_json='',checked_at='',report_state='' WHERE user_id=? AND scope=? AND version=?").bind(uid,scope,row.version).run();return result({removed:true});}
 if(!ready)return error('Administrator must allow this exact HTTPS website and enable website-only reporting.',409);
 if(action==='site_report_generate'){
  if(data.get('confirm')!=='yes')return error('Confirm this exact site and key generation.');
  const key=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join(''),version=(row?.version||0)+1,encrypted=await seal(env,uid,scope,c.home,version,key);
  const r=await env.DB.prepare("INSERT INTO site_report_connections(user_id,scope,home,encrypted,version) VALUES(?,?,?,?,?) ON CONFLICT(user_id,scope) DO UPDATE SET home=excluded.home,encrypted=excluded.encrypted,version=excluded.version,verified_at='',auto_enabled=0,auto_generation=site_report_connections.auto_generation+1,report_json='',checked_at='',report_state='' WHERE site_report_connections.version=?").bind(uid,scope,c.home,encrypted,version,row?.version||0).run();
  return r.meta.changes===1?result({key,version}):error('Connection changed. Reopen settings.',409);
 }
 if(!row?.encrypted||row.home!==c.home)return error('Generate a reporting key for this website first.',409);
 if(action==='site_report_auto'){
  const mode=data.get('mode');if(!connected||!['on','off'].includes(mode)||data.get('confirm')!=='yes')return error('Verify the website and confirm automatic reporting.',409);
  const updated=await env.DB.prepare("UPDATE site_report_connections SET auto_enabled=?,auto_generation=auto_generation+1,next_at=0,report_json='',checked_at='',report_state='' WHERE user_id=? AND scope=? AND version=? AND auto_generation=? AND verified_at<>''").bind(mode==='on'?1:0,uid,scope,row.version,row.auto_generation).run();
  return updated.meta.changes===1?result({enabled:mode==='on'}):error('Reporting settings changed.',409);
 }

 let key;try{key=await open(env,row);}catch{return error('Key unavailable. Generate a replacement.',409);}
 if(action==='site_report_verify'){
  if(data.get('confirm')!=='yes'||!await still(env,uid,c,row))return error('Confirm the current website key.',409);
  const probe=await read(env,uid,c.home,key,'dtrms-'+'0'.repeat(32),'all',7,fetcher);
  if(!await still(env,uid,c,row))return error('Website connection changed. Reopen settings.',409);
  if(!probe){await env.DB.prepare("UPDATE site_report_connections SET verified_at='',auto_enabled=0,auto_generation=auto_generation+1,report_json='',checked_at='',report_state='' WHERE user_id=? AND scope=? AND version=?").bind(uid,scope,row.version).run();return error('Website reporting could not be verified. Check the companion and exact key.',409);}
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
export async function siteNewsletterTracking(env,uid,scope,body,campaign=''){
 const c=await context(env,uid),row=c.scope?.key===scope&&await conn(env,uid,scope);
 if(!row||!available(env,c.home)||row.home!==c.home||!row.encrypted||!row.verified_at)return null;
 const tag=campaign?'dtrms-'+(await digest(enc.encode(JSON.stringify(['cloud-email-tracking-v1',uid,scope,campaign])))).slice(0,32):'';
 const out=newsletterLinks(body,c.home,tag);if(!out.count)return null;
 return {kind:'site',count:out.count,home:c.home,workspaceRevision:c.stored.revision,version:row.version,...(campaign?{body:{...out.body,emailAttribution:{home:c.home,tag,links:out.count,kind:'site'}}}:{})};
}
async function scopedRows(env,uid,c){return [...trackingCampaigns(c).filter(x=>x.destination).slice(0,3),...(await trackingEmails(env,uid,c)).slice(0,2)];}
async function autoCurrent(env,uid,c,row){
 if(!await still(env,uid,c,row))return false;
 const r=await conn(env,uid,c.scope.key);return r?.auto_enabled===1&&r.auto_generation===row.auto_generation&&!!r.verified_at&&available(env,c.home);
}
async function collect(env,uid,c,row,fetcher,attempt){
 if(!await autoCurrent(env,uid,c,row))return;
 let key;try{key=await open(env,row);}catch{return;}
 const rows=[];
 for(const item of await scopedRows(env,uid,c)){
  if(!await autoCurrent(env,uid,c,row))return;
  const source=item.kind==='email'?'email':'all',tag=item.tag||await trackingTag(uid,c.scope.key,item.id),visits=await read(env,uid,c.home,key,tag,source,7,fetcher);
  rows.push({...item,visits});
 }
 if(!await autoCurrent(env,uid,c,row))return;
 const good=!rows.length||rows.some(x=>x.visits),complete=rows.every(x=>x.visits&&x.visits.requests!==null&&x.visits.previousRequests!==null);
 // On total endpoint failure retain previous verified snapshot, clearly
 // marked stale. Missing/incomplete collection periods remain unknown.
 await env.DB.prepare("UPDATE site_report_connections SET report_json=CASE WHEN ?=1 THEN ? ELSE report_json END,checked_at=CASE WHEN ?=1 THEN ? ELSE checked_at END,report_state=? WHERE user_id=? AND scope=? AND version=? AND auto_generation=? AND auto_enabled=1 AND next_at=?").bind(good?1:0,JSON.stringify(rows),good?1:0,attempt,good?(complete?'complete':'partial'):'failed',uid,c.scope.key,row.version,row.auto_generation,row.next_at).run();
}
export async function runSiteReports(env,fetcher,at=new Date()){
 if(env.STUDIO_PILOT==='yes'||env.STUDIO_ENABLE_SITE_REPORTS!=='yes')return;
 const row=await env.DB.prepare("SELECT * FROM site_report_connections WHERE auto_enabled=1 AND encrypted<>'' AND verified_at<>'' AND next_at<=? ORDER BY next_at,user_id,scope LIMIT 1").bind(at.getTime()).first();if(!row)return;
 const c=await context(env,row.user_id);
 if(c.scope?.key!==row.scope||!available(env,c.home)||c.home!==row.home||await accountPaused(env,row.user_id)){
  await env.DB.prepare('UPDATE site_report_connections SET next_at=? WHERE user_id=? AND scope=? AND version=? AND auto_generation=? AND next_at<=?').bind(at.getTime()+21600000,row.user_id,row.scope,row.version,row.auto_generation,at.getTime()).run();return;
 }
 const next=at.getTime()+86400000,lease=await env.DB.prepare("UPDATE site_report_connections SET next_at=?,report_state='running' WHERE user_id=? AND scope=? AND version=? AND auto_generation=? AND auto_enabled=1 AND next_at<=?").bind(next,row.user_id,row.scope,row.version,row.auto_generation,at.getTime()).run();
 if(lease.meta.changes!==1)return;
 try{await collect(env,row.user_id,c,{...row,next_at:next},fetcher,at.toISOString());}catch{}finally{await env.DB.prepare("UPDATE site_report_connections SET report_state='failed' WHERE user_id=? AND scope=? AND version=? AND auto_generation=? AND next_at=? AND report_state='running'").bind(row.user_id,row.scope,row.version,row.auto_generation,next).run();}
}
export async function siteWeekly(env,uid,revision){
 const c=await context(env,uid);if(!c.scope||revision!==String(c.stored?.revision||0))return error('Workspace changed.',409);
 const row=await conn(env,uid,c.scope.key),connected=available(env,c.home)&&row?.home===c.home&&!!row?.encrypted&&!!row.verified_at,enabled=!!connected&&row.auto_enabled===1;
 if(!enabled)return result({connected:!!connected,enabled:false,rows:[]});
 const current=[...trackingCampaigns(c),...await trackingEmails(env,uid,c)],saved=row.report_json?JSON.parse(row.report_json):[];
 const rows=saved.filter(x=>current.some(y=>x.id===y.id&&x.destination===y.destination&&x.kind===y.kind)).map(x=>({...x,name:current.find(y=>x.id===y.id&&x.kind===y.kind).name}));
 return result({connected:true,enabled:true,rows,checkedAt:row.checked_at,state:row.report_state,advice:visitAdvice(rows)});
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function siteReportShell(scope,identity,nonce){
 if(!scope)return '<!doctype html><meta name="viewport" content="width=device-width"><p>Set up your business first.</p><a href="/">Back to Studio</a>';
 const preset=M.businessPreset(scope.profile),col=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f;
 const config=JSON.stringify({scope:scope.key,brand:scope.brand,nonce:identity.nonce}).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><title>Website response · '+esc(scope.brand)+'</title><link rel="stylesheet" href="/assets/cloud-mail.css"></head><body style="--accent:'+col(preset.accent,'#137855')+';--body:'+col(preset.background,'#f1f5f9')+';--ink:'+col(preset.ink,'#162333')+'"><main id="mail-app"><p role="status">Opening website response…</p></main><script nonce="'+nonce+'">window.CLOUD_SITE_REPORT='+config+'</script><script defer src="/assets/cloud-site-reports.js"></script></body></html>';
}
