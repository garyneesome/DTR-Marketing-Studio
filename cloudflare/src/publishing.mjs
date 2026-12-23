import M from '../../assets/model.js';
import {checkPublicProduct} from './website.mjs';
import { digest } from './auth.mjs';
import { parseImage } from './media.mjs';
import { readyVideo } from './av.mjs';
import { credentialReady,readKey,reserve,readJSON,graph,channels,BufferError } from './buffer.mjs';
const enc=new TextEncoder(),now=()=>new Date().toISOString();
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(v);
const caption=v=>typeof v==='string'?v.replace(/\r\n?/g,'\n').trim():'';
const hash=v=>digest(enc.encode(v));
const statuses=['draft','error','needs_approval','scheduled','sending','sent'];
const videoKinds=['TikTok video','Short video idea'];
const allowed=['Facebook post','Instagram post','Instagram / Facebook Story',...videoKinds];
export const metricsReady=env=>credentialReady(env)&&env.STUDIO_ENABLE_AUTO_METRICS==='yes';
export const publishingReady=env=>credentialReady(env)&&env.STUDIO_ENABLE_BUFFER_PUBLISHING==='yes';
const result=data=>({data});
const error=(message,status=400,retrySafe=false)=>({message,status,retrySafe});
const rec=row=>row?{key:row.receipt_key,campaign:row.campaign,draft:row.draft,channelId:row.channel_id,kind:row.kind,channel:row.channel_name,receipt:JSON.parse(row.receipt)}:null;
const wrap=row=>({receipt:row?.receipt||null,record:row});
const load=async(env,uid,c,d)=>rec(await env.DB.prepare('SELECT * FROM buffer_receipts WHERE user_id=? AND campaign=? AND draft=?').bind(uid,c,d).first());
const keyRow=async(env,uid,key)=>await env.DB.prepare('SELECT * FROM buffer_receipts WHERE user_id=? AND receipt_key=?').bind(uid,key).first();
const stateRow=async(env,uid)=>await env.DB.prepare('SELECT revision,body FROM workspaces WHERE user_id=?').bind(uid).first();
async function remove(env,uid,key,body){
 return (await env.DB.prepare('DELETE FROM buffer_receipts WHERE user_id=? AND receipt_key=? AND receipt=?').bind(uid,key,JSON.stringify(body)).run()).meta.changes===1;
}
async function writeReceipt(env,uid,key,before,after){
 return (await env.DB.prepare('UPDATE buffer_receipts SET receipt=? WHERE user_id=? AND receipt_key=? AND receipt=?').bind(JSON.stringify(after),uid,key,JSON.stringify(before)).run()).meta.changes===1;
}
async function upload(key,org,image,fetcher){
 const video=image.mime.startsWith('video/'),ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp','video/mp4':'mp4','video/webm':'webm'}[image.mime];
 const res=await fetcher('https://uploads.buffer.com/uploads',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+key,'Tus-Resumable':'1.0.0','Content-Type':'application/offset+octet-stream','Upload-Length':String(image.bytes.length),'Upload-Metadata':'filename '+btoa('promotion.'+ext)+',organizationId '+btoa(org)},body:image.bytes,signal:AbortSignal.timeout(video?50000:25000)});
 if(res.status!==201)throw Error('media rejected');
 const asset=await readJSON(res);if(asset?.status!=='ready'||asset.type!==(video?'video':'image')||!id(asset.id))throw Error('media not ready');return asset.id;
}
const storyKind='Instagram / Facebook Story';
const matches=(kind,ch)=>(kind==='Facebook post'||kind===storyKind)&&ch.service==='facebook'&&ch.type==='page'||(kind==='Instagram post'||kind===storyKind||kind==='Short video idea')&&ch.service==='instagram'&&ch.type==='business'&&!ch.metadata?.defaultToReminders||videoKinds.includes(kind)&&ch.service==='tiktok'&&!ch.metadata?.defaultToReminders;
const CREATE='mutation CreatePost($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id channelId text dueAt status assets { id } } } ... on MutationError { message } } }';
async function send(env,uid,key,input,fetcher){
 // Caller has already reserved quota and durably recorded an attempt. Never retry this mutation.
 const res=await fetcher('https://api.buffer.com',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({query:CREATE,variables:{input}}),signal:AbortSignal.timeout(20000)});
 const data=await readJSON(res);
 if(!res.ok||data.errors?.length)return {unknown:true};
 const action=data?.data?.createPost;
 if(action&&typeof action.message==='string'&&!action.post)return {rejected:true};
 return id(action?.post?.id)?{post:action.post}:{unknown:true};
}
async function schedule(env,uid,data,fetcher,websiteFetch){
 if(!publishingReady(env))return error('Enable Buffer publishing on your Cloudflare installation after testing.',501,true);
 const c=data.get('campaign'),d=data.get('draft'),org=data.get('org'),channel=data.get('channel'),rev=data.get('revision');
 if(!id(c)||!id(d)||!id(org)||!id(channel)||!/^\d+$/.test(String(rev))||data.get('approved')!=='yes')return error('Review the saved draft, destination and timing before sending.',400,true);
 const already=await load(env,uid,c,d);if(already)return result(wrap(already));
 const stored=await stateRow(env,uid);
 if(!stored||stored.revision!==Number(rev))return error('Your workspace changed. Reload and review the saved draft.',409,true);
 const state=JSON.parse(stored.body),campaign=state.campaigns.find(x=>x.id===c),draft=campaign?.drafts.find(x=>x.id===d);
 if(!draft||!allowed.includes(draft.kind)||!M.postReady(draft)||draft.manualHandoffAt||draft.manualPublishedOn||draft.manualReminderAt||M.draftCaptionIssue(draft))return error('Approve a saved image, Story or completed short video with no manual publication or reminder.',409,true);
 if(campaign.publicCatalogue){const ref=campaign.publicCatalogue;if(ref.link!==campaign.link)return error('The product destination changed. Review the campaign before scheduling.',409,true);const check=await checkPublicProduct(env,uid,state,ref,websiteFetch);if(check.status)return error(check.message,check.status,true);if(ref.onSale===true&&check.data.product.onSale!==true)return error('The shop no longer reports the selected sale. Review the wording and artwork before scheduling.',409,true);}
 const story=draft.kind===storyKind,video=videoKinds.includes(draft.kind),reviewedText=caption(video?draft.videoCaption:draft.text),text=story?'':reviewedText;
 if(story&&data.get('storyArtworkOnly')!=='yes')return error('Confirm the artwork is the complete Story; captions, links and music will not be sent.',400,true);
 if(!reviewedText||enc.encode(reviewedText).length>8800||caption(data.get('text'))!==reviewedText)return error('The reviewed wording differs from the saved caption. Reopen the draft.',409,true);
 const saved=M.savedBufferBusiness(state,campaign),services=story?['facebook','instagram']:draft.kind==='TikTok video'?['tiktok']:draft.kind==='Short video idea'?['instagram','tiktok']:[draft.kind==='Facebook post'?'facebook':'instagram'],selection=saved?.channels.find(ch=>ch.id===channel&&services.includes(ch.service)),service=selection?.service;
 if(!saved||saved.org!==org||!selection)return error('Choose and save the correct Buffer account for this campaign’s business in Guided setup.',409,true);
 const due=data.get('due')||'',sendNow=data.get('sendNow')==='yes';
 if(!['','automatic'].includes(data.get('delivery')||'')||data.get('delivery')!=='automatic'||sendNow&&due||due&&(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(due)||!Number.isFinite(Date.parse(due))||Date.parse(due)<Date.now()+60000))return error('Choose automatic delivery and a valid future time, or the next available slot.',400,true);
 if(video&&(data.get('videoId')!==draft.videoId||draft.videoApproved!==true))return error('Reopen and approve this exact saved video.',409,true);
 const image=video?await readyVideo(env,uid,draft.videoId):await parseImage(data.get('image'));if(!image)return error(video?'The reviewed private video is unavailable or invalid. Save it again.':'The reviewed artwork is invalid or exceeds the image limit.',400,true);
 let token,target;
 try{token=await readKey(env,uid);const rows=await channels(env,uid,token,org,fetcher);target=rows.find(ch=>ch.id===channel&&ch.service===service&&matches(draft.kind,ch));if(!target)return error('The saved destination is no longer a supported automatic publishing account.',409,true);}
 catch(ex){return error(ex instanceof BufferError?ex.message:'Could not check the connection.',ex.status||502,true);}
 const key='dtrms_pub_'+await hash(JSON.stringify([uid,c,d])),at=now(),pending={state:'pending',at,channel:target.name,captionHash:await hash(text),delivery:'automatic'};
 const previewRaw=data.get('preview');let preview=null;
 if(typeof previewRaw==='string'&&previewRaw.length<=140000&&await parseImage(previewRaw)){preview=JSON.stringify({image:previewRaw,text,video});pending.hasPreview=true;}
 // Unique primary key and revision condition prevent different tabs/channels claiming the same draft.
 const claim=await env.DB.prepare('INSERT OR IGNORE INTO buffer_receipts(user_id,campaign,draft,receipt_key,channel_id,kind,channel_name,receipt,preview,created_at) SELECT ?,?,?,?,?,?,?,?,?,? FROM workspaces WHERE user_id=? AND revision=?').bind(uid,c,d,key,channel,draft.kind,target.name,JSON.stringify(pending),preview,at,uid,stored.revision).run();
 if(claim.meta.changes!==1){const r=await load(env,uid,c,d);return r?result(wrap(r)):error('Workspace changed before publishing. Review the latest saved draft.',409,true);}
 let assetId;
 try{
  assetId=await upload(token,org,image,fetcher);
  // A newer save means the reviewed state may have changed; never submit it silently.
  const latest=await stateRow(env,uid);
  if(latest?.revision!==stored.revision||await readKey(env,uid)!==token||due&&Date.parse(due)<Date.now()+60000)throw Error('changed');
  await reserve(env,uid); // reserve quota before recording the mutation-ready receipt
 }catch{
  if(await remove(env,uid,key,pending))return error('No post creation was attempted. Check artwork, credentials, workspace or request limits and retry.',409,true);
  return error('The existing attempt could not be cleared. Check the calendar before taking further action.',409);
 }
 const armed={...pending,assetId};if(!await writeReceipt(env,uid,key,pending,armed))return error('Could not record the submission. Check your calendar.',409);
 const input={text,channelId:channel,schedulingType:'automatic',mode:sendNow?'shareNow':due?'customScheduled':'addToQueue',assets:[{[video?'video':'image']:{id:assetId}}],metadata:service==='facebook'?{facebook:{type:story?'story':'post'}}:service==='tiktok'?{tiktok:{isAiGenerated:data.get('aiGenerated')==='yes',isBrandOrganic:data.get('brandOrganic')==='yes',isBrandedContent:data.get('brandedContent')==='yes'}}:{instagram:{type:story?'story':video?'reel':'post',shouldShareToFeed:!story}},...(due?{dueAt:due}:{})};
 let response;
 try{response=await send(env,uid,token,input,fetcher);}catch{return error('Buffer did not confirm the post. The saved attempt prevents duplicates; check Buffer first.',502);}
 if(response.rejected){
  if(await remove(env,uid,key,armed))return error('Buffer rejected this post. Check the destination, permissions and plan limits.',400,true);
  return error('The saved attempt could not be cleared. Check Buffer before retrying.',409);
 }
 if(!response.post)return error('Buffer did not return a confirmed post reference. Check Buffer before trying again.',502);
 const p=response.post,receipt={...armed,state:'queued',id:p.id,dueAt:typeof p.dueAt==='string'?p.dueAt:'',status:statuses.includes(p.status)?p.status:'',checkedAt:now(),contentVerified:p.channelId===channel&&caption(p.text)===text&&Array.isArray(p.assets)&&p.assets.some(a=>a.id===assetId)};
 if(!await writeReceipt(env,uid,key,armed,receipt))return error('Buffer returned a reference but Studio could not save it. Check Buffer before trying again.',502);
 return result(wrap(await load(env,uid,c,d)));
}
async function findPost(env,uid,postId,fetcher,withMetrics=false,token=null){
 if(!id(postId))throw new BufferError('Choose a valid Buffer post reference.');
 const key=token??await readKey(env,uid);
 const base='query { post(input: { id: '+JSON.stringify(postId)+' }) { id channelId text assets { id } status dueAt sentAt schedulingType notificationStatus';
 if(withMetrics){
  try{return (await graph(env,uid,key,base+' metricsUpdatedAt metrics { type value unit } } }',fetcher)).post;}
  catch(ex){if(!ex.metricsUnavailable)throw ex;}
 }
 return (await graph(env,uid,key,base+' } }',fetcher)).post;
}
const knownCounts=new Set(['impressions','reach','views','reactions','comments','shares','reposts','saves','clicks']);
async function nextReceipt(r,p,postId,channel,recovering=false){
 if(!p||p.id!==postId||p.channelId!==channel||!statuses.includes(p.status))return null;
 const verified=!!r.assetId&&await hash(caption(p.text))===r.captionHash&&Array.isArray(p.assets)&&p.assets.some(a=>a.id===r.assetId);
 if(recovering&&!verified)return null;
 const next={...r,state:'queued',id:postId,status:p.status,dueAt:typeof p.dueAt==='string'?p.dueAt:'',sentAt:typeof p.sentAt==='string'?p.sentAt:'',delivery:p.schedulingType==='automatic'?'automatic':'unknown',notificationStatus:p.notificationStatus||'',checkedAt:now(),contentVerified:verified,...(recovering?{reconciled:true}:{})};
 const updated=typeof p.metricsUpdatedAt==='string'?p.metricsUpdatedAt:'',stamp=Date.parse(updated),oldStamp=Date.parse(r.metricsUpdatedAt||'');
 // Missing/zero values are not confirmed measurements. Only report supported,
 // positive integer counts with a provider timestamp; keep newer stored data.
 if(verified&&p.status==='sent'&&next.delivery==='automatic'&&Number.isFinite(stamp)&&stamp<=Date.now()+60000&&(!Number.isFinite(oldStamp)||stamp>=oldStamp)&&Array.isArray(p.metrics)){
  const counts={};for(const m of p.metrics)if(knownCounts.has(m?.type)&&Number.isSafeInteger(m.value)&&m.value>0&&(!m.unit||m.unit==='count'))counts[m.type]=m.value;
  if(Object.keys(counts).length){next.bufferCounts=counts;next.metricsUpdatedAt=updated;next.countsAt=now();}
 }
 return next;
}
async function slots(env,uid,data,fetcher){
 const org=data.get('org'),accounts=String(data.get('accounts')||'').split(','),ids=[...new Set(accounts)],cursor=String(data.get('cursor')||'');
 if(!id(org)||!ids.length||ids.length>50||ids.some(v=>!id(v))||cursor.length>2048)return error('Select valid saved Buffer accounts.',400);
 const stored=await stateRow(env,uid),state=stored?JSON.parse(stored.body):null;
 const selections=Array.isArray(state?.bufferBusinessAccounts)?state.bufferBusinessAccounts.filter(x=>x.org===org):[];
 if(!ids.every(v=>selections.some(x=>x.channels?.some(ch=>ch.id===v))))return error('Only saved business accounts can be checked.',403);
 const key=await readKey(env,uid);
 const accessible=await channels(env,uid,key,org,fetcher);
 if(!ids.every(v=>accessible.some(ch=>ch.id===v)))return error('One or more saved accounts are no longer accessible.',403);
 const query='query { posts(first: 50'+(cursor?' after: '+JSON.stringify(cursor):'')+' input: { organizationId: '+JSON.stringify(org)+' filter: { status: [scheduled] channelIds: '+JSON.stringify(ids)+' } }) { edges { node { channelId dueAt } } pageInfo { hasNextPage endCursor } } }';
 const p=(await graph(env,uid,key,query,fetcher)).posts;
 if(!Array.isArray(p?.edges)||p.edges.length>50||typeof p.pageInfo?.hasNextPage!=='boolean'||p.pageInfo.hasNextPage&&(typeof p.pageInfo.endCursor!=='string'||!p.pageInfo.endCursor||p.pageInfo.endCursor===cursor||p.pageInfo.endCursor.length>2048))return error('Buffer queue response was incomplete.',502);
 const rows=[];for(const row of p.edges){const ch=row.node?.channelId,dueAt=row.node?.dueAt;if(!ids.includes(ch)||typeof dueAt!=='string'||!Number.isFinite(Date.parse(dueAt)))return error('Buffer queue response was incomplete.',502);rows.push({channelId:ch,dueAt});}
 return result({slots:rows,cursor:p.pageInfo.hasNextPage?p.pageInfo.endCursor:''});
}
async function metricSettings(env,uid,data){
 const mode=data.get('mode')||'',available=metricsReady(env);
 if(!['','on','off'].includes(mode))return error('Choose on or off.');
 let token='';try{token=await readKey(env,uid);}catch{}
 if(mode==='on'&&(!token||!available))return error('Automatic figures need a connected Buffer key and enabled Cloudflare collection.',409);
 if(mode)await env.DB.prepare('INSERT INTO buffer_metrics_settings(user_id,enabled) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET enabled=excluded.enabled').bind(uid,mode==='on'?1:0).run();
 const row=await env.DB.prepare('SELECT * FROM buffer_metrics_settings WHERE user_id=?').bind(uid).first();
 return result({available,connected:!!token,enabled:available&&!!token&&row?.enabled===1,last:row?.last_checked||'',checked:row?.checked_count||0,outcome:row?.outcome||''});
}
// Bounded hourly scan: at most one owner, one claimed run/owner/UTC day, three
// due receipts per owner. No mutation, upload, auto-post or unapproved signup.
export async function collectScheduledMetrics(env,fetcher=fetch){
 if(!metricsReady(env))return;
 const day=now().slice(0,10),stamp=Date.now();
 const {results:owners}=await env.DB.prepare('SELECT user_id FROM buffer_metrics_settings WHERE enabled=1 AND last_day<>? ORDER BY last_checked LIMIT 1').bind(day).all();
 for(const {user_id:uid} of owners){
  const lease=await env.DB.prepare('UPDATE buffer_metrics_settings SET last_day=? WHERE user_id=? AND enabled=1 AND last_day<>?').bind(day,uid,day).run();
  if(lease.meta.changes!==1)continue;
  let checked=0,outcome='complete';
  try{
   const token=await readKey(env,uid);if(!token)throw Error('no connection');
   const {results:rows}=await env.DB.prepare("SELECT * FROM buffer_receipts WHERE user_id=? AND json_extract(receipt,'$.state')='queued' AND json_extract(receipt,'$.delivery')='automatic' AND json_extract(receipt,'$.status') IN ('scheduled','sending','sent') AND datetime(CASE WHEN json_extract(receipt,'$.status')='sent' THEN json_extract(receipt,'$.sentAt') ELSE json_extract(receipt,'$.dueAt') END) BETWEEN datetime(?) AND datetime(?) AND (json_extract(receipt,'$.checkedAt') IS NULL OR datetime(json_extract(receipt,'$.checkedAt'))<=datetime(?)) ORDER BY json_extract(receipt,'$.checkedAt') LIMIT 3").bind(uid,new Date(stamp-30*86400000).toISOString(),new Date(stamp-3600000).toISOString(),new Date(stamp-23*3600000).toISOString()).all();
   for(const row of rows){
    const r=JSON.parse(row.receipt);
    if(!id(r.id)||!(await env.DB.prepare('SELECT enabled FROM buffer_metrics_settings WHERE user_id=?').bind(uid).first())?.enabled||await readKey(env,uid)!==token)break;
    const p=await findPost(env,uid,r.id,fetcher,true,token),next=await nextReceipt(r,p,r.id,row.channel_id);
    if(!next){outcome='unavailable';break;}
    if(!(await env.DB.prepare('SELECT enabled FROM buffer_metrics_settings WHERE user_id=?').bind(uid).first())?.enabled||await readKey(env,uid)!==token)break;
    if(await writeReceipt(env,uid,row.receipt_key,r,next))checked++;
   }
  }catch{outcome='unavailable';}
  await env.DB.prepare('UPDATE buffer_metrics_settings SET last_checked=?,checked_count=?,outcome=? WHERE user_id=? AND last_day=? AND enabled=1').bind(now(),checked,outcome,uid,day).run();
 }
}
export async function publishingAction(env,uid,action,data,fetcher,websiteFetch=fetch){
 try{
  if(action==='dtrms_pub_calendar'){
   const row=await stateRow(env,uid),revision=data.get('revision');
   if(revision!==null&&(!/^\d+$/.test(revision)||Number(revision)!==(row?.revision||0)))return error('Workspace changed. Reload before publishing.',409);
   const {results}=await env.DB.prepare('SELECT * FROM buffer_receipts WHERE user_id=? ORDER BY created_at DESC LIMIT 251').bind(uid).all();
   let connected=false;try{connected=publishingReady(env)&&!!await readKey(env,uid);}catch{}
   return result({items:results.slice(0,250).map(rec),limited:results.length>250,bufferConfigured:connected});
  }
  if(action==='dtrms_pub_receipt')return result(wrap(await load(env,uid,data.get('campaign'),data.get('draft'))));
  if(action==='dtrms_pub_schedule')return await schedule(env,uid,data,fetcher,websiteFetch);
  if(action==='dtrms_pub_slots')return await slots(env,uid,data,fetcher);
  if(action==='dtrms_pub_metrics_settings')return await metricSettings(env,uid,data);
  const row=await keyRow(env,uid,data.get('key'));if(!row)return error('Publishing record unavailable.',404);
  const r=JSON.parse(row.receipt);
  if(action==='dtrms_pub_preview')return row.preview?result(JSON.parse(row.preview)):error('No saved submission preview.',404);
  if(action==='dtrms_pub_refresh'||action==='dtrms_pub_resolve'&&data.get('postId')){
   const recovering=action==='dtrms_pub_resolve';
   if(recovering&&(r.state!=='pending'||r.id||data.get('at')!==r.at||data.get('checked')!=='yes'||Date.now()-Date.parse(r.at)<180000))return error('Check the previous attempt again after three minutes.',409);
   const postId=recovering?data.get('postId'):r.id;
   const p=await findPost(env,uid,postId,fetcher,!recovering);
   const next=await nextReceipt(r,p,postId,row.channel_id,recovering);
   if(!next)return error('Buffer did not return a matching saved post. Previous record retained.',409);
   if(!await writeReceipt(env,uid,row.receipt_key,r,next))return error('Record changed. Reload the calendar.',409);
   return result({receipt:next});
  }
  if(action==='dtrms_pub_resolve'){
   if(r.state!=='pending'||r.id||r.at!==data.get('at')||data.get('checked')!=='yes'||data.get('absent')!=='yes'||Date.now()-Date.parse(r.at)<180000)return error('Confirm the post is absent after checking Buffer and the social account. Wait at least three minutes.',409);
   await env.DB.prepare('INSERT OR IGNORE INTO buffer_recovery_audit(user_id,receipt_key,attempt_at,resolved_at) VALUES(?,?,?,?)').bind(uid,row.receipt_key,r.at,now()).run();
   return await remove(env,uid,row.receipt_key,r)?result({released:true}):error('Record changed. Reload the calendar.',409);
  }
  return error('This publishing function is not available yet.',501);
 }catch(ex){return error(ex instanceof BufferError?ex.message:'Publishing storage or connection unavailable. Check the calendar before trying again.',ex.status||503);}
}
