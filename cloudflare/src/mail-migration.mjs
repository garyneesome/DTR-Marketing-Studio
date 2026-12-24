import M from '../../assets/model.js';
import {digest} from './auth.mjs';
import {websiteHosts} from './website.mjs';
import {accountPaused} from './account-activity.mjs';
import {mailScope} from './mail.mjs';
const enc=new TextEncoder(),now=()=>new Date().toISOString();
const error=(message,status=400)=>({message,status}),result=data=>({data});
const header=['Email','First name','Status','Topics','Source','Requested UTC','Confirmed UTC','Withdrawn UTC','Consent wording'];
const normalize=v=>String(v||'').trim().toLowerCase();
const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
function parseCSV(raw){
 if(typeof raw!=='string'||enc.encode(raw).length>1500000)return null;
 const rows=[];let row=[],value='',quoted=false,closed=false;
 raw=raw.replace(/^\uFEFF/,'');
 const cell=()=>{row.push(value);value='';closed=false;};
 const line=()=>{cell();if(row.some(x=>x!==''))rows.push(row);row=[];};
 for(let i=0;i<raw.length;i++){const c=raw[i];if(quoted){if(c==='"'){if(raw[i+1]==='"'){value+='"';i++;}else{quoted=false;closed=true;}}else value+=c;}
 else if(c===',' ){cell();}
 else if(c==='\r'||c==='\n'){if(c==='\r'&&raw[i+1]==='\n')i++;line();}
 else if(c==='"'&&!value&&!closed)quoted=true;
 else if(closed||c==='"')return null;else value+=c;
 if(value.length>2000||row.length>9||rows.length>5001)return null;}
 if(quoted)return null;if(value||row.length||closed)line();
 if(!rows.length||rows[0].length!==header.length||rows[0].some((x,i)=>x!==header[i])||rows.slice(1).some(r=>r.length!==9))return null;
 return rows.slice(1);
}
function utc(v){if(!/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(v))return '';const d=new Date(v.replace(' ','T')+'Z');return Number.isFinite(+d)&&d.toISOString().slice(0,19).replace('T',' ')===v&&+d<=Date.now()+60000?d.toISOString():'';}
function wordingMatches(text,brand){const w=normalize(text),b=normalize(brand);return w==='i agree to receive marketing emails from '+b+' about my selected topics. i can unsubscribe at any time.'||w==='email me '+b+' news about its products, services, offers, events and helpful tips. i can unsubscribe at any time.'||b==='dark trooper recordings'&&w==='email me dark trooper recordings news about music, merchandise, offers, radio and education. i can unsubscribe at any time.';}
function classify(rows,brand){
 const map=new Map(),counts={invalid:0,mismatch:0,duplicates:0,uncertain:0};
 for(const [rawEmail,name,status,topics,source,requested,confirmed,withdrawn,wording] of rows){
  const email=normalize(/^'[=+@-]/.test(rawEmail)?rawEmail.slice(1):rawEmail),st=normalize(status);
  if(email.length>254||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)){counts.invalid++;continue;}
  // WP export has no separate brand column; first insist on the known consent
  // wording for this exact business. A blank opt-out wording is accepted only
  // because the operator explicitly identifies the source as this same list.
  if(wording&&!wordingMatches(wording,brand)){counts.mismatch++;continue;}
  const req=utc(requested),conf=utc(confirmed),wd=utc(withdrawn);
  let row;
  if(['unsubscribed','blocked'].includes(st)||wd)row={id:crypto.randomUUID(),email,status:'suppressed',reason:st==='blocked'?'legacy blocked':'legacy unsubscribe',withdrawn:wd||now()};
  else if(st==='active'&&wordingMatches(wording,brand)&&req&&conf&&conf>=req&&!withdrawn&&clean(source,80)){
   row={id:crypto.randomUUID(),email,status:'active',name:clean(name,100),interest:clean(topics,120),confirmed:conf,source:clean('WordPress Studio | '+source+' | '+wording+' | requested '+req,500)};
  }else row={email,status:'uncertain'};
  const current=map.get(email);if(current){counts.duplicates++;const rank={active:0,uncertain:1,suppressed:2};if(rank[current.status]>=rank[row.status])continue;}map.set(email,row);
 }
 const entries=[...map.values()];counts.uncertain=entries.filter(r=>r.status==='uncertain').length;
 return {rows:entries.filter(r=>r.status!=='uncertain'),counts};
}
function parseOptouts(raw,scope){
 if(typeof raw!=='string'||enc.encode(raw).length>1500000)return null;
 let a;try{a=JSON.parse(raw);}catch{return null;}
 if(!a||a.format!=='dtr-wordpress-optouts-v1'||normalize(a.brand)!==normalize(scope.brand)||a.profile!==scope.profile.id||!Number.isSafeInteger(a.exportedAt)||a.exportedAt*1000>Date.now()||a.exportedAt*1000<Date.now()-1800000||!Array.isArray(a.records)||a.records.length>5000)return null;
 let site;try{const u=new URL(a.source);if(u.protocol!=='https:'||u.username||u.password||u.hash||u.search||!u.hostname.includes('.')||u.href.length>350)return null;site=u.href;}catch{return null;}
 const rows=[],seen=new Set(),at=new Date(a.exportedAt*1000).toISOString();
 for(const r of a.records){
  const email=normalize(r?.email);
  if(!r||email.length>254||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)||seen.has(email)||!['unsubscribed','blocked'].includes(r.status)||!Number.isSafeInteger(r.withdrawn)||r.withdrawn<0||r.withdrawn>a.exportedAt)return null;
  seen.add(email);rows.push({id:crypto.randomUUID(),email,status:'suppressed',reason:r.status==='blocked'?'legacy blocked':'legacy unsubscribe',withdrawn:r.withdrawn?new Date(r.withdrawn*1000).toISOString():at});
 }
 return {rows,site,at};
}
function archiveTime(v){
 if(typeof v!=='string')return '';
 if(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(v))return utc(v);
 if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v))return '';
 const d=new Date(v);return Number.isFinite(+d)&&d.toISOString()===v&&+d<=Date.now()+60000?v:'';
}
function parseCloudRegister(raw,scope){
 if(typeof raw!=='string'||enc.encode(raw).length>4000000)return null;
 let a;try{a=JSON.parse(raw);}catch{return null;}
 if(!a||a.format!=='dtr-cloud-consent-register-v1'||normalize(a.brand)!==normalize(scope.brand)||a.profile!==scope.profile.id||typeof a.sourceList!=='string'||!/^([a-f0-9]{64})$/.test(a.sourceList)||!Array.isArray(a.subscribers)||!Array.isArray(a.suppressions)||!Array.isArray(a.pending)||a.subscribers.length>5000||a.suppressions.length>5000||a.pending.length>5000)return null;
 const at=archiveTime(a.exportedAt);if(!at||Date.parse(at)<Date.now()-1800000)return null;
 let host;try{const u=new URL(a.sourceInstallation);if(u.protocol!=='https:'||u.origin!==a.sourceInstallation||u.username||u.password||u.port||!u.hostname.includes('.')||u.origin.length>300)return null;host=u.origin;}catch{return null;}
 const identity='cloud:'+host+'|'+a.sourceList,allowed=new Set(M.businessPreset(scope.profile).topics),map=new Map(),seen=new Set();
 const validEmail=r=>typeof r?.email==='string'&&r.email.length<=254&&r.email===normalize(r.email)&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(r.email);
 const suppress=(r,reason,withdrawn)=>map.set(r.email,{id:crypto.randomUUID(),email:r.email,status:'suppressed',reason,withdrawn:withdrawn||at});
 let uncertain=0;
 for(const r of a.subscribers){
  if(!validEmail(r)||seen.has(r.email)||!['active','unsubscribed'].includes(r.status))return null;seen.add(r.email);
  const withdrawal=archiveTime(r.withdrawnAt);
  if(r.status==='unsubscribed'||withdrawal||typeof r.withdrawnAt==='string'&&r.withdrawnAt.trim()){suppress(r,'Recovered unsubscribe',withdrawal);continue;}
  const confirmed=archiveTime(r.consentAt),source=typeof r.consentSource==='string'&&r.consentSource.trim().length<=500?r.consentSource.trim():'',interest=typeof r.interest==='string'?r.interest:'',topics=r.topics;
  if(!confirmed||confirmed>at||!source||r.withdrawnAt!==''||!Array.isArray(topics)||topics.length>12||new Set(topics).size!==topics.length||topics.some(t=>typeof t!=='string'||!allowed.has(t))||interest&&(!allowed.has(interest)||topics.length)||source==='Public signup confirmed by email (selected interests)'&&!topics.length&&!interest){uncertain++;continue;}
  map.set(r.email,{id:crypto.randomUUID(),email:r.email,status:'active',name:clean(r.name,100),interest,topics,confirmed,source});
 }
 const blocked=new Set();
 for(const r of a.suppressions){
  if(!validEmail(r)||blocked.has(r.email))return null;blocked.add(r.email);
  suppress(r,clean(r.reason,120)||'Recovered suppression',archiveTime(r.recordedAt));
 }
 // Pending confirmation tokens are never imported. The record count is all
 // that is used here; somebody who has not confirmed is never activated.
 return {rows:[...map.values()],identity,at,source:host,pending:a.pending.length,uncertain};
}
async function cloudRecovery(env,uid,scope,data){
 const raw=data.get('archive'),plan=parseCloudRegister(raw,scope);
 if(!plan)return error('Choose a fresh Cloudflare consent register from the exact same business, downloaded within 30 minutes. Older recordkeeping exports cannot be restored.');
 const existing=await env.DB.prepare('SELECT digest,source_site,last_snapshot_at FROM mail_migration_state WHERE user_id=? AND scope=?').bind(uid,scope.key).first();
 if(existing&&existing.source_site!==plan.identity||existing?.last_snapshot_at>plan.at)return error('This business is already linked to a different or newer source register.',409);
 // Subsequent reconciliations only add withdrawals; never re-enrol contacts
 // or reintroduce preferences already narrowed on the destination.
 const rows=existing?plan.rows.filter(r=>r.status==='suppressed'):plan.rows;
 const audienceRevision=await revision(env,uid,scope.key),review=await digest(enc.encode(JSON.stringify([uid,scope.key,audienceRevision,existing?.digest||'',raw])));
 const {results:old}=await env.DB.prepare('SELECT email FROM mail_subscribers WHERE user_id=? AND scope=? UNION SELECT email FROM mail_suppressions WHERE user_id=? AND scope=?').bind(uid,scope.key,uid,scope.key).all(),known=new Set(old.map(x=>x.email));
 const stats={eligible:rows.filter(r=>r.status==='active'&&!known.has(r.email)).length,alreadyRecorded:rows.filter(r=>r.status==='active'&&known.has(r.email)).length,suppressed:rows.filter(r=>r.status==='suppressed').length,pending:plan.pending,uncertain:plan.uncertain,initial:!existing};
 if(data.get('action')==='mail_migration_cloud_preview')return result({review,stats,source:plan.source,exportedAt:plan.at});
 if(data.get('confirm')!=='yes'||data.get('review')!==review)return error('Review the exact archive and confirm again.',409);
 try{
  const r=await env.DB.prepare("INSERT INTO mail_migration_jobs(user_id,scope,digest,imported_at,rows,audience_revision,snapshot_at,source_site) SELECT ?,?,?,?,?,?,?,? WHERE COALESCE((SELECT digest FROM mail_migration_state WHERE user_id=? AND scope=?),'')=?").bind(uid,scope.key,review,now(),JSON.stringify(rows),audienceRevision,plan.at,plan.identity,uid,scope.key,existing?.digest||'').run();
  if(r.meta.changes!==1)throw Error('changed');
 }catch{return error('The audience or source changed, the list exceeded its limit, or a newsletter is in flight. No records were imported.',409);}
 return result({stats,held:true});
}
export async function migrationOpen(env,uid,scope){const r=await bridgeRow(env,uid,scope);return !r||r.hold===0&&r.reviewed_until>now()&&(!r.bridge_auto_enabled||bridgeReady(env,r)&&bridgeFresh(r)&&r.bridge_state==='complete');}
export async function migrationChecking(env,uid,scope){const r=await bridgeRow(env,uid,scope);return !!(r?.bridge_auto_enabled&&r.hold===0&&r.bridge_state==='checking'&&bridgeFresh(r)&&bridgeReady(env,r));}
const revision=async(env,uid,scope)=> (await env.DB.prepare('SELECT revision FROM mail_audience_revision WHERE user_id=? AND scope=?').bind(uid,scope).first())?.revision||0;
const csvCell=v=>{let s=String(v??'').replace(/[\r\n\t]/g,' ');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
// Fetch only from the exact deliberately reconciled original installation.
const bridgeReady=(env,r)=>{try{const u=new URL(r?.source_site);return env.STUDIO_PILOT!=='yes'&&env.STUDIO_ENABLE_LEGACY_OPTOUT_BRIDGE==='yes'&&/^[a-f0-9]{64}$/i.test(env.STUDIO_CREDENTIAL_KEY||'')&&u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname.endsWith('/')&&websiteHosts(env).includes(u.hostname);}catch{return false;}};
const BRIDGE_INTERVAL=15*60000,BRIDGE_MAX_AGE=20*60000;
const bridgeFresh=r=>!!r?.bridge_checked_at&&Date.parse(r.bridge_checked_at)>=Date.now()-BRIDGE_MAX_AGE&&Date.parse(r.bridge_checked_at)<=Date.now();
const bridgeRow=(env,uid,scope)=>env.DB.prepare('SELECT * FROM mail_migration_state WHERE user_id=? AND scope=?').bind(uid,scope).first();
const hex=a=>Array.from(new Uint8Array(a),b=>b.toString(16).padStart(2,'0')).join(''),unhex=v=>Uint8Array.from(v.match(/../g),x=>parseInt(x,16)),decoder=new TextDecoder();
const bridgeAAD=(uid,scope,site,v)=>enc.encode(JSON.stringify(['legacy-optouts-v1',uid,scope,site,v]));
async function bridgeCipher(env){return crypto.subtle.importKey('raw',unhex(env.STUDIO_CREDENTIAL_KEY),'AES-GCM',false,['encrypt','decrypt']);}
async function sealBridge(env,uid,scope,site,v,key){const iv=crypto.getRandomValues(new Uint8Array(12)),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:bridgeAAD(uid,scope,site,v)},await bridgeCipher(env),enc.encode(key));return hex(iv)+'.'+hex(ct);}
async function openBridge(env,uid,scope,r){const [iv,ct]=r.bridge_key.split('.');return decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unhex(iv),additionalData:bridgeAAD(uid,scope,r.source_site,r.bridge_version)},await bridgeCipher(env),unhex(ct)));}
async function readBridgeSnapshot(env,uid,scope,r,fetcher,automatic){
 const day=now().slice(0,10),attempts=automatic?'legacy-optout-auto':'legacy-optout';
 const quota=await env.DB.prepare('INSERT INTO provider_daily_usage(user_id,provider,day,attempts) SELECT ?,?,?,1 WHERE (SELECT COALESCE(SUM(attempts),0) FROM provider_daily_usage WHERE provider=? AND day=?)<? ON CONFLICT(user_id,provider,day) DO UPDATE SET attempts=attempts+1 WHERE attempts<?').bind(uid,attempts,day,attempts,day,automatic?300:30,automatic?100:6).run();
 if(quota.meta.changes!==1)return null;
 const challenge=hex(crypto.getRandomValues(new Uint8Array(16)));let raw;
 try{
  const key=await openBridge(env,uid,scope.key,r),u=new URL('wp-json/dtr-studio/v1/legacy-optouts',r.source_site);u.searchParams.set('challenge',challenge);
  if(!/^[a-f0-9]{64}$/.test(key))throw Error();
  const response=await fetcher(u.href,{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',headers:{Accept:'application/json','X-DTR-Optout-Key':key},signal:AbortSignal.timeout(12000)});
  if(!response.ok||!response.body||!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||'')||Number(response.headers.get('content-length'))>1500000)throw Error();
  const reader=response.body.getReader(),chunks=[];let bytes=0;try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>1500000){await reader.cancel();throw Error();}chunks.push(value);}}finally{reader.releaseLock();}
  raw=await new Blob(chunks).text();if(JSON.parse(raw).challenge!==challenge)throw Error();
 }catch{return null;}
 const plan=parseOptouts(raw,scope);
 if(!plan||plan.site!==r.source_site||plan.at<r.last_snapshot_at||automatic&&Date.parse(plan.at)<Date.now()-BRIDGE_MAX_AGE)return null;
 return {raw,plan};
}
async function pauseBridge(env,row,state='failed'){
 const stopped=await env.DB.prepare("UPDATE mail_migration_state SET bridge_auto_enabled=0,bridge_auto_generation=bridge_auto_generation+1,bridge_state=?,hold=1,reviewed_until='' WHERE user_id=? AND scope=? AND bridge_version=? AND bridge_auto_generation=? AND bridge_auto_enabled=1").bind(state,row.user_id,row.scope,row.bridge_version,row.bridge_auto_generation).run();
 if(stopped.meta.changes===1)await env.DB.prepare("UPDATE mail_campaigns SET state='paused' WHERE user_id=? AND scope=? AND state='queued'").bind(row.user_id,row.scope).run();
}
export async function runLegacyOptoutBridge(env,fetcher,at=new Date()){
 if(env.STUDIO_PILOT==='yes'||env.STUDIO_ENABLE_LEGACY_OPTOUT_BRIDGE!=='yes')return;
 const row=await env.DB.prepare("SELECT * FROM mail_migration_state WHERE bridge_auto_enabled=1 AND bridge_next_at<=? ORDER BY bridge_next_at,user_id,scope LIMIT 1").bind(at.getTime()).first();
 if(!row)return;
 const uid=row.user_id,stored=await env.DB.prepare('SELECT body,revision FROM workspaces WHERE user_id=?').bind(uid).first(),scope=stored&&await mailScope(uid,JSON.parse(stored.body));
 if(!bridgeReady(env,row)||!row.bridge_key||scope?.key!==row.scope||row.hold!==0||row.reviewed_until<=now()||await accountPaused(env,uid)){await pauseBridge(env,row,'paused');return;}
 const next=at.getTime()+BRIDGE_INTERVAL,lease=await env.DB.prepare("UPDATE mail_migration_state SET bridge_next_at=?,bridge_state='checking' WHERE user_id=? AND scope=? AND bridge_auto_enabled=1 AND bridge_auto_generation=? AND bridge_version=? AND bridge_next_at<=? AND hold=0").bind(next,uid,row.scope,row.bridge_auto_generation,row.bridge_version,at.getTime()).run();
 if(lease.meta.changes!==1)return;
 try{
  const fetched=await readBridgeSnapshot(env,uid,scope,row,fetcher,true);if(!fetched)throw Error();
  const {raw,plan}=fetched,audienceRevision=await revision(env,uid,scope.key),review=await digest(enc.encode(JSON.stringify([uid,scope.key,audienceRevision,row.digest,raw])));
  if(await accountPaused(env,uid))throw Error();
  const write=await env.DB.prepare("INSERT INTO mail_migration_jobs(user_id,scope,digest,imported_at,rows,audience_revision,snapshot_at,source_site,bridge_auto) SELECT ?,?,?,?,?,?,?,?,1 WHERE EXISTS(SELECT 1 FROM mail_migration_state WHERE user_id=? AND scope=? AND digest=? AND bridge_version=? AND bridge_key=? AND source_site=? AND bridge_auto_enabled=1 AND bridge_auto_generation=? AND bridge_next_at=? AND hold=0) AND EXISTS(SELECT 1 FROM workspaces WHERE user_id=? AND revision=?)").bind(uid,scope.key,review,now(),JSON.stringify(plan.rows),audienceRevision,plan.at,plan.site,uid,scope.key,row.digest,row.bridge_version,row.bridge_key,row.source_site,row.bridge_auto_generation,next,uid,stored.revision).run();
  if(write.meta.changes!==1)throw Error();
 }catch{await pauseBridge(env,row);}
}
async function bridgeAction(env,uid,scope,data,fetcher){
 const r=await bridgeRow(env,uid,scope.key),action=data.get('action');
 if(!r||data.get('confirm')!=='yes'||data.get('version')!==String(r.bridge_version))return error('Review the original list and current pairing before continuing.',409);
 if(action==='mail_migration_bridge_remove'){if(r.bridge_auto_enabled)await pauseBridge(env,r,'paused');const removed=await env.DB.prepare("UPDATE mail_migration_state SET bridge_key='',bridge_version=bridge_version+1,bridge_checked_at='',bridge_auto_enabled=0,bridge_auto_generation=bridge_auto_generation+1 WHERE user_id=? AND scope=? AND bridge_version=?").bind(uid,scope.key,r.bridge_version).run();return removed.meta.changes===1?result({removed:true}):error('Pairing changed. Reopen the settings.',409);}
 if(action==='mail_migration_bridge_auto_off'){await pauseBridge(env,r,'paused');return result({enabled:false});}
 if(await accountPaused(env,uid))return error('Unlock the account before checking the original site.',409);
 if(action==='mail_migration_bridge_auto_on'){
  if(!bridgeReady(env,r)||!r.bridge_key||!bridgeFresh(r)||r.bridge_state!=='complete'||r.hold!==0||r.reviewed_until<=now())return error('Fetch a fresh matched opt-out snapshot and confirm the sending handover first.',409);
  const saved=await env.DB.prepare("UPDATE mail_migration_state SET bridge_auto_enabled=1,bridge_auto_generation=bridge_auto_generation+1,bridge_next_at=0,bridge_state='complete' WHERE user_id=? AND scope=? AND bridge_version=? AND digest=? AND hold=0 AND bridge_auto_enabled=0").bind(uid,scope.key,r.bridge_version,r.digest).run();
  return saved.meta.changes===1?result({enabled:true}):error('Sync settings changed. Reopen the page.',409);
 }
 if(!bridgeReady(env,r))return error('First reconcile a fresh original WordPress file and ask the administrator to allow that exact HTTPS source.',409);
 if(action==='mail_migration_bridge_generate'){
  if(r.bridge_auto_enabled)await pauseBridge(env,r,'paused');
  const key=hex(crypto.getRandomValues(new Uint8Array(32))),v=r.bridge_version+1,sealed=await sealBridge(env,uid,scope.key,r.source_site,v,key);
  const saved=await env.DB.prepare("UPDATE mail_migration_state SET bridge_key=?,bridge_version=?,bridge_checked_at='',bridge_auto_enabled=0,bridge_auto_generation=bridge_auto_generation+1 WHERE user_id=? AND scope=? AND bridge_version=? AND source_site=?").bind(sealed,v,uid,scope.key,r.bridge_version,r.source_site).run();
  return saved.meta.changes===1?result({pair:{format:'dtr-optout-bridge-v1',site:r.source_site,brand:scope.brand,profile:scope.profile.id,key}}):error('The original connection changed.',409);
 }
 if(action!=='mail_migration_bridge_fetch'||!r.bridge_key)return error('Generate and save the dedicated opt-out pairing first.',409);
 const stored=await env.DB.prepare('SELECT revision FROM workspaces WHERE user_id=?').bind(uid).first();
 const hold=await env.DB.prepare("UPDATE mail_migration_state SET hold=1,reviewed_until='',bridge_auto_enabled=0,bridge_auto_generation=bridge_auto_generation+1,bridge_state='failed' WHERE user_id=? AND scope=? AND digest=? AND bridge_version=? AND bridge_key=?").bind(uid,scope.key,r.digest,r.bridge_version,r.bridge_key).run();
 if(hold.meta.changes!==1)return error('Connection changed before the check.',409);
 await env.DB.prepare("UPDATE mail_campaigns SET state='paused' WHERE user_id=? AND scope=? AND state='queued'").bind(uid,scope.key).run();
 const fetched=await readBridgeSnapshot(env,uid,scope,r,fetcher,false);
 if(!fetched)return error('Original opt-out check failed or reached its limit. Sending remains held. Check the key or import a fresh private file.',409);
 const {raw,plan}=fetched;
 const audienceRevision=await revision(env,uid,scope.key),review=await digest(enc.encode(JSON.stringify([uid,scope.key,audienceRevision,r.digest,raw])));
 if(await accountPaused(env,uid))return error('Account paused. Nothing imported.',409);
 try{
  const write=await env.DB.prepare("INSERT INTO mail_migration_jobs(user_id,scope,digest,imported_at,rows,audience_revision,snapshot_at,source_site) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM mail_migration_state WHERE user_id=? AND scope=? AND digest=? AND bridge_version=? AND bridge_key=? AND source_site=?) AND EXISTS(SELECT 1 FROM workspaces WHERE user_id=? AND revision=?)").bind(uid,scope.key,review,now(),JSON.stringify(plan.rows),audienceRevision,plan.at,plan.site,uid,scope.key,r.digest,r.bridge_version,r.bridge_key,r.source_site,uid,stored.revision).run();
  if(write.meta.changes!==1)throw Error();
  await env.DB.prepare("UPDATE mail_migration_state SET bridge_checked_at=?,bridge_state='complete' WHERE user_id=? AND scope=? AND digest=? AND bridge_version=?").bind(plan.at,uid,scope.key,review,r.bridge_version).run();
 }catch{return error('The audience, connection or workspace changed, or a newsletter is in flight. No snapshot was applied; sending remains held. Retry.',409);}
 return result({count:plan.rows.length,held:true,exportedAt:plan.at});
}
export async function mailMigration(env,uid,scope,data,fetcher=fetch){
 const action=data.get('action');
 if(action==='mail_migration_status'){const r=await env.DB.prepare('SELECT hold,imported_at,reviewed_until,snapshot_required,snapshot_at,source_site,bridge_key,bridge_version,bridge_checked_at,bridge_auto_enabled,bridge_state FROM mail_migration_state WHERE user_id=? AND scope=?').bind(uid,scope.key).first();return result({exists:!!r,blocked:!await migrationOpen(env,uid,scope.key),importedAt:r?.imported_at||'',reviewedUntil:r?.reviewed_until||'',snapshotRequired:r?.snapshot_required===1,snapshotAt:r?.snapshot_at||'',sourceSite:r?.source_site?.startsWith('cloud:')?r.source_site.split('|')[0].slice(6):r?.source_site||'',cloudSource:!!r?.source_site?.startsWith('cloud:'),bridgeAvailable:bridgeReady(env,r),bridgeSaved:!!r?.bridge_key,bridgeVersion:r?.bridge_version||0,bridgeCheckedAt:r?.bridge_checked_at||'',bridgeAuto:!!r?.bridge_auto_enabled,bridgeState:r?.bridge_state||'',bridgeAutoReady:bridgeReady(env,r)&&!!r?.bridge_key&&r?.hold===0&&r?.reviewed_until>now()&&bridgeFresh(r)&&r?.bridge_state==='complete'});}
 if(action==='mail_migration_suppressions'){
  const {results:rows}=await env.DB.prepare("SELECT email,withdrawn_at AS at,'unsubscribe' reason FROM mail_subscribers WHERE user_id=? AND scope=? AND status='unsubscribed' UNION SELECT email,created_at AS at,reason FROM mail_suppressions WHERE user_id=? AND scope=? ORDER BY email LIMIT 10001").bind(uid,scope.key,uid,scope.key).all();
  if(rows.length>10000)return error('Too many suppression records to export in one file.',413);
  const map=new Map();for(const r of rows){const old=map.get(r.email);if(!old||r.at>old.at)map.set(r.email,r);}
  const csv=[['Email','Status','Withdrawn UTC','Reason'],...[...map.values()].map(r=>[r.email,'unsubscribed',r.at,r.reason])].map(r=>r.map(csvCell).join(',')).join('\r\n');
  return result({csv,count:map.size});
 }
 if(action?.startsWith('mail_migration_bridge_'))return bridgeAction(env,uid,scope,data,fetcher);
 if(normalize(data.get('brand'))!==normalize(scope.brand))return error('Type the name of the current business exactly. Do not import a different business’s list.');
 if(action==='mail_migration_cloud_preview'||action==='mail_migration_cloud_apply')return cloudRecovery(env,uid,scope,data);
 if(action==='mail_migration_release'){
  if(data.get('confirm')!=='yes')return error('Confirm the cutover safeguards.');
  const current=await env.DB.prepare('SELECT digest,snapshot_required,snapshot_at,bridge_state FROM mail_migration_state WHERE user_id=? AND scope=?').bind(uid,scope.key).first();
  const cutoff=new Date(Date.now()-1800000).toISOString();
  if(!current||['failed','paused','checking'].includes(current.bridge_state)||current.snapshot_required===1&&(!current.snapshot_at||current.snapshot_at<cutoff))return error('Download and import a fresh opt-out snapshot or consent register from the original source first.',409);
  const until=new Date((current.snapshot_required===1?Date.parse(current.snapshot_at):Date.now())+86400000).toISOString();
  const r=await env.DB.prepare("UPDATE mail_migration_state SET hold=0,reviewed_until=? WHERE user_id=? AND scope=? AND imported_at>=? AND digest=?").bind(until,uid,scope.key,cutoff,current.digest).run();
  return r.meta.changes===1?result({reviewedUntil:until}):error('Reconcile a fresh original-source export first. The previous review is too old.',409);
 }
 if(action==='mail_migration_optouts_preview'||action==='mail_migration_optouts_apply'){
  const raw=data.get('archive'),plan=parseOptouts(raw,scope);
  if(!plan)return error('Choose a complete same-business WordPress opt-out export made within the last 30 minutes.');
  const state=await env.DB.prepare('SELECT digest,source_site,last_snapshot_at FROM mail_migration_state WHERE user_id=? AND scope=?').bind(uid,scope.key).first();
  if(!state)return error('Import the original subscriber list before reconciling legacy opt-outs.',409);
  if(state.source_site&&state.source_site!==plan.site||state.last_snapshot_at>plan.at)return error('This is an older export or a different WordPress source.',409);
  const audienceRevision=await revision(env,uid,scope.key);
  const review=await digest(enc.encode(JSON.stringify([uid,scope.key,audienceRevision,state.digest,raw])));
  if(action==='mail_migration_optouts_preview')return result({review,count:plan.rows.length,source:plan.site,exportedAt:plan.at});
  if(data.get('confirm')!=='yes'||data.get('review')!==review)return error('Review this exact snapshot and confirm it again.',409);
  try{
   await env.DB.prepare('INSERT INTO mail_migration_jobs(user_id,scope,digest,imported_at,rows,audience_revision,snapshot_at,source_site) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM mail_migration_state WHERE user_id=? AND scope=? AND digest=?)').bind(uid,scope.key,review,now(),JSON.stringify(plan.rows),audienceRevision,plan.at,plan.site,uid,scope.key,state.digest).run().then(r=>{if(!r.meta.changes)throw Error('changed');});
  }catch{return error('The list changed, exceeded its limit or a newsletter is in flight. Pause sending and review again.',409);}
  return result({count:plan.rows.length,held:true});
 }
 if((await env.DB.prepare('SELECT source_site FROM mail_migration_state WHERE user_id=? AND scope=?').bind(uid,scope.key).first())?.source_site?.startsWith('cloud:'))return error('Reconcile this Cloudflare list from its original consent register instead.',409);
 const raw=data.get('csv'),parsed=parseCSV(raw);if(!parsed)return error('Choose the original Studio subscriber CSV with its nine column headings (up to 5,000 records).');
 const plan=classify(parsed,scope.brand),audienceRevision=await revision(env,uid,scope.key);
 const {results:existing}=await env.DB.prepare('SELECT email,status FROM mail_subscribers WHERE user_id=? AND scope=?').bind(uid,scope.key).all(),{results:suppressions}=await env.DB.prepare('SELECT email FROM mail_suppressions WHERE user_id=? AND scope=?').bind(uid,scope.key).all();
 const old=new Map(existing.map(r=>[r.email,r.status])),blocked=new Set(suppressions.map(r=>r.email));
 const stats={total:parsed.length,eligible:0,suppressed:0,alreadyRecorded:0,...plan.counts};
 for(const r of plan.rows){if(r.status==='suppressed')stats.suppressed++;else if(old.has(r.email)||blocked.has(r.email))stats.alreadyRecorded++;else stats.eligible++;}
 const review=await digest(enc.encode(JSON.stringify([uid,scope.key,audienceRevision,raw])));
 if(action==='mail_migration_preview')return result({stats,review,audienceRevision});
 if(action!=='mail_migration_apply'||data.get('confirm')!=='yes'||data.get('review')!==review)return error('Review this exact source list and confirm again if the audience changed.',409);
 try{
  await env.DB.prepare('INSERT INTO mail_migration_jobs(user_id,scope,digest,imported_at,rows,audience_revision) VALUES(?,?,?,?,?,?)').bind(uid,scope.key,review,now(),JSON.stringify(plan.rows),audienceRevision).run();
 }catch(ex){const message=String(ex?.message);return error(message.includes('STUDIO_MIGRATION_SENDING')?'A newsletter is currently sending. Pause it and wait for in-flight delivery to finish before importing.':message.includes('STUDIO_MIGRATION_LIMIT')?'The combined list exceeds 5,000 subscribers. No records were imported.':'The audience changed or storage was unavailable. Review again; no records were imported.',409);}
 return result({stats,held:true});
}
