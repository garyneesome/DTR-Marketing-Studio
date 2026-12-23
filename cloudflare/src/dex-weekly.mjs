import M from '../../assets/model.js';
import {mailScope} from './mail.mjs';
const formats={Facebook:'Facebook post',Instagram:'Instagram post',Story:'Instagram / Facebook Story',TikTok:'TikTok video'};
const error=(message,status=400)=>({message,status});
const day=now=>now.toISOString().slice(0,10);
function week(now){const d=day(now),n=new Date(d+'T12:00:00Z').getUTCDay();return M.offsetDate(d,-((n+6)%7));}
const readRow=(env,uid,scope)=>env.DB.prepare('SELECT * FROM dex_weekly WHERE user_id=? AND scope=?').bind(uid,scope).first();
const stateRow=(env,uid)=>env.DB.prepare('SELECT revision,body FROM workspaces WHERE user_id=?').bind(uid).first();
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const label=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const validId=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(v);
const url=v=>{try{const u=new URL(v);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password&&u.href.length<=500?u.href:'';}catch{return '';}};
const fresh=(row,stored,now)=>row?.enabled===1&&row.week===week(now)&&row.prepared_day===day(now)&&row.source_revision===stored?.revision;
function pack(row,stored,now){
 const prepared=fresh(row,stored,now);
 return {enabled:row?.enabled===1,week:week(now),prepared,items:prepared?JSON.parse(row.items):[],storyEnabled:row?.story===1,tiktokEnabled:row?.tiktok===1,shopAvailable:false,shopEnabled:false,shop:null,shopReplacementKey:'',skipped:row?.week===week(now)?JSON.parse(row.skipped):[]};
}
function eligible(c,now){
 return obj(c)&&validId(c.id)&&label(c.name,120)&&c.name.length<=120&&label(c.type,100)&&M.offsetDate(c.date,0)===c.date&&c.date>=day(now)&&c.date<M.offsetDate(day(now),7)&&!c.nativeProductId&&!c.publicCatalogue&&Array.isArray(c.drafts)&&c.drafts.length<100;
}
// No AI, remote lookup, guessed availability or publication. Only saved title,
// date, sector, intended destination and brand are used for audience wording.
function copy(c,brand,platform,now){
 const date=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(c.date+'T12:00:00Z'));
 const phase=c.date>day(now)?'Before launch':'Launch day / available now',kind=formats[platform];
 if(M.isBusinessCampaign(c)){
  const opts=M.promotionOptions(c,{post:{postPhase:phase,postTone:c.identity?.tone,postLink:url(c.link)}},kind);
  let text=M.promotionText(c,brand,kind,opts);
  if(platform==='TikTok')text=text.split(/\n\nCaption:\s*/).at(-1);
  return text;
 }
 const lead=({'Music release':c.name+' · '+date,'Radio show':'Tune in for '+c.name+' on '+date+'.','Event':c.name+' · '+date,'Podcast':c.name+' · '+date})[c.type]||c.name+' · '+date;
 const link=url(c.link),signature=brand&& !c.name.toLowerCase().includes(brand.toLowerCase())?'\n\n'+brand:'';
 const action=c.type==='Radio show'?'Find out where to tune in.':c.type==='Music release'?'Discover the release details.':'Get the confirmed details.';
 return platform==='Story'?lead+(signature?'\n'+brand:''):lead+'\n\n'+(platform==='Facebook'&&link?'Details: '+link:action)+signature;
}
function candidates(state,row,now,receipts){
 const seen=new Set(),items=[];
 for(const c of M.businessCampaignGroups(state).active.filter(c=>eligible(c,now)).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id))){
  if(seen.has(c.id)||!label(c.businessBrand||c.identity?.name,120))continue;seen.add(c.id);
  const brand=label(c.identity?.name||c.businessBrand||state.brand,120);
  const drafts=[];
  for(const [platform,kind] of Object.entries(formats)){
   if(platform==='Story'&&!row.story||platform==='TikTok'&&!row.tiktok)continue;
   if(c.drafts.some(d=>d?.kind===kind&&!d.contactId)||receipts.some(r=>r.campaign===c.id&&r.kind===kind))continue;
   const text=copy(c,brand,platform,now),phase=c.date>day(now)?'Before launch':'Launch day / available now';
   if(typeof text==='string'&&text.length<=2200&&text.trim()&&!M.captionIssue(text,phase))drafts.push({platform,text});
  }
  if(drafts.length)items.push({id:c.id,name:c.name,date:c.date,type:c.type,drafts});
  if(items.length===3)break;
 }
 return items;
}
async function prepare(env,uid,stored,scope,row,now){
 if(!stored||!row?.enabled)return false;
 const state=JSON.parse(stored.body);
 const receipts=(await env.DB.prepare('SELECT campaign,kind FROM buffer_receipts WHERE user_id=?').bind(uid).all()).results;
 const items=candidates(state,row,now,receipts);
 // CAS settings, workspace revision and scope: a pause, skip or business switch
 // cannot be overwritten by an in-flight scheduled preparation.
 const w=week(now);
 const r=await env.DB.prepare('UPDATE dex_weekly SET version=version+1,week=?,prepared_day=?,source_revision=?,items=?,skipped=?,next_at=? WHERE user_id=? AND scope=? AND enabled=1 AND version=? AND EXISTS(SELECT 1 FROM workspaces WHERE user_id=? AND revision=?)').bind(w,day(now),stored.revision,JSON.stringify(items),row.week===w?row.skipped:'[]',now.getTime()+5*3600000,uid,scope.key,row.version,uid,stored.revision).run();
 return r.meta.changes===1;
}
export async function weeklyStatus(env,uid,stored=null,refresh=false,now=new Date()){
 stored=stored||await stateRow(env,uid);
 const scope=stored&&await mailScope(uid,JSON.parse(stored.body));
 if(!scope)return pack(null,stored,now);
 let row=await readRow(env,uid,scope.key);
 if(refresh&&row?.enabled){await prepare(env,uid,stored,scope,row,now);row=await readRow(env,uid,scope.key);stored=await stateRow(env,uid);
  if(!stored||(await mailScope(uid,JSON.parse(stored.body)))?.key!==scope.key)return pack(null,stored,now);
 }
 return pack(row,stored,now);
}
export async function weeklyUpdate(env,uid,data,now=new Date()){
 const stored=await stateRow(env,uid),scope=stored&&await mailScope(uid,JSON.parse(stored.body));
 if(!scope)return error('Complete your business setup first.',409);
 if(String(stored.revision)!==data.get('workspaceRevision'))return error('Your workspace changed. Reload before changing weekly preparation.',409);
 const mode=data.get('mode'),versionScope=[uid,scope.key];
 if(mode==='start'){
  // Limit opt-ins so an owner cannot fill background scans with unlimited business scopes.
  const old=await readRow(env,uid,scope.key);
  if(!old){
   const r=await env.DB.prepare('INSERT OR IGNORE INTO dex_weekly(user_id,scope,enabled) SELECT ?,?,1 WHERE (SELECT COUNT(*) FROM dex_weekly WHERE user_id=?)<20').bind(...versionScope,uid).run();
   if(!r.meta.changes&&!await readRow(env,uid,scope.key))return error('Weekly preparation supports up to 20 saved businesses per account.',409);
  }else await env.DB.prepare('UPDATE dex_weekly SET enabled=1,version=version+1,next_at=0 WHERE user_id=? AND scope=?').bind(...versionScope).run();
 }else{
  const row=await readRow(env,uid,scope.key);
  if(!row?.enabled)return error('Start weekly preparation first.',409);
  let r;
  if(mode==='pause')r=await env.DB.prepare("UPDATE dex_weekly SET enabled=0,version=version+1,items='[]',prepared_day='',source_revision=-1 WHERE user_id=? AND scope=? AND version=?").bind(...versionScope,row.version).run();
  else if(['story-on','story-off','tiktok-on','tiktok-off'].includes(mode)){const col=mode.startsWith('story')?'story':'tiktok';r=await env.DB.prepare('UPDATE dex_weekly SET '+col+'=?,version=version+1,prepared_day=\'\' WHERE user_id=? AND scope=? AND version=?').bind(mode.endsWith('-on')?1:0,...versionScope,row.version).run();}
  else if(mode==='skip'){
   const key=data.get('key'),p=pack(row,stored,now);
   if(!p.prepared||p.week!==data.get('week')||!p.items.some(item=>item.drafts.some(d=>item.id+'|'+d.platform===key)))return error('This suggestion changed. Reopen your weekly review.',409);
   r=await env.DB.prepare('UPDATE dex_weekly SET skipped=?,version=version+1 WHERE user_id=? AND scope=? AND version=?').bind(JSON.stringify([...new Set([...p.skipped,key])]),...versionScope,row.version).run();
  }else return error('Choose a weekly preparation action.');
  if(r.meta.changes!==1)return error('Weekly settings changed in another tab. Reopen the review.',409);
 }
 return {data:{weekly:await weeklyStatus(env,uid,null,mode!=='pause'&&mode!=='skip',now)}};
}
export async function runDexWeekly(env,now=new Date()){
 const rows=(await env.DB.prepare('SELECT * FROM dex_weekly WHERE enabled=1 AND next_at<=? ORDER BY next_at,user_id,scope LIMIT 4').bind(now.getTime()).all()).results;
 for(const row of rows){
  const stored=await stateRow(env,row.user_id),scope=stored&&await mailScope(row.user_id,JSON.parse(stored.body));
  if(scope?.key===row.scope)await prepare(env,row.user_id,stored,scope,row,now);
  else await env.DB.prepare('UPDATE dex_weekly SET next_at=?,version=version+1 WHERE user_id=? AND scope=? AND version=?').bind(now.getTime()+5*3600000,row.user_id,row.scope,row.version).run();
 }
}
