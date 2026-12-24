import M from '../../assets/model.js';
import {digest} from './auth.mjs';
import {mailScope} from './mail.mjs';
import {websiteHome,checkPublicProduct} from './website.mjs';
import {credentialReady} from './buffer.mjs';
import {accountPaused} from './account-activity.mjs';
const enc=new TextEncoder(),dec=new TextDecoder(),now=()=>new Date().toISOString();
const error=(message,status=400)=>({message,status}),result=data=>({data});
const b64=a=>btoa(String.fromCharCode(...a)),unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const ready=env=>env.STUDIO_ENABLE_PRIVATE_WOO==='yes'&&credentialReady(env);
const str=(v,n=120)=>typeof v==='string'?v.trim().slice(0,n):'';
const money=v=>typeof v==='string'&&/^-?\d{1,15}(?:\.\d{1,6})?$/.test(v)?v:null;
const count=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const positive=v=>Number.isSafeInteger(v)&&v>0;
const conn=(e,uid,scope)=>e.DB.prepare('SELECT * FROM woo_connections WHERE user_id=? AND scope=?').bind(uid,scope).first();
async function cipher(env){return crypto.subtle.importKey('raw',Uint8Array.from(env.STUDIO_CREDENTIAL_KEY.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['encrypt','decrypt']);}
const aad=(uid,scope,home)=>enc.encode(JSON.stringify(['studio-woo-v1',uid,scope,home]));
async function seal(env,uid,scope,home,value){const iv=crypto.getRandomValues(new Uint8Array(12)),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(uid,scope,home)},await cipher(env),enc.encode(value));return 'v1.'+b64(iv)+'.'+b64(new Uint8Array(ct));}
async function open(env,row){const [v,iv,ct]=String(row.encrypted).split('.');if(v!=='v1'||!iv||!ct)throw Error('Invalid credential');return dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(iv),additionalData:aad(row.user_id,row.scope,row.home)},await cipher(env),unb64(ct)));}
async function quota(env,uid){const p='private-woo',day=now().slice(0,10),r=await env.DB.prepare('INSERT INTO provider_daily_usage(user_id,provider,day,attempts) SELECT ?,?,?,1 WHERE (SELECT COALESCE(SUM(attempts),0) FROM provider_daily_usage WHERE provider=? AND day=?)<120 ON CONFLICT(user_id,provider,day) DO UPDATE SET attempts=attempts+1 WHERE attempts<30').bind(uid,p,day,p,day).run();return r.meta.changes===1;}
const productFields='id,name,status,type,catalog_visibility,stock_status,purchasable,price,on_sale,variations,permalink';
const variationFields='id,status,stock_status,purchasable,price,on_sale,attributes';
const reportFields='total_sales,net_sales,total_orders,total_items';
async function read(env,uid,home,credentials,path,params,fetcher){
 // The only permitted paths are bounded read operations. Never return raw
 // REST bodies or errors, use query-string credentials or follow redirects.
 if(!/^(?:products(?:\/[1-9]\d{0,14}(?:\/variations)?)?|reports\/(?:sales|top_sellers)|dtr-studio-attribution|dtr-studio-visits)$/.test(path))return error('Unsupported shop operation.');
 if(!await quota(env,uid))return error('Daily private shop read limit reached. Try tomorrow.',429);
 const u=new URL('wp-json/wc/v3/'+path,home);for(const [k,v] of Object.entries(params))u.searchParams.set(k,String(v));
 let r;try{r=await fetcher(u.href,{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',headers:{Accept:'application/json',Authorization:'Basic '+btoa(credentials)},signal:AbortSignal.timeout(10000)});}catch{return error('The shop could not be reached securely.',502);}
 if(!r.ok)return error(r.status===401||r.status===403?'WooCommerce did not accept the key or its read permissions. Check the connection.':'The WooCommerce read endpoint is unavailable.',r.status===401||r.status===403?403:502);
 if(!r.body||!/^application\/(?:[a-z.+-]*\+)?json(?:\s*;|$)/i.test(r.headers.get('content-type')||'')||Number(r.headers.get('content-length'))>524288)return error('Invalid WooCommerce response.',502);
 try{let n=0;const chunks=[],reader=r.body.getReader();try{for(;;){const {value,done}=await reader.read();if(done)break;n+=value.byteLength;if(n>524288){await reader.cancel();throw Error();}chunks.push(value);}}finally{reader.releaseLock();}return result({body:JSON.parse(await new Blob(chunks).text()),pages:M.websiteTotalPages(r.headers.get('x-wp-totalpages'))});}catch{return error('The shop returned an unreadable or oversized response.',502);}
}
function product(v){
 if(!v||!positive(v.id)||v.status!=='publish'||!['visible','catalog','search','hidden'].includes(v.catalog_visibility)||!['simple','variable','grouped','external'].includes(v.type))return null;
 const name=M.websiteText(v.name,120);if(!name)return null;
 return {id:v.id,name,type:v.type,visibility:v.catalog_visibility,stock:['instock','outofstock','onbackorder'].includes(v.stock_status)?v.stock_status:'unknown',purchasable:typeof v.purchasable==='boolean'?v.purchasable:null,price:money(v.price),onSale:typeof v.on_sale==='boolean'?v.on_sale:null,variationCount:Array.isArray(v.variations)?v.variations.length:null};
}
function variant(v){
 if(!v||!positive(v.id)||v.status!=='publish')return null;
 return {id:v.id,attributes:(Array.isArray(v.attributes)?v.attributes:[]).slice(0,8).map(a=>[M.websiteText(a.name,60),M.websiteText(a.option,80)].filter(Boolean).join(': ')).filter(Boolean),stock:['instock','outofstock','onbackorder'].includes(v.stock_status)?v.stock_status:'unknown',purchasable:typeof v.purchasable==='boolean'?v.purchasable:null,price:money(v.price)};
}
async function context(env,uid){
 const stored=await env.DB.prepare('SELECT revision,body FROM workspaces WHERE user_id=?').bind(uid).first(),state=stored?JSON.parse(stored.body):{},scope=await mailScope(uid,state),home=websiteHome(env,state);
 return {stored,state,scope,home};
}
export async function wooConfig(env,uid,state,identity){
 const scope=await mailScope(uid,state);if(!scope)return null;
 const preset=M.businessPreset(scope.profile),col=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f;
 return {scope:scope.key,brand:scope.brand,nonce:identity.nonce,theme:{accent:col(state.studioTheme?.accent,preset.accent),background:col(state.studioTheme?.background,preset.background),ink:col(state.studioTheme?.text,preset.ink)}};
}
function status(env,c,row){return {available:!!c.home&&ready(env),home:c.home||'',connected:!!(row?.encrypted&&row.home===c.home&&ready(env)),saved:!!row?.encrypted,verifiedAt:row?.home===c.home?row.verified_at:'',version:row?.version||0,workspaceRevision:c.stored?.revision??0};}
async function stillCurrent(env,uid,c,row){const s=await context(env,uid),fresh=s.scope&&await conn(env,uid,s.scope.key);return s.scope?.key===c.scope.key&&s.home===c.home&&fresh?.version===row.version&&fresh?.encrypted===row.encrypted;}
// A background snapshot is scoped to the exact encrypted connection version.
// A new key, changed site, business switch or pause cannot revive old work.
const autoReady=env=>ready(env)&&env.STUDIO_ENABLE_AUTO_WOO_REPORTS==='yes';
const autoPref=(env,uid,scope)=>env.DB.prepare('SELECT * FROM woo_report_preferences WHERE user_id=? AND scope=?').bind(uid,scope).first();
const opted=(pref,row)=>!!(pref?.enabled&&row?.encrypted&&pref.connection_version===row.version);
function autoInfo(env,c,row,pref){
 const connected=status(env,c,row).connected,enabled=opted(pref,row);
 return {autoAvailable:connected&&autoReady(env),autoSaved:enabled,autoEnabled:enabled&&connected&&autoReady(env),trackingSaved:enabled&&pref.tracking_enabled===1,trackingEnabled:enabled&&connected&&autoReady(env)&&pref.tracking_enabled===1,visitsSaved:enabled&&pref.visits_enabled===1,visitsEnabled:enabled&&connected&&autoReady(env)&&pref.visits_enabled===1,lastAttemptAt:enabled?pref.last_attempt_at:'',lastSuccessAt:enabled?pref.last_success_at:'',lastResult:enabled?pref.last_result:'',nextAt:enabled?pref.next_at:0};
}
async function writeSnapshot(env,uid,c,row,pref,report,attempt){
 if(!autoReady(env)||!opted(pref,row))return false;
 const good=!!(report?.current||report?.previous||report?.campaignVisits?.some(x=>x.visits&&x.visits.requests!==null)),checked=report?.checkedAt||now();
 const cache=good?JSON.stringify(report):null;
 const state=good?(report.current&&report.previous&&report.topAvailable&&(!report.campaignOrders||report.campaignOrders.every(x=>x.report))&&(!report.campaignVisits||report.campaignVisits.every(x=>x.visits&&x.visits.requests!==null&&x.visits.previousRequests!==null))?'complete':'partial'):'failed';
 const r=await env.DB.prepare("UPDATE woo_report_preferences SET next_at=MAX(next_at,?),last_attempt_at=?,last_result=?,report_json=COALESCE(?,report_json),last_success_at=CASE WHEN ? IS NULL THEN last_success_at ELSE ? END WHERE user_id=? AND scope=? AND enabled=1 AND generation=? AND connection_version=? AND last_attempt_at<=? AND EXISTS(SELECT 1 FROM woo_connections WHERE user_id=? AND scope=? AND version=? AND encrypted<>'' AND home=?) AND EXISTS(SELECT 1 FROM workspaces WHERE user_id=? AND revision=?)").bind(Date.now()+86400000,attempt,state,cache,cache,checked,uid,c.scope.key,pref.generation,row.version,attempt,uid,c.scope.key,row.version,c.home,uid,c.stored.revision).run();
 return r.meta.changes===1;
}
function aggregate(r,from,to){
 const v=Array.isArray(r?.data?.body)&&r.data.body.length===1?r.data.body[0]:null;
 if(!v||money(v.total_sales)===null||money(v.net_sales)===null||count(v.total_orders)===null||count(v.total_items)===null)return null;
 return {from,to,gross:money(v.total_sales),net:money(v.net_sales),orders:count(v.total_orders),items:count(v.total_items)};
}
export async function wooWeekly(env,uid,data,fetcher,websiteFetch,options={}){
 const c=await context(env,uid),scope=c.scope?.key;
 if(!scope||data.get('revision')!==String(c.stored?.revision??0))return error('Workspace changed. Reload the weekly review.',409);
 const row=await conn(env,uid,scope),meta=status(env,c,row);
 if(!meta.connected)return result({connected:false,available:meta.available,current:null,previous:null,top:[]});
 const pref=await autoPref(env,uid,scope),automatic=autoInfo(env,c,row,pref);
 if(options.background&&(!automatic.autoEnabled||pref.generation!==options.generation))return error('Automatic reporting was paused or changed.',409);
 if(automatic.autoEnabled&&pref.report_json&&data.get('refresh')!=='yes'&&!options.background){
  const snapshot=JSON.parse(pref.report_json),key=v=>String(v||'').replace(/\/$/,'');
  // Existing campaigns may have been created since this report. Remove the
  // recommendation without changing the saved historical figures.
  const active=M.businessCampaignGroups(c.state).active;
  // Only display still-current saved campaigns, never a previous business or
  // old destination. A replaced connection or opt-out clears the snapshot.
  const currentTracking=[...trackingCampaigns(c),...await trackingEmails(env,uid,c)];
  snapshot.campaignOrders=automatic.trackingEnabled?(snapshot.campaignOrders||[]).filter(x=>currentTracking.some(y=>x.id===y.id&&x.destination===y.destination&&x.kind===y.kind)).map(x=>({...x,name:currentTracking.find(y=>y.id===x.id&&x.kind===y.kind).name})):null;
  snapshot.campaignAdvice=automatic.trackingEnabled?campaignAdvice(snapshot.campaignOrders):'';
  snapshot.campaignVisits=automatic.visitsEnabled?(snapshot.campaignVisits||[]).filter(x=>currentTracking.some(y=>x.id===y.id&&x.destination===y.destination&&x.kind===y.kind)).map(x=>({...x,name:currentTracking.find(y=>y.id===x.id&&x.kind===y.kind).name})):null;
  snapshot.visitAdvice=automatic.visitsEnabled?visitAdvice(snapshot.campaignVisits):'';
  snapshot.top=(snapshot.top||[]).map(r=>r.idea&&active.some(x=>key(x.link)===key(r.idea.link))?{...r,idea:null,reason:'Already has a campaign in this business.'}:r);
  return result({...snapshot,...automatic,cached:true});
 }
 const attempt=options.attempt||now();

 let credentials;try{credentials=await open(env,row);}catch{return error('Stored shop connection could not be unlocked. Reconnect using the correct key.',503);}
 const to=new Date(Date.now()-86400000).toISOString().slice(0,10),from=M.offsetDate(to,-6),previousTo=M.offsetDate(from,-1),previousFrom=M.offsetDate(previousTo,-6);
 const [currentRead,previousRead,topRead]=await Promise.all([
  read(env,uid,c.home,credentials,'reports/sales',{date_min:from,date_max:to,_fields:reportFields},fetcher),
  read(env,uid,c.home,credentials,'reports/sales',{date_min:previousFrom,date_max:previousTo,_fields:reportFields},fetcher),
  read(env,uid,c.home,credentials,'reports/top_sellers',{date_min:from,date_max:to,_fields:'title,product_id,quantity'},fetcher)
 ]);
 const current=aggregate(currentRead,from,to),previous=aggregate(previousRead,previousFrom,previousTo),top=[],seen=new Set();
 const rows=Array.isArray(topRead?.data?.body)?topRead.data.body.filter(v=>positive(v?.product_id)&&positive(v?.quantity)&&M.websiteText(v.title,120)).sort((a,b)=>b.quantity-a.quantity).filter(v=>!seen.has(v.product_id)&&seen.add(v.product_id)).slice(0,3):[];
 const key=v=>String(v||'').replace(/\/$/,'');
 for(const seller of rows){
  if(options.background){const currentPref=await autoPref(env,uid,scope);if(!autoReady(env)||!opted(currentPref,row)||currentPref.generation!==pref.generation||!await stillCurrent(env,uid,c,row))return error('Automatic reporting was paused or changed.',409);}
  const item={id:seller.product_id,name:M.websiteText(seller.title,120),quantity:seller.quantity,idea:null,reason:'Current public availability could not be verified.'};
  const p=await read(env,uid,c.home,credentials,'products/'+seller.product_id,{_fields:productFields},fetcher),v=p?.data?.body,info=product(v);
  if(info&&info.id===seller.product_id){
   if(info.visibility!=='visible'||info.type!=='simple'||info.stock!=='instock'||info.purchasable!==true)item.reason='Not a currently verified visible, in-stock simple product. Review the shop first.';
   else if(M.businessCampaignGroups(c.state).active.some(x=>key(x.link)===key(v.permalink)))item.reason='Already has a campaign in this business. Review its existing results before repeating.';
   else{
    const verified=await checkPublicProduct(env,uid,c.state,{id:seller.product_id,link:str(v.permalink,1000)},websiteFetch);
    if(!verified.status){item.idea=verified.data.product;item.reason='Recent purchases and current public availability verified. Consider a fresh promotion using confirmed details.';}
   }
  }
  top.push(item);
 }
 let campaignOrders=null,campaignVisits=null;
 const tracked=(automatic.trackingEnabled||automatic.visitsEnabled)?[...trackingCampaigns(c).filter(x=>x.destination).slice(0,3),...(await trackingEmails(env,uid,c)).slice(0,2)]:[];
 if(automatic.trackingEnabled){
  campaignOrders=[];
  for(const item of tracked){
   const currentPref=await autoPref(env,uid,scope);
   if(!autoReady(env)||!opted(currentPref,row)||currentPref.tracking_enabled!==1||currentPref.generation!==pref.generation||!await stillCurrent(env,uid,c,row))return error('Campaign reporting was paused or changed.',409);
   const source=item.kind==='email'?'email':'all',tag=item.tag||await trackingTag(uid,scope,item.id),r=await read(env,uid,c.home,credentials,'dtr-studio-attribution',{tag,source,days:7},fetcher);
   campaignOrders.push({...item,report:r.status?null:reportShape(r.data.body,tag,source,7)});
  }
 }
 if(automatic.visitsEnabled){
  campaignVisits=[];
  for(const item of tracked){
   const currentPref=await autoPref(env,uid,scope);
   if(!autoReady(env)||!opted(currentPref,row)||currentPref.visits_enabled!==1||currentPref.generation!==pref.generation||!await stillCurrent(env,uid,c,row))return error('Website reporting was paused or changed.',409);
   const source=item.kind==='email'?'email':'all',tag=item.tag||await trackingTag(uid,scope,item.id),visits=await visitReport(env,uid,c,credentials,tag,source,7,fetcher);
   campaignVisits.push({...item,visits});
  }
 }
 if(!await stillCurrent(env,uid,c,row)||(await context(env,uid)).stored?.revision!==c.stored.revision)return error('Shop connection or workspace changed. Reopen the report.',409);
 const advice=!current||!previous?'Some totals could not be verified. Check the shop report before comparing results.':current.orders>previous.orders?'The shop reported more orders than the previous seven dates. Review which actual products customers purchased and test one useful follow-up.':current.orders<previous.orders?'The shop reported fewer orders than the previous seven dates. Check product availability and customer destinations, then try one measured improvement.':'The shop reported the same order count as the previous seven dates. Try one measurable change and compare the next period.';
 const report={connected:true,available:true,current,previous,top,topAvailable:Array.isArray(topRead?.data?.body),from,to,previousFrom,previousTo,checkedAt:now(),currency:null,advice,campaignOrders,campaignAdvice:campaignOrders?campaignAdvice(campaignOrders):'',campaignVisits,visitAdvice:campaignVisits?visitAdvice(campaignVisits):''};
 if(automatic.autoEnabled)await writeSnapshot(env,uid,c,row,pref,report,attempt);
 const latest=await autoPref(env,uid,scope);
 if((automatic.trackingEnabled||automatic.visitsEnabled)&&(!opted(latest,row)||automatic.trackingEnabled&&latest.tracking_enabled!==1||automatic.visitsEnabled&&latest.visits_enabled!==1||latest.generation!==pref.generation))return error('Campaign reporting was paused or changed.',409);
 return result({...report,...autoInfo(env,c,row,latest),cached:false});
}
export async function runWooReports(env,fetcher,websiteFetch,at=new Date()){
 if(!autoReady(env))return;
 // At most one opted-in matching connection per hourly invocation. Lease
 // the due row atomically for a full day, including failed attempts.
 const pref=await env.DB.prepare("SELECT p.* FROM woo_report_preferences p JOIN woo_connections c ON c.user_id=p.user_id AND c.scope=p.scope AND c.version=p.connection_version WHERE p.enabled=1 AND p.next_at<=? AND c.encrypted<>'' ORDER BY p.next_at,p.user_id,p.scope LIMIT 1").bind(at.getTime()).first();
 if(!pref)return;
 const c=await context(env,pref.user_id),row=await conn(env,pref.user_id,pref.scope);
 if(c.scope?.key!==pref.scope||!c.home||row?.home!==c.home||!opted(pref,row)){
  await env.DB.prepare('UPDATE woo_report_preferences SET next_at=? WHERE user_id=? AND scope=? AND generation=? AND next_at<=?').bind(at.getTime()+6*3600000,pref.user_id,pref.scope,pref.generation,at.getTime()).run();return;
 }
 const attempt=at.toISOString(),lease=await env.DB.prepare("UPDATE woo_report_preferences SET next_at=?,last_attempt_at=?,last_result='running' WHERE user_id=? AND scope=? AND generation=? AND connection_version=? AND enabled=1 AND next_at<=? AND EXISTS(SELECT 1 FROM woo_connections WHERE user_id=? AND scope=? AND version=? AND encrypted<>'')").bind(at.getTime()+86400000,attempt,pref.user_id,pref.scope,pref.generation,pref.connection_version,at.getTime(),pref.user_id,pref.scope,pref.connection_version).run();
 if(lease.meta.changes!==1)return;
 try{await wooWeekly(env,pref.user_id,new Map([['revision',String(c.stored.revision)],['refresh','yes']]),fetcher,websiteFetch,{background:true,generation:pref.generation,attempt});}catch{}
 finally{
  // A failed or interrupted request retains the last successfully collected
  // snapshot; a concurrent pause/reconnect is not overwritten.
  await env.DB.prepare("UPDATE woo_report_preferences SET last_result='failed' WHERE user_id=? AND scope=? AND generation=? AND connection_version=? AND last_attempt_at=? AND last_result='running'").bind(pref.user_id,pref.scope,pref.generation,pref.connection_version,attempt).run();
 }
}
const platforms=['facebook','instagram','tiktok'];
export const trackingTag=async(uid,scope,id)=>'dtrms-'+(await digest(enc.encode(JSON.stringify(['cloud-shop-tracking-v1',uid,scope,id])))).slice(0,32);
function campaignAdvice(rows){
 if(!rows?.length)return 'No eligible saved campaign links in this business yet.';
 const verified=rows.filter(x=>x.report);
 if(!verified.length)return 'Campaign order counts are unknown. Check companion reporting and WooCommerce attribution.';
 // Compare each campaign with its own previous period, never infer causation.
 const improving=verified.filter(x=>x.report.paidOrders>0&&x.report.paidOrders>x.report.previousPaidOrders).sort((a,b)=>(b.report.paidOrders-b.report.previousPaidOrders)-(a.report.paidOrders-a.report.previousPaidOrders));
 if(improving.length)return 'Review '+improving[0].name+': recorded tagged orders increased. Check current availability and try one reviewed follow-up using the campaign links.';
 if(verified.some(x=>x.report.paidOrders>0))return 'Some tagged orders were recorded. Review the offer, stock and destination before deciding what to repeat.';
 return 'No matching paid orders were recorded for the checked campaigns. Verify that tagged links were actually used; untracked orders are not counted.';
}
export function visitAdvice(rows){
 const verified=rows.filter(x=>x.visits&&x.visits.requests!==null&&x.visits.previousRequests!==null);
 if(!verified.length)return 'Website request comparison is not available yet. Check the companion setting and wait for two complete collection periods.';
 const rising=verified.filter(x=>x.visits.requests>x.visits.previousRequests).sort((a,b)=>(b.visits.requests-b.visits.previousRequests)-(a.visits.requests-a.visits.previousRequests));
 if(rising.length)return 'Recorded tagged page requests increased for '+rising[0].name+'. Review the destination and offer, then test a small follow-up. These are requests, not unique visitors or attributed sales.';
 if(verified.every(x=>x.visits.requests===0))return 'No tagged page requests were recorded for the checked campaigns. Check that tagged links are being used and your cache allows WordPress to observe requests.';
 return 'Review which links generated recorded requests and test one improvement. Cached requests and automated scanners can affect comparisons.';
}
function trackingDestination(link,home){
 try{
  const u=new URL(link),base=new URL(home);
  if(u.protocol!=='https:'||u.origin!==base.origin||u.username||u.password||u.search||u.hash||!u.pathname.startsWith(base.pathname)||!/^\/(?:[a-zA-Z0-9_-]+\/?)*$/.test(u.pathname)||/(?:^|\/)(?:wp-admin|wp-json|wp-login|checkout|cart|my-account|unsubscribe|subscribe|confirm|preferences)(?:\/|$)/i.test(u.pathname))return '';
  return u.href;
 }catch{return '';}
}
// Local capability check only; link preparation never consumes a shop read.
export async function wooTrackingReady(env,uid,c){
 if(!c.scope||await accountPaused(env,uid))return false;
 const row=await conn(env,uid,c.scope.key);
 if(!row?.verified_at||!status(env,c,row).connected)return false;
 try{if(!/^ck_[a-f0-9]{40}:cs_[a-f0-9]{40}$/i.test(await open(env,row)))return false;}catch{return false;}
 return await stillCurrent(env,uid,c,row);
}
export function trackingCampaigns(c){return M.businessCampaignGroups(c.state).active.filter(x=>typeof x.id==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(x.id)).slice().reverse().slice(0,100).map(x=>({id:x.id,name:str(x.name,120),destination:trackingDestination(x.link,c.home)}));}
// Tag only explicitly reviewed existing, untagged public shop links. Never
// add recipient identifiers or modify unsubscribe/preferences or other sites.
export function newsletterLinks(body,home,tag=''){
 let count=0;
 const link=value=>{const eligible=trackingDestination(value,home);if(!eligible)return value;count++;if(!tag)return value;const u=new URL(eligible);u.searchParams.set('utm_source','dtrms');u.searchParams.set('utm_medium','email');u.searchParams.set('utm_campaign',tag);return u.href;};
 const lines=value=>typeof value==='string'?value.split('\n').map(v=>/^https:\/\/[^\s<>]+$/.test(v.trim())?link(v.trim()):v).join('\n'):value;
 const changed={...body,link:link(body.link),body:lines(body.body)};
 if(Array.isArray(body.products))changed.products=body.products.map(p=>({...p,link:link(p.link)}));
 if(Array.isArray(body.sections))changed.sections=body.sections.map(p=>({...p,text:lines(p.text)}));
 return {body:changed,count};
}
export async function newsletterTracking(env,uid,scope,body,campaign=''){
 const c=await context(env,uid),row=c.scope?.key===scope&&await conn(env,uid,scope);
 if(!row||!status(env,c,row).connected||!row.verified_at)return null;
 const tag=campaign?'dtrms-'+(await digest(enc.encode(JSON.stringify(['cloud-email-tracking-v1',uid,scope,campaign])))).slice(0,32):'';
 const out=newsletterLinks(body,c.home,tag);if(!out.count)return null;
 return {count:out.count,home:c.home,workspaceRevision:c.stored.revision,version:row.version,...(campaign?{body:{...out.body,emailAttribution:{home:c.home,tag,links:out.count}}}:{})};
}
export async function trackingEmails(env,uid,c){
 const {results}=await env.DB.prepare("SELECT id,json_extract(body,'$.subject') subject,json_extract(body,'$.emailAttribution.tag') tag FROM mail_campaigns WHERE user_id=? AND scope=? AND json_extract(body,'$.emailAttribution.home')=? AND EXISTS(SELECT 1 FROM mail_recipients WHERE campaign_id=mail_campaigns.id AND status='accepted') ORDER BY created_at DESC LIMIT 50").bind(uid,c.scope.key,c.home).all();
 return results.filter(x=>/^dtrms-[a-f0-9]{32}$/.test(x.tag)).map(x=>({id:x.id,name:'Email · '+str(x.subject,120),destination:c.home,tag:x.tag,kind:'email'}));
}
function reportShape(v,tag,source,days){
 if(!v||v.tag!==tag||v.source!==source||v.days!==days||count(v.paidOrders)===null||v.paidOrders>1000000000||count(v.previousPaidOrders)===null||v.previousPaidOrders>1000000000)return null;
 const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&M.offsetDate(x,0)===x;
 if(![v.from,v.to,v.previousFrom,v.previousTo].every(date)||M.offsetDate(v.from,days-1)!==v.to||M.offsetDate(v.previousFrom,days-1)!==v.previousTo||M.offsetDate(v.previousTo,1)!==v.from||typeof v.timezone!=='string'||v.timezone.length>100||typeof v.checkedAt!=='string'||!Number.isFinite(Date.parse(v.checkedAt)))return null;
 return {days,from:v.from,to:v.to,previousFrom:v.previousFrom,previousTo:v.previousTo,paidOrders:v.paidOrders,previousPaidOrders:v.previousPaidOrders,timezone:v.timezone,checkedAt:v.checkedAt};
}
export function visitShape(v,tag,source,days){
 if(!v||!['requests','previousRequests'].every(k=>v[k]===null||count(v[k])!==null&&v[k]<=1000000000)||typeof v.trackingSince!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v.trackingSince)||M.offsetDate(v.trackingSince,0)!==v.trackingSince)return null;
 const dates=reportShape({...v,paidOrders:0,previousPaidOrders:0},tag,source,days);
 if(!dates)return null;
 const {paidOrders,previousPaidOrders,...period}=dates;
 if(v.requests!==null&&dates.from<=v.trackingSince||v.previousRequests!==null&&dates.previousFrom<=v.trackingSince)return null;
 return {...period,requests:v.requests,previousRequests:v.previousRequests,trackingSince:v.trackingSince};
}
async function visitReport(env,uid,c,key,tag,source,days,fetcher){
 const r=await read(env,uid,c.home,key,'dtr-studio-visits',{tag,source,days},fetcher);
 return r.status?null:visitShape(r.data.body,tag,source,days);
}
export async function wooAction(env,uid,data,fetcher){
 const c=await context(env,uid),scope=c.scope?.key,action=data.get('action');
 if(!scope||data.get('scope')!==scope)return error('Your business workspace changed. Reopen Shop intelligence.',409);
 const row=await conn(env,uid,scope);
 if(action==='woo_status')return result({...status(env,c,row),...autoInfo(env,c,row,await autoPref(env,uid,scope))});
 if(action==='woo_auto_tracking'||action==='woo_auto_visits'){
  const field=action==='woo_auto_visits'?'visits_enabled':'tracking_enabled';
  const mode=data.get('mode'),old=await autoPref(env,uid,scope);
  if(!['on','off'].includes(mode)||data.get('confirm')!=='yes'||String(row?.version||0)!==data.get('version')||!opted(old,row))return error('Enable automatic shop reports and confirm the current connection first.',409);
  if(mode==='on'&&(!autoReady(env)||!status(env,c,row).connected))return error('Automatic reporting is unavailable.',409);
  const enabled=mode==='on'?1:0;
  if(old[field]===enabled)return result({enabled:!!enabled});
  const r=await env.DB.prepare("UPDATE woo_report_preferences SET "+field+"=?,generation=generation+1,next_at=0,report_json='',last_success_at='',last_result='',last_attempt_at='' WHERE user_id=? AND scope=? AND generation=? AND enabled=1 AND connection_version=?").bind(enabled,uid,scope,old.generation,row.version).run();
  return r.meta.changes===1?result({enabled:!!enabled}):error('Reporting preferences changed. Reopen Shop intelligence.',409);
 }
 if(action==='woo_auto'){
  if(data.get('confirm')!=='yes'||String(row?.version||0)!==data.get('version'))return error('Confirm the current shop reporting preference.',409);
  const mode=data.get('mode'),old=await autoPref(env,uid,scope);
  if(mode==='off'){if(old){const r=await env.DB.prepare("UPDATE woo_report_preferences SET enabled=0,tracking_enabled=0,visits_enabled=0,generation=generation+1,report_json='',last_result='',last_success_at='',last_attempt_at='' WHERE user_id=? AND scope=? AND generation=?").bind(uid,scope,old.generation).run();if(r.meta.changes!==1)return error('Reporting settings changed. Reopen Shop intelligence.',409);}return result({enabled:false});}
  if(mode!=='on'||!autoReady(env)||!status(env,c,row).connected)return error('Enable automatic shop reporting for this verified connection first.',409);
  if(opted(old,row))return result({enabled:true});
  const r=await env.DB.prepare("INSERT INTO woo_report_preferences(user_id,scope,connection_version,enabled) VALUES(?,?,?,1) ON CONFLICT(user_id,scope) DO UPDATE SET connection_version=excluded.connection_version,enabled=1,tracking_enabled=0,visits_enabled=0,generation=woo_report_preferences.generation+1,next_at=0,last_attempt_at='',last_success_at='',last_result='',report_json='' WHERE woo_report_preferences.generation=?").bind(uid,scope,row.version,old?.generation||0).run();
  return r.meta.changes===1?result({enabled:true}):error('Reporting settings changed. Reopen Shop intelligence.',409);
 }
 if(action==='woo_disconnect'){
  if(data.get('confirm')!=='yes'||String(row?.version||0)!==data.get('version'))return error('Connection changed. Reload before disconnecting.',409);
  if(row){const r=await env.DB.prepare("UPDATE woo_connections SET encrypted='',version=version+1,verified_at='' WHERE user_id=? AND scope=? AND version=?").bind(uid,scope,row.version).run();if(r.meta.changes===1)await env.DB.prepare('DELETE FROM woo_report_preferences WHERE user_id=? AND scope=? AND connection_version=?').bind(uid,scope,row.version).run();}
  return result({disconnected:true});
 }
 if(!ready(env)||!c.home)return error('The administrator must enable private WooCommerce access and allow your current HTTPS website.',409);
 if(action==='woo_connect'){
  if(data.get('confirm')!=='yes'||data.get('workspaceRevision')!==String(c.stored.revision)||data.get('version')!==String(row?.version||0))return error('Confirm a read-only key for this exact business website. Reload if the workspace changed.',409);
  const key=str(data.get('key'),100),secret=str(data.get('secret'),100);
  if(!/^ck_[a-f0-9]{40}$/i.test(key)||!/^cs_[a-f0-9]{40}$/i.test(secret))return error('Enter the WooCommerce consumer key and secret.');
  const credentials=key+':'+secret,probe=await read(env,uid,c.home,credentials,'products',{per_page:1,status:'publish',_fields:'id'},fetcher);
  if(probe.status)return probe;
  if(!Array.isArray(probe.data.body)||probe.data.body.some(p=>!positive(p?.id)))return error('The product endpoint did not return a valid catalogue.',502);
  const encrypted=await seal(env,uid,scope,c.home,credentials);
  const r=await env.DB.prepare('INSERT INTO woo_connections(user_id,scope,home,encrypted,verified_at) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM workspaces WHERE user_id=? AND revision=?) ON CONFLICT(user_id,scope) DO UPDATE SET home=excluded.home,encrypted=excluded.encrypted,verified_at=excluded.verified_at,version=woo_connections.version+1 WHERE woo_connections.version=?').bind(uid,scope,c.home,encrypted,now(),uid,c.stored.revision,row?.version||0).run();
  if(r.meta.changes===1&&row)await env.DB.prepare('DELETE FROM woo_report_preferences WHERE user_id=? AND scope=? AND connection_version=?').bind(uid,scope,row.version).run();
  return r.meta.changes===1?result({connected:true}):error('Your workspace or connection changed. No key was replaced.',409);
 }
 if(!row?.encrypted||row.home!==c.home||String(row.version)!==data.get('version'))return error('Connect or reopen the current business shop first.',409);
 let key;try{key=await open(env,row);}catch{return error('Stored connection could not be unlocked. Reconnect using the correct key.',503);}
 if(action==='woo_newsletter_report'||action==='woo_newsletter_visits'){
  const days=Number(data.get('days')||7),id=data.get('campaign');
  if(![7,30].includes(days)||typeof id!=='string'||!/^[-a-f0-9]{36}$/.test(id))return error('Choose a sent newsletter and 7 or 30 complete dates.');
  const selected=(await trackingEmails(env,uid,c)).find(x=>x.id===id);
  if(!selected)return error('Choose a newsletter from this business with tagged links and at least one accepted send.',409);
  if(action==='woo_newsletter_visits'){const visits=await visitReport(env,uid,c,key,selected.tag,'email',days,fetcher);if(!await stillCurrent(env,uid,c,row)||(await context(env,uid)).stored?.revision!==c.stored.revision)return error('Shop connection or workspace changed.',409);return result({visits});}
  const r=await read(env,uid,c.home,key,'dtr-studio-attribution',{tag:selected.tag,source:'email',days},fetcher);
  if(!await stillCurrent(env,uid,c,row)||(await context(env,uid)).stored?.revision!==c.stored.revision)return error('Shop connection or workspace changed. Reopen the report.',409);
  const report=r.status?null:reportShape(r.data.body,selected.tag,'email',days);
  return result({campaign:selected,report,reason:report?'':'Counts unavailable. Update the WordPress companion to 0.6.0, enable aggregate reports and check WooCommerce Order Attribution.'});
 }
 if(action==='woo_tracking_list')return result({campaigns:trackingCampaigns(c)});
 if(action==='woo_tracking_report'||action==='woo_tracking_visits'){
  const id=data.get('campaign'),source=data.get('source')||'all',days=Number(data.get('days')||7);
  if(!['all',...platforms].includes(source)||![7,30].includes(days))return error('Choose a platform and 7 or 30 complete dates.');
  const candidates=trackingCampaigns(c).filter(x=>x.id===id);
  if(candidates.length!==1||!candidates[0].destination)return error('Choose a saved campaign in this business with an untagged public link to the connected shop.',409);
  const selected=candidates[0],tag=await trackingTag(uid,scope,id),links={};
  for(const platform of platforms){const u=new URL(selected.destination);u.searchParams.set('utm_source',platform);u.searchParams.set('utm_medium','social');u.searchParams.set('utm_campaign',tag);links[platform]=u.href;}
  if(action==='woo_tracking_visits'){const visits=await visitReport(env,uid,c,key,tag,source,days,fetcher);if(!await stillCurrent(env,uid,c,row)||(await context(env,uid)).stored?.revision!==c.stored.revision)return error('Shop connection or workspace changed.',409);return result({visits});}
  const r=await read(env,uid,c.home,key,'dtr-studio-attribution',{tag,source,days},fetcher);
  if(!await stillCurrent(env,uid,c,row)||(await context(env,uid)).stored?.revision!==c.stored.revision)return error('Shop connection or workspace changed. Reopen the report.',409);
  const report=r.status?null:reportShape(r.data.body,tag,source,days);
  return result({campaign:selected,source,links,report,reason:report?'':r.status===403?'Verify the shop reporting permission and enable reports on the companion.':r.status===429?'Daily read limit reached. Try tomorrow.':'Install/update the WordPress companion, enable its aggregate reports and verify WooCommerce Order Attribution and HPOS. Counts were not verified.'});
 }
 if(action==='woo_products'){
  const query=str(data.get('query'),101),page=Number(data.get('page')||1),visibility=data.get('visibility')||'visible';
  if(query.length>100||!Number.isSafeInteger(page)||page<1||page>100||!['visible','hidden','all'].includes(visibility))return error('Choose a valid search and page.');
  const r=await read(env,uid,c.home,key,'products',{status:'publish',per_page:12,page,_fields:productFields,...(query?{search:query}:{})},fetcher);
  if(r.status)return r;if(!Array.isArray(r.data.body))return error('Invalid shop catalogue.',502);
  if(!await stillCurrent(env,uid,c,row))return error('Shop connection changed. Reopen the catalogue.',409);
  return result({products:r.data.body.slice(0,12).map(product).filter(v=>v&&(visibility==='all'||v.visibility===visibility)),page,totalPages:r.data.pages,more:page<100&&(r.data.pages===null?r.data.body.length>=12:page<r.data.pages),checkedAt:now()});
 }
 if(action==='woo_variations'){
  const id=Number(data.get('id')),page=Number(data.get('page')||1);
  if(!positive(id)||!positive(page)||page>100)return error('Choose a published variable product.');
  const parent=await read(env,uid,c.home,key,'products/'+id,{_fields:productFields},fetcher);
  if(parent.status)return parent;const p=product(parent.data.body);
  if(!p||p.id!==id||p.type!=='variable')return error('This product is not a published variable product.',409);
  const r=await read(env,uid,c.home,key,'products/'+id+'/variations',{status:'publish',per_page:12,page,_fields:variationFields},fetcher);
  if(r.status)return r;if(!Array.isArray(r.data.body))return error('Invalid variation response.',502);
  if(!await stillCurrent(env,uid,c,row))return error('Shop connection changed. Reopen the catalogue.',409);
  return result({product:p,variations:r.data.body.slice(0,12).map(variant).filter(Boolean),page,more:page<100&&(r.data.pages===null?r.data.body.length>=12:page<r.data.pages),checkedAt:now()});
 }
 if(action==='woo_sales'){
  const end=new Date(Date.now()-86400000).toISOString().slice(0,10),start=M.offsetDate(end,-6);
  const r=await read(env,uid,c.home,key,'reports/sales',{date_min:start,date_max:end,_fields:reportFields},fetcher);
  if(r.status)return r;const v=Array.isArray(r.data.body)&&r.data.body.length===1?r.data.body[0]:null;
  if(!v||money(v.total_sales)===null||money(v.net_sales)===null||count(v.total_orders)===null||count(v.total_items)===null)return error('WooCommerce did not supply complete comparable aggregate totals.',502);
  if(!await stillCurrent(env,uid,c,row))return error('Shop connection changed. Reopen the report.',409);
  return result({from:start,to:end,gross:money(v.total_sales),net:money(v.net_sales),orders:count(v.total_orders),items:count(v.total_items),currency:null,checkedAt:now()});
 }
 return error('Unsupported shop operation.',501);
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function wooShell(config,nonce){
 if(!config)return '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Shop intelligence</title><main><h1>Set up your business first</h1><a href="/">Return to Studio</a></main></html>';
 const {theme}=config,safe=JSON.stringify(config).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><title>Shop intelligence · '+esc(config.brand)+'</title><link rel="stylesheet" href="/assets/cloud-mail.css"></head><body style="--accent:'+esc(theme.accent)+';--body:'+esc(theme.background)+';--ink:'+esc(theme.ink)+'"><main id="mail-app"><p role="status">Opening your private shop workspace…</p></main><script nonce="'+nonce+'">window.CLOUD_WOO='+safe+'</script><script defer src="/assets/cloud-woo.js"></script></body></html>';
}
