import {runLegacyOptoutBridge} from './mail-migration.mjs';
import {siteReportAction,siteReportShell,runSiteReports,siteWeekly,cloudCampaignTracking} from './site-reports.mjs';
import {runRetention,RETENTION_CRON} from './retention.mjs';
import {retirementFor,retirementBlockedIdentity,retirementAllows,retirementAction} from './account-retirement.mjs';
import M from '../../assets/model.js';
import {accountSummary,accountPage,consentExport} from './account.mjs';
import {accountPaused,changeAccountActivity,allowedWhilePaused} from './account-activity.mjs';
import {prepareMigration} from './migration.mjs';
import { authenticate } from './auth.mjs';
import { parseImage,mediaKey,validMediaId,toData,storeImage } from './media.mjs';
import {cleanupPreview,cleanupArtwork} from './media-cleanup.mjs';
import { bufferAction,credentialReady } from './buffer.mjs';
import { mailAction,mailScope,mailConfig,mailStatus,mailWeekly } from './mail.mjs';
import { mailShell } from './mail-ui.mjs';
import {publicPreferences} from './mail-preferences.mjs';
import {checkoutAction,receiveCheckout} from './mail-checkout.mjs';
import { deliveryAction,publicMail } from './mail-delivery.mjs';
import {welcomeAction,runWelcome} from './mail-welcome.mjs';
import { queueAction,runMailQueue,queueSummary } from './mail-queue.mjs';
import { receiveWebhook,receiveForwardWebhook,webhookSettings } from './mail-webhook.mjs';
import { avAction } from './av.mjs';
import { publishingAction,publishingReady,collectScheduledMetrics } from './publishing.mjs';
import {ownerAIAction} from './ai-owner.mjs';
import { aiStatus,aiPreference,aiGenerate } from './ai.mjs';
import {discoveryStatus,discoveryPreference,discoveryAction} from './discovery.mjs';
import {artworkStatus,artworkPreference,artworkGenerate} from './ai-artwork.mjs';
import {weeklyStatus,weeklyUpdate,runDexWeekly} from './dex-weekly.mjs';
import {monthlyStatus,monthlyUpdate,runDexMonthly} from './dex-monthly.mjs';
import {websiteAction,websiteHosts,websiteHome,websiteImage,websiteBrandAction} from './website.mjs';
import {wooAction,wooConfig,wooShell,wooWeekly,runWooReports} from './woo.mjs';
import {pilotSafe,pilotHost} from './pilot.mjs';
import {pilotReadiness,pilotReadinessPage} from './pilot-readiness.mjs';
export const VERSION='cloud-0.66.0';
const headers={'Cache-Control':'private, no-store, max-age=0','X-Robots-Tag':'noindex, nofollow, noarchive','X-Frame-Options':'DENY','Referrer-Policy':'same-origin','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'};
const json=(success,data,status=200)=>new Response(JSON.stringify({success,data}),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
const ok=data=>json(true,data);
const fail=(message,status=400)=>json(false,{message},status);
const enc=new TextEncoder();
const defaults=()=>({revision:0,campaigns:[],welcome:false,brand:'My business'});
const unavailable=()=>({configured:false,ready:false,reason:'not_enabled'});
const providers=async(env,uid)=>({pollinations_image:await artworkStatus(env,uid,'pollinations'),tavily:await discoveryStatus(env,uid,'tavily'),pexels:await discoveryStatus(env,uid,'pexels'),gemini:await aiStatus(env,uid,'gemini'),groq:await aiStatus(env,uid,'groq'),cloudflare:await aiStatus(env,uid),cloudflare_image:await artworkStatus(env,uid)});
const htmlEscape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeJSON=x=>JSON.stringify(x).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const safeColour=(x,fallback)=>typeof x==='string'&&/^#[\da-f]{6}$/i.test(x)?x:fallback;
async function user(env,id){
 await env.DB.prepare('INSERT INTO studio_users(subject) VALUES(?) ON CONFLICT(subject) DO NOTHING').bind(id.subject).run();
 return await env.DB.prepare('SELECT id FROM studio_users WHERE subject=?').bind(id.subject).first();
}
async function workspace(env,uid){
 const row=await env.DB.prepare('SELECT revision,body FROM workspaces WHERE user_id=?').bind(uid).first();
 if(!row)return defaults();
 const value=JSON.parse(row.body);value.revision=row.revision;return value;
}
function clean(v,depth=0){
 if(depth>12)throw Error('Workspace nesting is too deep.');
 if(v===null||typeof v==='boolean')return v;
 if(typeof v==='number'&&Number.isFinite(v))return v;
 if(typeof v==='string'){if(enc.encode(v).length>64000)throw Error('A field exceeds its size limit.');return v;}
 if(Array.isArray(v)){if(v.length>500)throw Error('Too many items.');return v.map(x=>clean(x,depth+1));}
 if(isObj(v)){const entries=Object.entries(v);if(entries.length>500)throw Error('Too many fields.');const out=Object.create(null);for(const [k,val] of entries){if(!/^[A-Za-z0-9_-]{1,80}$/.test(k)||['__proto__','constructor','prototype'].includes(k))throw Error('Invalid workspace field.');out[k]=clean(val,depth+1);}return out;}
 throw Error('Invalid workspace value.');
}
async function save(env,uid,raw){
 if(typeof raw!=='string'||enc.encode(raw).length>1500000)return fail('Workspace is too large. Export a backup before reducing its size.',413);
 let next;try{next=clean(JSON.parse(raw));}catch{return fail('Invalid workspace data. Your previous save is unchanged.');}
 if(!isObj(next)||!Array.isArray(next.campaigns)||next.campaigns.length>100||!Number.isSafeInteger(next.revision)||next.revision<0||next.campaigns.some(c=>!isObj(c)||typeof c.id!=='string'||!c.id||!Array.isArray(c.drafts)))return fail('Invalid workspace or campaign limit reached.');
 const requested=next.revision;next.revision=requested+1;
 const body=JSON.stringify(next);
 const old=await workspace(env,uid);
 if(old.revision!==requested){
  if(old.revision===requested+1&&JSON.stringify(old)===body)return ok({revision:old.revision,replayed:true});
  return fail('A newer version exists. Export your current changes, then reload this page.',409);
 }
 // The conditional update/insert is atomic even when two tabs save together.
 let result;try{result=await env.DB.prepare('INSERT INTO workspaces(user_id,revision,body) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET revision=excluded.revision,body=excluded.body,updated_at=CURRENT_TIMESTAMP WHERE workspaces.revision=?').bind(uid,next.revision,body,requested).run();}catch(ex){if(String(ex?.message).includes('STUDIO_MEDIA_REFERENCE'))return fail('A private image was removed or is being removed. Re-upload the artwork before saving.',409);if(String(ex?.message).includes('STUDIO_AV_REFERENCE'))return fail('A saved audio or video reference is not ready. Reopen the draft or upload the media again.',409);if(String(ex?.message).includes('STUDIO_BUFFER_CLAIM'))return fail('A Buffer attempt already exists for this draft. Check the publishing calendar before using your phone.',409);throw ex;}
 return result.meta.changes===1?ok({revision:next.revision}):fail('Another tab saved first. Export your changes and reload.',409);
}
async function mediaStore(env,uid,data){
 const r=await storeImage(env,uid,data);return r.status?fail(r.message,r.status):ok(r.data);
}
async function imageFor(env,uid,id){
 if(!validMediaId(id))return null;
 const row=await env.DB.prepare('SELECT mime,bytes FROM private_media m WHERE user_id=? AND id=? AND NOT EXISTS(SELECT 1 FROM media_cleanup_claims c WHERE c.user_id=m.user_id AND c.image_id=m.id)').bind(uid,id).first();
 if(!row)return null;
 const media=await env.MEDIA.get(mediaKey(uid,id));if(!media||media.size!==row.bytes)return null;
 return {media,mime:row.mime};
}
function installBranding(state){
 const key=M.bufferBusinessKey(state),row=key&&Array.isArray(state.cloudInstallBranding)?state.cloudInstallBranding.find(x=>x?.key===key):null;
 const theme=safeColour(state.splashBackground,safeColour(state.studioTheme?.accent,'#137855'));
 return {colour:safeColour(row?.colour,theme),mode:row?.mode==='upload'?'upload':row?.mode==='logo'?'logo':'built-in',small:validMediaId(row?.small)?row.small:'',large:validMediaId(row?.large)?row.large:''};
}
async function installIcon(env,uid,id,size){
 const found=await imageFor(env,uid,id);if(!found||found.mime!=='image/png'||found.media.size>1200000)return null;
 const bytes=new Uint8Array(await found.media.arrayBuffer());
 if(bytes.length<33||bytes.slice(0,8).join(',')!=='137,80,78,71,13,10,26,10')return null;
 const view=new DataView(bytes.buffer);if(view.getUint32(16)!==size||view.getUint32(20)!==size)return null;
 return bytes;
}
function iconPath(size,id){return id?'/app-icon/'+size+'/'+id:'/assets/studio-icon-'+size+'.png';}
async function manifest(env,uid,state){
 const b=installBranding(state),small=b.mode!=='built-in'&&await installIcon(env,uid,b.small,192)?b.small:'',large=b.mode!=='built-in'&&await installIcon(env,uid,b.large,512)?b.large:'';
 const title=state.businessProfile&&typeof state.brand==='string'?state.brand.trim().slice(0,80):'Marketing Studio';
 return {id:'/',name:state.businessProfile?title+' · Marketing Studio':'Marketing Studio',short_name:title.slice(0,24),start_url:'/',scope:'/',display:'standalone',background_color:b.colour,theme_color:safeColour(state.studioTheme?.accent,'#137855'),icons:[{src:iconPath(192,small),sizes:'192x192',type:'image/png',purpose:'any maskable'},{src:iconPath(512,large),sizes:'512x512',type:'image/png',purpose:'any maskable'}]};
}
function splashInk(hex){const v=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4));return v[0]*.2126+v[1]*.7152+v[2]*.0722>.179?'#000000':'#ffffff';}
async function boundedForm(req,limit=8000000){
 const length=Number(req.headers.get('content-length')||0);
 if(length>limit)throw Error('Request is too large.');
 let total=0;const chunks=[],reader=req.body?.getReader();
 if(!reader)throw Error('Missing request body.');
 try{for(;;){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();throw Error('Request is too large.');}chunks.push(value);}}finally{reader.releaseLock();}
 return await new Response(new Blob(chunks),{headers:{'content-type':req.headers.get('content-type')||''}}).formData();
}
async function api(req,env,uid,identity,bufferFetch,mailFetch,websiteFetch,wooFetch,aiFetch,discoveryFetch){
 if(req.method!=='POST')return fail('Use POST.',405);
 if(req.headers.get('origin')!==new URL(req.url).origin)return fail('This request must come from your Studio.',403);
 let data;try{data=await boundedForm(req);}catch{return fail('Invalid or oversized request.',413);}
 const action=data.get('action');
 if(action==='dtrms_session')return ok({user:uid,nonce:identity.nonce,version:VERSION,revision:(await workspace(env,uid)).revision});
 if(data.get('nonce')!==identity.nonce)return fail('Your Cloudflare Access session changed. Sign in again and check your session.',401);
 if(action==='cloud_account_retirement'){const r=await retirementAction(env,uid,identity,data);return r.status?fail(r.message,r.status):new Response(null,{status:303,headers:{...headers,Location:'/account'}});}
 if(await retirementFor(env,uid)&&!retirementAllows(action))return fail('Account retirement requested. Cancel the request before editing or unlocking.',409);
 if(action==='cloud_account_activity'){const r=await changeAccountActivity(env,uid,data);return r.status?fail(r.message,r.status):new Response(null,{status:303,headers:{...headers,Location:'/account'}});}
 if(await accountPaused(env,uid)&&!allowedWhilePaused(action,data))return fail('This account is paused. Open Account & data to unlock activity. Saved work has not been lost.',409);
 if(typeof action==='string'&&action.startsWith('mail_checkout_')){const r=await checkoutAction(env,uid,data);return r.status?fail(r.message,r.status):ok(r.data);}
 if(typeof action==='string'&&action.startsWith('mail_welcome_')){const r=await welcomeAction(env,uid,data);return r.status?fail(r.message,r.status):ok(r.data);}
 if(typeof action==='string'&&action.startsWith('mail_webhook_')){const r=await webhookSettings(env,uid,data);return r.status?fail(r.message,r.status):ok(r.data);}
 if(typeof action==='string'&&action.startsWith('mail_queue_')){const r=await queueAction(env,uid,data);return r.status?fail(r.message,r.status):ok(r.data);}
 if(typeof action==='string'&&['mail_delivery_status','mail_delivery_config','mail_delivery_disconnect','mail_test_send','mail_test_received','mail_signup_toggle','mail_unsubscribe_link'].includes(action)){const r=await deliveryAction(env,uid,identity,data,mailFetch);return r.status?fail(r.message,r.status):ok(r.data);}
 if(typeof action==='string'&&action.startsWith('mail_')){const r=await mailAction(env,uid,data,websiteFetch);return r.status?fail(r.message,r.status):ok(r.data);}
 if(typeof action==='string'&&action.startsWith('site_report_')){const r=await siteReportAction(env,uid,data,websiteFetch);return r.status?fail(r.message,r.status):ok(r.data);}
 if(typeof action==='string'&&action.startsWith('woo_')){const r=await wooAction(env,uid,data,wooFetch);return r.status?fail(r.message,r.status):ok(r.data);}
 switch(action){
 case 'cloud_account_consent_export':{const r=await consentExport(env,uid,await workspace(env,uid),data,new URL(req.url).origin);return r.status?fail(r.message,r.status):new Response(r.body,{headers:{...headers,'Content-Type':'application/json; charset=utf-8','Content-Disposition':'attachment; filename="studio-consent-register.json"'}});}
 case 'cloud_discovery_preference':{const r=await discoveryPreference(env,uid,data);return r.status?fail(r.message,r.status):ok({providers:await providers(env,uid)});}
 case 'dtrms_stock_video_import':{const r=await discoveryAction(env,uid,data,discoveryFetch);return r.status?fail(r.message,r.status):new Response(r.data.clip,{headers:{...headers,'Content-Type':'video/mp4','Content-Length':String(r.data.clip.length)}});}
 case 'dtrms_stock_search':case 'dtrms_research':case 'dtrms_stock_photo_search':case 'dtrms_stock_photo_import':{const r=await discoveryAction(env,uid,data,discoveryFetch);return r.status?fail(r.message,r.status):ok(r.data);}
 case 'dtrms_cloud_campaign_tracking':{const r=await cloudCampaignTracking(env,uid,data);return r.status?fail(r.message,r.status):ok(r.data);}
 case 'dtrms_cloud_site_weekly':{const r=await siteWeekly(env,uid,data.get('revision'));return r.status?fail(r.message,r.status):ok(r.data);}
 case 'dtrms_cloud_woo_weekly':{const r=await wooWeekly(env,uid,data,wooFetch,websiteFetch);return r.status?fail(r.message,r.status):ok(r.data);}
 case 'dtrms_cloud_website_brand':{const r=await websiteBrandAction(env,uid,data,websiteFetch);return r.status?fail(r.message,r.status):ok(r.data);}
 case 'dtrms_cloud_website_collection':case 'dtrms_cloud_product_check':case 'dtrms_business_website_ideas':case 'dtrms_business_destination_check':{const r=await websiteAction(env,uid,data,websiteFetch);return r.status?fail(r.message,r.status):ok(r.data);}
 case 'dtrms_av_begin':case 'dtrms_av_put':case 'dtrms_av_finish':case 'dtrms_av_info':case 'dtrms_av_read':case 'dtrms_av_cleanup':{
  const result=await avAction(env,uid,action,data);return result.status?fail(result.message,result.status):ok(result.data);
 }
 case 'cloud_backup_prepare':{
  const current=await workspace(env,uid);if(current.revision===0)return fail('Save your workspace before exporting a portable backup.',409);
  const plan=await prepareMigration(env,uid,JSON.stringify(current),imageFor,{includeAV:true});if(plan.status)return fail(plan.message,plan.status);
  // Metadata and exact owner-scoped file IDs only; the browser downloads bytes in bounded individual transfers.
  const sum=plan.files.reduce((n,f)=>n+f.bytes,0);
  if(sum>100000000)return fail('Portable backups support up to 100 MB of media. Download larger media separately.',413);
  if(enc.encode(JSON.stringify(plan.state)).length>1500000)return fail('Workspace backup exceeds the editable metadata limit.',413);
  return ok({state:plan.state,summary:plan.summary,files:plan.files,revision:current.revision});
 }
 case 'cloud_migration_preview':case 'cloud_migration_apply':{
  const current=await workspace(env,uid);
  if(current.revision!==0||current.campaigns?.length||current.businessProfile)return fail('Import into a new, unconfigured Studio workspace. Existing data will not be overwritten.',409);
  const plan=await prepareMigration(env,uid,data.get('backup'),imageFor,{includeAV:data.get('mode')==='portable'});if(plan.status)return fail(plan.message,plan.status);
  if(action==='cloud_migration_preview')return ok({summary:plan.summary,review:plan.review});
  if(data.get('review')!==plan.review||data.get('confirm')!=='yes')return fail('Review this exact backup and confirm the import first.',400);
  return save(env,uid,JSON.stringify(plan.state));
 }
 case 'dtrms_save':return save(env,uid,data.get('state'));
 case 'dtrms_media_cleanup_preview':{const r=await cleanupPreview(env,uid);return ok(r.data);}
 case 'dtrms_media_cleanup':{const r=await cleanupArtwork(env,uid,data);return r.status?fail(r.message,r.status):ok(r.data);}
 case 'dtrms_media_store':return mediaStore(env,uid,data.get('image'));
 case 'dtrms_media_read':{
  const found=await imageFor(env,uid,data.get('id'));if(!found)return fail('Saved artwork not found in this workspace.',404);
  return ok({data:toData(await found.media.arrayBuffer(),found.mime)});
 }
 case 'dtrms_pub_calendar':case 'dtrms_pub_receipt':case 'dtrms_pub_schedule':
 case 'dtrms_pub_preview':case 'dtrms_pub_refresh':case 'dtrms_pub_resolve':case 'dtrms_pub_slots':case 'dtrms_pub_metrics_settings':{
  const result=await publishingAction(env,uid,action,data,bufferFetch,websiteFetch);
  return result.status?json(false,{message:result.message,retrySafe:result.retrySafe===true},result.status):ok(result.data);
 }
 case 'dtrms_pub_settings':
 case 'dtrms_pub_orgs':
 case 'dtrms_pub_channels':{
  const result=await bufferAction(env,uid,action,data,bufferFetch);
  return result.status?fail(result.message,result.status):ok(result.data);
 }
 case 'dtrms_ai':{const r=await aiGenerate(env,uid,data.get('context'),aiFetch);return r.status?fail(r.message,r.status):ok({...r.data,providers:await providers(env,uid)});}
 case 'cloud_owner_ai_connection':{const r=await ownerAIAction(env,uid,data,['tavily','pexels'].includes(data.get('provider'))?discoveryFetch:aiFetch);return r.status?fail(r.message,r.status):ok({providers:await providers(env,uid),...r.data});}
 case 'cloud_ai_preference':{const r=await aiPreference(env,uid,data);return r.status?fail(r.message,r.status):ok({providers:await providers(env,uid)});}
 case 'dtrms_artwork':{const r=await artworkGenerate(env,uid,data,aiFetch);return r.status?fail(r.message,r.status):ok({...r.data,providers:await providers(env,uid)});}
 case 'cloud_artwork_preference':{const r=await artworkPreference(env,uid,data);return r.status?fail(r.message,r.status):ok({providers:await providers(env,uid)});}
 case 'dtrms_provider_status':return ok({providers:await providers(env,uid)});
 case 'dtrms_launch_status':return ok(await mailStatus(env,uid,await workspace(env,uid)));
 case 'dtrms_mail_weekly_report':{const w=await workspace(env,uid),r=await mailWeekly(env,uid,w);if(r.status)return fail(r.message,r.status);const scope=await mailScope(uid,w);return ok({...r.data,campaigns:(await queueSummary(env,uid,scope.key,r.data.from,new Date().toISOString().slice(0,10))).slice(0,6).map(c=>({...c,subject:String(c.subject||'').slice(0,150)}))});}
 case 'dtrms_diagnostics':return ok({version:VERSION,platform:'Cloudflare Workers',revision:(await workspace(env,uid)).revision,https:true,providers:await providers(env,uid)});
 case 'dtrms_dex_monthly_status':return ok({monthly:await monthlyStatus(env,uid,data.get('refresh')==='1')});
 case 'dtrms_dex_monthly_update':{const r=await monthlyUpdate(env,uid,data);return r.status?fail(r.message,r.status):ok(r.data);}
 case 'dtrms_dex_weekly_status':return ok({weekly:await weeklyStatus(env,uid,null,data.get('refresh')==='1')});
 case 'dtrms_dex_weekly_update':{const r=await weeklyUpdate(env,uid,data);return r.status?fail(r.message,r.status):ok(r.data);}
 default:return fail('This integration is not yet available in the Cloudflare preview. Your drafts remain saved; no external action was taken.',501);
 }
}
async function shell(state,identity,uid,origin,cspNonce,env){
 const serviceStatus=await providers(env,uid),branding=installBranding(state),appIcon=branding.mode!=='built-in'&&branding.large?iconPath(512,branding.large):iconPath(512,'');
 const logo=validMediaId(state.defaultLogoId)?'/brand-image/'+state.defaultLogoId:'';
 const splash=validMediaId(state.splashArtworkId)?'/brand-image/'+state.splashArtworkId:'';
 const config={cloudflare:true,pilot:env.STUDIO_PILOT==='yes',bufferDiscovery:credentialReady(env),bufferPublishing:publishingReady(env),launchWizard:true,front:true,canConfigure:true,state,sessionUser:uid,name:identity.name,nonce:identity.nonce,version:VERSION,ajax:'/api/studio',siteHome:websiteHome(env,state),siteUrl:websiteHome(env,state),cloudWebsiteHosts:websiteHosts(env),publicShopImage:credentialReady(env)?'/website-image':'',studioUrl:origin+'/',nativeShop:false,shopReports:false,shopTracking:false,mailReports:!!state.businessProfile,mailDesk:origin+'/mail',wooDesk:origin+'/shop',aiReady:['gemini','groq','cloudflare'].some(p=>serviceStatus[p]?.ready),providers:serviceStatus,background:{},dexWeekly:await weeklyStatus(env,uid),stockReady:!!serviceStatus.pexels?.ready,releaseCheck:false,pwaIcon:appIcon,pwaWorker:'/studio-worker.js',loginUrl:origin+'/',logoutUrl:origin+'/cdn-cgi/access/logout'};
 if(logo)config.workspaceLogo={id:state.defaultLogoId,data:logo};
 const title=htmlEscape(state.welcome||state.businessProfile?state.brand||'Marketing Studio':'Marketing Studio');
 const accent=safeColour(state.studioTheme?.accent,'#137855'),bg=safeColour(state.splashBackground,accent);
 const css='--launch-accent:'+accent+';--launch-deep:#162333;--splash-bg:'+bg+';--splash-ink:'+splashInk(bg);
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="'+safeColour(state.studioTheme?.accent,'#137855')+'"><title>'+title+'</title><link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials"><link rel="apple-touch-icon" href="'+htmlEscape(appIcon)+'"><link rel="stylesheet" href="/assets/studio.css"></head><body class="dtrms-front-body"><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"><div class="ms-launch" style="'+css+'"><img class="'+(splash?'ms-launch-art':logo?'ms-launch-brand':'')+'" src="'+(splash||logo||'/assets/login-mark.svg')+'" alt=""><h1>'+title+'</h1><p role="status">Opening your private Cloudflare workspace…</p><div class="ms-launch-line" aria-hidden="true"></div></div></div><noscript>Enable JavaScript to open Studio.</noscript></main><script nonce="'+cspNonce+'">window.DTRMS='+safeJSON(config)+'</script>'+['model','artwork','av','music','training','cloud-transfer','studio'].map(n=>'<script defer src="/assets/'+n+'.js"></script>').join('')+'</body></html>';
}
// Injection is available to tests via module import only; deployed fetch always
// uses real Access verification, never an environment flag or test header.
export function createWorker({verify=authenticate,bufferFetch=fetch,mailFetch=fetch,websiteFetch=fetch,wooFetch=fetch,aiFetch=fetch,discoveryFetch=fetch}={}){
 return {async scheduled(event,env){if(env.STUDIO_PILOT==='yes')return;if(event?.cron===RETENTION_CRON){await runRetention(env);return;}if(!event?.cron||event.cron==='37 * * * *')await collectScheduledMetrics(env,bufferFetch);if(!event?.cron||event.cron==='*/5 * * * *'){await runLegacyOptoutBridge(env,websiteFetch);await runMailQueue(env,mailFetch);await runWelcome(env,mailFetch);}if(!event?.cron||event.cron==='17 * * * *'){await runDexWeekly(env);await runDexMonthly(env);}if(!event?.cron||event.cron==='47 * * * *'){await runWooReports(env,wooFetch,websiteFetch);await runSiteReports(env,websiteFetch);}},async fetch(req,env){
  const url=new URL(req.url);
  if(env.STUDIO_PILOT==='yes'){
   if(!pilotSafe(env)||!pilotHost(env.STUDIO_PILOT_HOST)||url.hostname!==env.STUDIO_PILOT_HOST||url.protocol!=='https:')return fail('Pilot configuration is not ready.',503);
   if(/^\/(mail-webhook|mail-forward-webhook|checkout-signup|preferences|preferences-confirm|subscribe|confirm|unsubscribe)\//.test(url.pathname))return fail('Public endpoints are disabled in the private pilot.',404);
  }
  if(/^\/(preferences|preferences-confirm)\//.test(url.pathname))return publicPreferences(req,env,mailFetch,boundedForm);
  if(url.pathname.startsWith('/checkout-signup/'))return receiveCheckout(req,env,mailFetch);
  if(url.pathname.startsWith('/mail-forward-webhook/'))return receiveForwardWebhook(req,env);
  if(url.pathname.startsWith('/mail-webhook/'))return receiveWebhook(req,env);
  if(/^\/(subscribe|confirm|unsubscribe)\//.test(url.pathname))return publicMail(req,env,mailFetch,boundedForm);
  if(url.pathname.startsWith('/assets/'))return env.ASSETS.fetch(req);
  if(url.pathname==='/studio-worker.js'){const asset=await env.ASSETS.fetch(req);return new Response(asset.body,{status:asset.status,headers:{...headers,'Content-Type':'application/javascript; charset=utf-8','Service-Worker-Allowed':'/'}});}
  if(url.pathname==='/pilot-check'&&env.STUDIO_PILOT!=='yes')return fail('Not found.',404);
  if(url.pathname!=='/'&&url.pathname!=='/pilot-check'&&url.pathname!=='/account'&&url.pathname!=='/mail'&&url.pathname!=='/shop'&&url.pathname!=='/website-stats'&&url.pathname!=='/api/studio'&&url.pathname!=='/website-image'&&url.pathname!=='/manifest.webmanifest'&&!url.pathname.startsWith('/app-icon/')&&!url.pathname.startsWith('/brand-image/'))return fail('Not found.',404);
  const identity=await verify(req,env);
  if(!identity)return fail('Sign in through the configured Cloudflare Access application.',401);
  try{
   if(url.pathname==='/pilot-check'){
    if(req.method!=='GET')return fail('Use GET.',405);
    const checks=await pilotReadiness(env,url.origin);
    return new Response(pilotReadinessPage(checks,VERSION),{status:checks.every(c=>c.ok)?200:503,headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'none'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"}});
   }
   if(await retirementBlockedIdentity(env,identity.subject))return fail('This account is sealed or retired. Contact the installation administrator.',403);
   const {id:uid}=await user(env,identity);
   if(url.pathname==='/api/studio')return await api(req,env,uid,identity,bufferFetch,mailFetch,websiteFetch,wooFetch,aiFetch,discoveryFetch);
   if(req.method!=='GET')return fail('Use GET.',405);
   if(url.pathname==='/website-image'){if(await accountPaused(env,uid))return fail('Account activity is paused.',409);const r=await websiteImage(env,uid,url,websiteFetch);if(r.status)return fail(r.message,r.status);return new Response(r.image.bytes,{headers:{...headers,'Content-Type':r.image.mime,'Content-Length':String(r.image.bytes.length)}});}
   const state=await workspace(env,uid);
   if(url.pathname==='/manifest.webmanifest')return new Response(JSON.stringify(await manifest(env,uid,state)),{headers:{...headers,'Content-Type':'application/manifest+json; charset=utf-8','Vary':'Cookie, CF-Access-Jwt-Assertion'}});
   if(url.pathname.startsWith('/app-icon/')){
    const match=/^\/app-icon\/(192|512)\/([a-f0-9]{64})$/.exec(url.pathname),b=installBranding(state);
    if(!match||b.mode==='built-in'||match[2]!== (match[1]==='192'?b.small:b.large))return fail('Not found.',404);
    const bytes=await installIcon(env,uid,match[2],Number(match[1]));if(!bytes)return fail('Not found.',404);
    return new Response(bytes,{headers:{...headers,'Content-Type':'image/png','Vary':'Cookie, CF-Access-Jwt-Assertion'}});
   }
   if(url.pathname.startsWith('/brand-image/')){
    const id=url.pathname.split('/').at(-1);
    if(id!==state.defaultLogoId&&id!==state.splashArtworkId)return fail('Not found.',404);
    const found=await imageFor(env,uid,id);if(!found)return fail('Not found.',404);
    return new Response(found.media.body,{headers:{...headers,'Content-Type':found.mime}});
   }
   if(url.pathname==='/account')return new Response(accountPage(state,identity,await accountSummary(env,uid,state),env.STUDIO_PILOT==='yes'),{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"}});
   const cspNonce=crypto.randomUUID().replace(/-/g,'');
   if(url.pathname==='/website-stats')return new Response(siteReportShell(await mailScope(uid,state),identity,cspNonce),{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'self' 'nonce-"+cspNonce+"'; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"}});
   if(url.pathname==='/shop'){return new Response(wooShell(await wooConfig(env,uid,state,identity),cspNonce),{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'self' 'nonce-"+cspNonce+"'; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"}});}
   if(url.pathname==='/mail'){
    const scope=await mailScope(uid,state),config=scope?mailConfig(state,scope,identity):null;
    return new Response(mailShell(config,cspNonce),{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'self' 'nonce-"+cspNonce+"'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"}});
   }
   return new Response(await shell(state,identity,uid,url.origin,cspNonce,env),{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'self' 'nonce-"+cspNonce+"'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; media-src 'self' data: blob:; connect-src 'self'; font-src 'self' data:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"}});
  }catch{ return fail('Studio storage is unavailable. Your earlier saved work has not been replaced by an empty workspace.',503);}
 }};
}
export default createWorker();
