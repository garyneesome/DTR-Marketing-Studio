import M from '../../assets/model.js';
import {mailScope} from './mail.mjs';
import {websiteHome} from './website.mjs';
const result=data=>({data}),error=(message,status=400)=>({message,status});
const day=now=>now.toISOString().slice(0,10),id=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(v);
const label=(v,n=120)=>typeof v==='string'?v.trim().slice(0,n):'';
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&M.offsetDate(v,0)===v;
const workspace=(env,uid)=>env.DB.prepare('SELECT revision,body FROM workspaces WHERE user_id=?').bind(uid).first();
const preference=(env,uid,scope)=>env.DB.prepare('SELECT * FROM dex_monthly WHERE user_id=? AND scope=?').bind(uid,scope).first();
function period(now){
 const d=new Date(day(now).slice(0,7)+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);const from=day(d);d.setUTCMonth(d.getUTCMonth()+1);return {month:from.slice(0,7),from,to:M.offsetDate(day(d),-1)};
}
function pack(row,stored,now){
 const p=period(now),prepared=row?.enabled===1&&row.month===p.month&&row.source_revision===stored?.revision&&Date.parse(row.prepared_at)>=now.getTime()-86400000;
 return {...p,enabled:row?.enabled===1,prepared,preparedAt:prepared?row.prepared_at:'',items:prepared?JSON.parse(row.items):[]};
}
function datedCampaign(c){return /event|radio show|open house|viewing|quiz night|workshop|seasonal|offer|special|sale/i.test(c.type||'');}
function scheduledIn(c,receipts,p){
 if(c.drafts?.some(d=>!d.contactId&&M.promotionProfile(d.kind)&&(!date(d.packageDate)&&!d.manualPublishedOn||[d.packageDate,d.manualPublishedOn].some(x=>date(x)&&x>=p.from&&x<=p.to))))return true;
 return receipts.some(r=>r.campaign===c.id&&(r.receipt?.state==='uncertain'||!r.receipt?.dueAt&&!r.receipt?.sentAt||[r.receipt?.dueAt,r.receipt?.sentAt].some(x=>typeof x==='string'&&x.slice(0,10)>=p.from&&x.slice(0,10)<=p.to)));
}
async function recentShop(env,uid,scope,state,now){
 if(env.STUDIO_ENABLE_PRIVATE_WOO!=='yes'||env.STUDIO_ENABLE_AUTO_WOO_REPORTS!=='yes')return [];
 const r=await env.DB.prepare("SELECT p.report_json,p.last_result,c.home FROM woo_report_preferences p JOIN woo_connections c ON c.user_id=p.user_id AND c.scope=p.scope AND c.version=p.connection_version WHERE p.user_id=? AND p.scope=? AND p.enabled=1 AND p.tracking_enabled=1 AND c.encrypted<>''").bind(uid,scope.key).first();
 if(!r?.report_json||!['complete','partial'].includes(r.last_result)||!r.home||r.home!==websiteHome(env,state))return [];
 try{const v=JSON.parse(r.report_json),t=Date.parse(v.checkedAt);if(!Number.isFinite(t)||t>now.getTime()||now.getTime()-t>48*3600000)return [];return (v.campaignOrders||[]).filter(x=>x.kind!=='email'&&x.report&&Number.isSafeInteger(x.report.paidOrders)&&x.report.paidOrders>0&&date(x.report.from)&&date(x.report.to)&&x.report.to<day(now));}catch{return [];}
}
async function prepare(env,uid,stored,scope,row,now){
 if(!stored||!row?.enabled)return false;
 const state=JSON.parse(stored.body),p=period(now),today=day(now),active=M.businessCampaignGroups(state).active,items=[],seen=new Set();
 const receipts=(await env.DB.prepare('SELECT campaign,receipt FROM buffer_receipts WHERE user_id=? LIMIT 1001').bind(uid).all()).results.map(r=>({campaign:r.campaign,receipt:JSON.parse(r.receipt)}));
 const shop=await recentShop(env,uid,scope,state,now),manual=M.performance(active).verified;
 const eligible=(receipts.length>1000?[]:active).filter(c=>id(c.id)&&label(c.name)&&date(c.date)&&label(c.businessBrand||c.identity?.name)&&Array.isArray(c.drafts)&&c.drafts.length<100&&!scheduledIn(c,receipts,p));
 const reserve=(c,kind,suggested,reason,evidence=null)=>{
  if(seen.has(c.id)||items.length>=6)return;seen.add(c.id);
  items.push({id:c.id,name:label(c.name),type:label(c.type,100),kind,date:suggested,reason,evidence,requiresStock:!!(c.nativeProductId||c.publicCatalogue)||/product|merchandise|restock|education course|mentoring/i.test(c.type||'')});
 };
 for(const c of eligible.filter(c=>c.date>=p.from&&c.date<=p.to).sort((a,b)=>a.date.localeCompare(b.date)))reserve(c,'upcoming',c.date,'Saved campaign date next month. Confirm details before preparing content.');
 // Only suggest follow-ups for older ongoing campaigns and recorded outcomes.
 // Never automatically repeat an expiring offer, past event, radio date or launch.
 const repeats=[];
 for(const c of eligible.filter(c=>c.date<today&&!datedCampaign(c))){
  const s=shop.find(x=>x.id===c.id&&x.destination===c.link),m=manual.find(x=>x.id===c.id&&x.scope&&x.results.to<today&&x.results.to>=M.offsetDate(today,-30)&&x.metrics.conversions>0&&M.outcomeKind(c,x.results)&&M.outcomeKind(c,x.results)!=='Other recorded action');
  if(s)repeats.push({c,evidence:{source:'WooCommerce tagged paid orders',from:s.report.from,to:s.report.to,count:s.report.paidOrders},reason:'Recorded tagged paid orders. Review the current offer or availability before trying a follow-up.'});
  else if(m)repeats.push({c,evidence:{source:'Recorded '+M.outcomeKind(c,m.results),from:m.results.from,to:m.results.to,count:m.metrics.conversions},reason:'Recent scoped business results were recorded. Review the original promotion and test one useful change.'});
 }
 const occupied=new Set(items.map(i=>i.date));let next=1;
 const freeDate=()=>{while(next<32){const d=M.offsetDate(p.from,next-1);next+=7;if(d<=p.to&&!occupied.has(d)){occupied.add(d);return d;}}for(let d=p.from;d<=p.to;d=M.offsetDate(d,1))if(!occupied.has(d)){occupied.add(d);return d;}return p.to;};
 for(const x of repeats.slice(0,3))reserve(x.c,'followup',freeDate(),x.reason,x.evidence);
 if(items.length<3){
  for(const idea of M.businessStarterPlan(state.businessProfile,state.creationDefaults)){
   if(items.length>=3)break;
   if(active.some(c=>label(c.name).toLowerCase()===label(idea.title).toLowerCase())||items.some(i=>i.type===idea.type))continue;
   items.push({id:'idea-'+idea.id,name:label(idea.title),type:idea.type,kind:'idea',date:freeDate(),reason:idea.help,evidence:null,requiresStock:false,starter:idea});
  }
 }
 items.sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name));
 const r=await env.DB.prepare('UPDATE dex_monthly SET version=version+1,month=?,prepared_at=?,source_revision=?,items=?,next_at=? WHERE user_id=? AND scope=? AND enabled=1 AND version=? AND EXISTS(SELECT 1 FROM workspaces WHERE user_id=? AND revision=?)').bind(p.month,now.toISOString(),stored.revision,JSON.stringify(items),now.getTime()+12*3600000,uid,scope.key,row.version,uid,stored.revision).run();
 return r.meta.changes===1;
}
export async function monthlyStatus(env,uid,refresh=false,now=new Date()){
 let stored=await workspace(env,uid),scope=stored&&await mailScope(uid,JSON.parse(stored.body));
 if(!scope)return pack(null,stored,now);
 let row=await preference(env,uid,scope.key);
 if(refresh&&row?.enabled){await prepare(env,uid,stored,scope,row,now);stored=await workspace(env,uid);if((await mailScope(uid,JSON.parse(stored.body)))?.key!==scope.key)return pack(null,stored,now);row=await preference(env,uid,scope.key);}
 const p=pack(row,stored,now);
 if(p.prepared&&p.items.some(i=>i.evidence?.source==='WooCommerce tagged paid orders')){
  const currentShop=await recentShop(env,uid,scope,JSON.parse(stored.body),now);
  p.items=p.items.filter(i=>i.evidence?.source!=='WooCommerce tagged paid orders'||currentShop.some(x=>x.id===i.id&&x.report.from===i.evidence.from&&x.report.to===i.evidence.to&&x.report.paidOrders===i.evidence.count));
 }
 return p;
}
export async function monthlyUpdate(env,uid,data,now=new Date()){
 const stored=await workspace(env,uid),scope=stored&&await mailScope(uid,JSON.parse(stored.body)),mode=data.get('mode');
 if(!scope||String(stored.revision)!==data.get('workspaceRevision')||data.get('confirm')!=='yes'||!['on','off'].includes(mode))return error('Confirm the current business before changing monthly preparation.',409);
 const row=await preference(env,uid,scope.key);
 if(mode==='on'){
  if(!row){const r=await env.DB.prepare('INSERT OR IGNORE INTO dex_monthly(user_id,scope,enabled) SELECT ?,?,1 WHERE (SELECT COUNT(*) FROM dex_monthly WHERE user_id=?)<20').bind(uid,scope.key,uid).run();if(!r.meta.changes)return error('Monthly preparation is limited to 20 saved businesses.',409);}
  else {const r=await env.DB.prepare('UPDATE dex_monthly SET enabled=1,version=version+1,next_at=0 WHERE user_id=? AND scope=? AND version=?').bind(uid,scope.key,row.version).run();if(!r.meta.changes)return error('Settings changed; reopen the review.',409);}
 }else if(row){const r=await env.DB.prepare("UPDATE dex_monthly SET enabled=0,version=version+1,items='[]',prepared_at='',source_revision=-1 WHERE user_id=? AND scope=? AND version=?").bind(uid,scope.key,row.version).run();if(!r.meta.changes)return error('Settings changed; reopen the review.',409);}
 return result({monthly:await monthlyStatus(env,uid,mode==='on',now)});
}
export async function runDexMonthly(env,now=new Date()){
 const rows=(await env.DB.prepare('SELECT * FROM dex_monthly WHERE enabled=1 AND next_at<=? ORDER BY next_at,user_id,scope LIMIT 2').bind(now.getTime()).all()).results;
 for(const row of rows){
  const stored=await workspace(env,row.user_id),scope=stored&&await mailScope(row.user_id,JSON.parse(stored.body));
  if(scope?.key===row.scope)await prepare(env,row.user_id,stored,scope,row,now);
  else await env.DB.prepare('UPDATE dex_monthly SET next_at=?,version=version+1 WHERE user_id=? AND scope=? AND version=?').bind(now.getTime()+12*3600000,row.user_id,row.scope,row.version).run();
 }
}
